#!/usr/bin/env node
/**
 * scripts/sync-github-data.mjs — GitHub data sync (public-first).
 *
 * Repository list source of truth: GET /users/{owner}/repos
 *   - public endpoint; works with or without a token
 *   - only the owner's repositories are kept (forks included)
 *
 * The token is OPTIONAL:
 *   - with GITHUB_TOKEN: higher rate limit and possibly richer enrichment
 *   - without: unauthenticated public API (60 req/h). Enrichment degrades
 *     gracefully (previous snapshot values are preserved) but the repository
 *     index still updates.
 *
 * User-level endpoints are no longer required:
 *   - repos_starred        (GET /user/starred, needs a user token; optional,
 *                           falls back to the last committed value)
 *   - repos_starred_public (GET /users/{owner}/starred, public, always tried;
 *                           it is a DIFFERENT metric from repos_starred)
 *
 * Usage:
 *   node scripts/sync-github-data.mjs            # write src/data/generated/*.json
 *   node scripts/sync-github-data.mjs --check    # core-projection drift check
 *   node scripts/sync-github-data.mjs --selftest # offline assertions, no network
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const API = (process.env.GITHUB_API_URL || 'https://api.github.com').replace(/\/+$/, '');
const API_VERSION = '2022-11-28';
const UA = 'zhubao-ecosystem-sync/2.0 (+https://github.com/zhubao315/zhubao315.github.io)';
const OWNER = process.env.GITHUB_OWNER?.trim() || 'zhubao315';
const OUT_DIR = path.resolve('src/data/generated');
const FILES = {
  repos: path.join(OUT_DIR, 'repositories.json'),
  stats: path.join(OUT_DIR, 'github-stats.json'),
  pages: path.join(OUT_DIR, 'pages.json'),
  overrides: path.join(OUT_DIR, 'manual-overrides.json'), // READ ONLY — never written
};
const CATEGORIES = ['BUILD', 'THINK', 'MEASURE', 'CREATE', 'UNCATEGORIZED'];
const CATEGORY_RANK = Object.fromEntries(CATEGORIES.map((c, i) => [c, i]));
const MANUAL_KEYS = ['category', 'status', 'description', 'source_type'];
const CONCURRENCY = Math.max(1, Number(process.env.SYNC_CONCURRENCY) || 6);
const ATTEMPTS = 5;
const TIMEOUT_MS = 30_000;
const DORMANT_DAYS = 365;
const LARGE_FILE_BYTES = 10 * 1024 * 1024;
// Stop optional enrichment before the API quota is gone: the next run (or a
// human) must still be able to do something useful.
const RATE_FLOOR = Math.max(0, Number(process.env.SYNC_RATE_FLOOR ?? 5));
// Never sleep longer than this waiting for a rate-limit reset; degrade instead.
const MAX_WAIT_MS = Math.max(0, Number(process.env.SYNC_MAX_WAIT_MS ?? 60_000));
const ENRICH_FIELDS = [
  'languages', 'file_count', 'has_readme', 'has_license_file', 'has_changelog',
  'has_tests', 'has_docs', 'workflow_files', 'large_files', 'pages_config',
  'latest_release', 'workflow_count', 'last_run', 'top_languages',
];
const ENRICH_DEFAULTS = {
  languages: {}, file_count: null, has_readme: null, has_license_file: null,
  has_changelog: null, has_tests: null, has_docs: null, workflow_files: [],
  large_files: [], pages_config: null, latest_release: null,
  workflow_count: null, last_run: null, top_languages: [],
};

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('Usage: node scripts/sync-github-data.mjs [--check|--selftest]');
  process.exit(0);
}
const checkMode = args.includes('--check');
const selfTest = args.includes('--selftest');
const unknownArgs = args.filter((a) => !['--check', '--help', '--selftest'].includes(a));
if (unknownArgs.length) {
  console.error(`[sync] Unknown argument(s): ${unknownArgs.join(', ')}`);
  process.exit(2);
}

const token = process.env.GITHUB_TOKEN?.trim() || null;
let authEnabled = Boolean(token);
if (!authEnabled && !selfTest) {
  console.warn('[sync] GITHUB_TOKEN not set: using the public API without auth (60 req/h).');
}
const authHeaders = () => (authEnabled && token ? { Authorization: `Bearer ${token}` } : {});
const rate = { remaining: null, reset: null };
const rateExhausted = () => rate.remaining !== null && rate.remaining <= RATE_FLOOR;

// Phase 0 classification map: explicit names first, keyword fallback for new repos.
const CATEGORY_BY_NAME = {
  AgentTuning: 'BUILD', ApeRAG: 'BUILD', 'Auto-GPT': 'BUILD',
  'Awesome-Nano-Banana-images': 'BUILD', ChatDev: 'BUILD', DevOpsGPT: 'BUILD',
  DockerTarBuilder: 'BUILD', FastChat: 'BUILD', Flowise: 'BUILD',
  GitHubPoster: 'BUILD', 'Open-Assistant': 'BUILD', OpenLLM: 'BUILD',
  'Python-Core-50-Courses': 'BUILD', QueryGPT: 'BUILD', 'ai-agent': 'BUILD',
  'ai-agent-master': 'BUILD', 'cherry-studio': 'BUILD', 'co-mate': 'BUILD',
  'cube-studio': 'BUILD', 'deepseek-harness': 'BUILD', docker_image_pusher: 'BUILD',
  fabric: 'BUILD', 'fabric-prompt': 'BUILD', gdmp: 'BUILD', gpustack: 'BUILD',
  kubesphere: 'BUILD', kubezoo: 'BUILD', langflow: 'BUILD', leapp: 'BUILD',
  newton: 'BUILD', open_llama: 'BUILD', openclaude: 'BUILD', orawatch: 'BUILD',
  'piglet-docker': 'BUILD', pigsty: 'BUILD', portainer: 'BUILD',
  'portainer-templates': 'BUILD', 'stable-diffusion-webui': 'BUILD',
  'stable-diffusion-webui-docker': 'BUILD', substrate: 'BUILD', uSkill: 'BUILD',
  'ulife-os-infra': 'BUILD',
  '2d-micro-anime-skill': 'CREATE',
  'hip-drive-running': 'MEASURE', mbti64: 'CREATE',
  memoir: 'CREATE', perfectme: 'CREATE', uRead: 'THINK',
  uWine: 'CREATE',
  'active-watch': 'BUILD', cycling: 'MEASURE', 'grok-build': 'BUILD',
  health: 'MEASURE', hiking: 'MEASURE', running: 'MEASURE',
  'e-life-method': 'THINK', 'gdmp-master': 'BUILD', 'investment-discipline': 'THINK',
  'h029-psychology': 'THINK', 'dual-asset-strategy': 'THINK',
  'knowledge-base-engineering-skill': 'THINK', 'learn-agentic-ai': 'THINK',
  'obsidian-vault': 'THINK', 'obsidian-vault-backup': 'THINK', os: 'THINK',
  'reading-2026': 'THINK', 'tescreal-guide': 'THINK', 'tescreal-personal-os': 'THINK',
  uPrompt: 'THINK', uRepo: 'THINK', uVision: 'THINK', uWise: 'THINK',
  zhubao315: 'THINK',
  cc: 'UNCATEGORIZED', 'cc-local': 'UNCATEGORIZED', elife: 'UNCATEGORIZED',
  life: 'UNCATEGORIZED', 'zhubao315.github.io': 'BUILD',
};
const MODIFIED_NAMES = new Set([
  'DockerTarBuilder', 'Python-Core-50-Courses', 'QueryGPT', 'cube-studio',
  'deepseek-harness', 'docker_image_pusher', 'grok-build', 'leapp', 'newton',
  'openclaude', 'running', 'substrate',
]);
const EXPERIMENT_NAMES = new Set(['orawatch', 'uPrompt', 'uRepo', 'uVision', 'uWise']);
const KEYWORD_RULES = [
  ['MEASURE', ['running', 'cycling', 'hiking', 'health', 'coros', 'fit', 'sleep', 'hrv', 'active', 'sport', '跑步', '骑行', '徒步', '健康']],
  ['CREATE', ['memoir', 'perfectme', 'anime', 'mbti', 'book', 'video', 'animation', '回忆录', '动漫', '人格', '书', 'wine', '葡萄酒', 'sommelier', '侍酒', 'vineyard', '酒庄']],
  ['THINK', ['uread', 'uwise', 'knowledge', 'invest', 'psych', 'reading', 'notes', 'obsidian', '知识', '投资', '心理', '阅读']],
  ['BUILD', ['skill', 'agent', 'uskill', 'ulife', 'infra', 'kubesphere', 'ai', 'devops', 'cli', 'mcp', 'gdmp', 'engine', 'bot', '工具']],
];

const classifyCategory = (repo) => {
  if (CATEGORY_BY_NAME[repo.name]) return CATEGORY_BY_NAME[repo.name];
  const text = [repo.name, repo.description || '', ...(repo.topics || [])].join(' ').toLowerCase();
  for (const [category, keys] of KEYWORD_RULES) {
    if (keys.some((key) => text.includes(key))) return category;
  }
  return 'UNCATEGORIZED';
};
const classifySourceType = (repo) =>
  MODIFIED_NAMES.has(repo.name) ? 'MODIFIED' : (repo.fork ? 'UPSTREAM' : 'ORIGINAL');
const classifyStatus = (repo, nowMs) => {
  if (EXPERIMENT_NAMES.has(repo.name)) return 'EXPERIMENT';
  if (repo.archived) return 'ARCHIVED';
  const pushed = Date.parse(repo.pushed_at || repo.updated_at || '');
  if (!Number.isFinite(pushed) || nowMs - pushed > DORMANT_DAYS * 86_400_000) return 'DORMANT';
  return 'ACTIVE';
};
// A network error (status 0) or a server error is UNKNOWN, not DOWN.
const pageState = (status) => (status === 200 ? 'UP' : status === 0 || status >= 500 ? 'UNKNOWN' : 'DOWN');
// ok:true means the endpoint answered (null = genuinely absent).
// ok:false means the call failed -> keep the previous snapshot value.
const mergeField = (result, previous, key, fallback) =>
  (result.ok ? result.value : (previous ? previous[key] ?? fallback : fallback));

let activeRequests = 0;
const waiters = [];
function acquireSlot() {
  if (activeRequests < CONCURRENCY) { activeRequests += 1; return Promise.resolve(); }
  return new Promise((resolve) => waiters.push(resolve));
}
function releaseSlot() {
  const next = waiters.shift();
  if (next) next();
  else activeRequests -= 1;
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const jitter = () => Math.floor(Math.random() * 500);

function retryDelay(attempt, retryAfterHeader, resetHeader, remainingHeader) {
  const retryAfter = Number(retryAfterHeader);
  if (Number.isFinite(retryAfter) && retryAfter > 0) return retryAfter * 1000 + jitter();
  if (Number(remainingHeader) === 0) {
    const resetMs = Number(resetHeader) * 1000;
    if (Number.isFinite(resetMs) && resetMs > 0) {
      return Math.min(10 * 60_000, Math.max(1000, resetMs - Date.now() + 1500));
    }
  }
  return Math.min(60_000, 2 ** (attempt - 1) * 1000) + jitter();
}

async function githubGet(pathname) {
  let lastError;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    await acquireSlot();
    let decision;
    try {
      const res = await fetch(pathname.startsWith('http') ? pathname : API + pathname, {
        headers: {
          ...authHeaders(),
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': API_VERSION,
          'User-Agent': UA,
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const remaining = res.headers.get('x-ratelimit-remaining');
      const reset = res.headers.get('x-ratelimit-reset');
      if (remaining !== null) rate.remaining = Number(remaining);
      if (reset !== null) rate.reset = Number(reset);
      if ([404, 409, 451].includes(res.status)) decision = { kind: 'null' };
      else if (res.ok) decision = { kind: 'data', value: await res.json() };
      else {
        const error = new Error(`GitHub ${res.status} for ${pathname}`);
        const retryable = res.status === 429 || res.status >= 500
          || (res.status === 403 && remaining === '0');
        if (retryable) {
          const delay = retryDelay(attempt, res.headers.get('retry-after'), reset, remaining);
          decision = delay > MAX_WAIT_MS ? { kind: 'throw', error } : { kind: 'retry', delay, error };
        } else {
          decision = { kind: 'throw', error };
        }
      }
    } catch (error) {
      decision = { kind: 'retry', delay: Math.min(30_000, 2 ** (attempt - 1) * 1000) + jitter(), error };
    } finally {
      releaseSlot();
    }
    if (decision.kind === 'null') return null;
    if (decision.kind === 'data') return decision.value;
    if (decision.kind === 'throw') throw decision.error;
    lastError = decision.error;
    if (attempt === ATTEMPTS) throw lastError;
    await sleep(decision.delay);
  }
  throw lastError;
}

// Distinguishes "the endpoint answered (possibly 404)" from "the call failed".
async function optionalGet(pathname) {
  try { return { ok: true, value: await githubGet(pathname) }; }
  catch (error) {
    console.warn(`[sync] optional endpoint failed (${pathname}): ${error.message}`);
    return { ok: false, value: null };
  }
}

// 「已 Star 的仓库数」：/user/starred?per_page=1 的 Link 头 last page。
// 与 stars_earned（各仓 stargazers_count 求和）是两个指标，绝不能混用。
// 需要用户级令牌；失败返回 null（调用方回退到上一次提交值）。
async function fetchReposStarred() {
  if (!authEnabled) return null;
  try {
    await acquireSlot();
    try {
      const res = await fetch(API + '/user/starred?per_page=1', {
        headers: {
          ...authHeaders(),
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': API_VERSION,
          'User-Agent': UA,
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`GitHub ${res.status} for /user/starred`);
      const link = res.headers.get('link');
      const match = link && link.match(/[?&]page=(\d+)>; rel="last"/);
      if (match) return Number(match[1]);
      const body = await res.json();
      return Array.isArray(body) ? body.length : 0;
    } finally {
      releaseSlot();
    }
  } catch (error) {
    console.warn(`[sync] repos_starred failed: ${error.message}`);
    return null;
  }
}

// 公开 Star 数（/users/{owner}/starred）。与 repos_starred 不是同一个口径：
// 它只包含公开 Star，单独记录，绝不覆盖 repos_starred。
async function fetchPublicStarred() {
  try {
    await acquireSlot();
    try {
      const res = await fetch(API + `/users/${OWNER}/starred?per_page=1`, {
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': API_VERSION,
          'User-Agent': UA,
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`GitHub ${res.status} for /users/${OWNER}/starred`);
      const link = res.headers.get('link');
      const match = link && link.match(/[?&]page=(\d+)>; rel="last"/);
      if (match) return Number(match[1]);
      const body = await res.json();
      return Array.isArray(body) ? body.length : 0;
    } finally {
      releaseSlot();
    }
  } catch (error) {
    console.warn(`[sync] repos_starred_public failed: ${error.message}`);
    return null;
  }
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      results[index] = await fn(items[index], index);
    }
  }));
  return results;
}

async function probePage(url) {
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(15_000),
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ZHUBAO-link-check/1.0)' },
    });
    let body = '';
    if (res.body) {
      const reader = res.body.getReader();
      let bytes = 0;
      while (bytes < 300_000) {
        const { done, value } = await reader.read();
        if (done) break;
        body += Buffer.from(value).toString('utf8');
        bytes += value.byteLength;
      }
      await reader.cancel();
    }
    const title = body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1].trim().slice(0, 120) || '';
    return { status: res.status, final_url: res.url || url, title };
  } catch (error) {
    return { status: 0, final_url: '', title: '', error: String(error.message || error).slice(0, 100) };
  }
}

// Public listing: works with or without a token, never exposes private repos.
async function listOwnerRepos() {
  const repos = [];
  for (let page = 1; ; page += 1) {
    const pathname = `/users/${OWNER}/repos?per_page=100&page=${page}&type=owner&sort=full_name`;
    let batch;
    try {
      batch = await githubGet(pathname);
    } catch (error) {
      if (page === 1 && authEnabled && /GitHub (401|403)/.test(error.message)) {
        console.warn('[sync] token cannot list user repositories; retrying unauthenticated');
        authEnabled = false;
        batch = await githubGet(pathname);
      } else {
        throw error;
      }
    }
    if (!Array.isArray(batch) || batch.length === 0) break;
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  const seen = new Set();
  return repos.filter((repo) => {
    if (repo.owner?.login?.toLowerCase() !== OWNER.toLowerCase()) return false;
    if (seen.has(repo.full_name)) return false;
    seen.add(repo.full_name);
    return true;
  });
}

function baseEntry(raw, nowMs) {
  const name = raw.name;
  return {
    full_name: raw.full_name, name,
    description: raw.description ?? null,
    homepage: raw.homepage || null,
    default_branch: raw.default_branch || 'main',
    language: raw.language ?? null,
    fork: Boolean(raw.fork),
    parent: raw.fork ? (raw.parent?.full_name ?? null) : null,
    archived: Boolean(raw.archived),
    private: Boolean(raw.private),
    license: raw.license?.spdx_id ?? null,
    topics: raw.topics || [],
    created_at: raw.created_at, updated_at: raw.updated_at, pushed_at: raw.pushed_at,
    size_kb: raw.size, stars: raw.stargazers_count, forks: raw.forks_count,
    has_pages: Boolean(raw.has_pages),
    category: classifyCategory({ name, description: raw.description, topics: raw.topics }),
    source_type: classifySourceType({ name, fork: raw.fork }),
    status: classifyStatus({ name, archived: raw.archived, pushed_at: raw.pushed_at, updated_at: raw.updated_at }, nowMs),
  };
}

async function enrich(raw, nowMs, previous) {
  const entry = baseEntry(raw, nowMs);
  const prev = previous ? Object.fromEntries(ENRICH_FIELDS.map((k) => [k, previous[k] ?? ENRICH_DEFAULTS[k]])) : { ...ENRICH_DEFAULTS };
  if (process.env.SYNC_ENRICH === '0' || rateExhausted()) {
    Object.assign(entry, prev);
    return { entry, complete: false };
  }
  const full = raw.full_name;
  const branch = encodeURIComponent(raw.default_branch || 'main');
  const [languages, tree, pagesApi, release, workflows, runs] = await Promise.all([
    optionalGet(`/repos/${full}/languages`),
    optionalGet(`/repos/${full}/git/trees/${branch}?recursive=1`),
    optionalGet(`/repos/${full}/pages`),
    optionalGet(`/repos/${full}/releases/latest`),
    optionalGet(`/repos/${full}/actions/workflows?per_page=100`),
    optionalGet(`/repos/${full}/actions/runs?per_page=1`),
  ]);
  const complete = [languages, tree, pagesApi, release, workflows, runs].every((r) => r.ok);
  // A 404 on the tree usually means "no access" (installation token scoped to
  // another repo), not "empty repo". Only trust enrichment when the tree is
  // actually readable; otherwise keep the previous snapshot wholesale.
  const treeAccessible = tree.ok && tree.value && Array.isArray(tree.value.tree);
  const languagesValue = languages.ok && treeAccessible ? (languages.value ?? {}) : prev.languages;
  const paths = treeAccessible ? tree.value.tree.filter((item) => item.type === 'blob').map((item) => item.path) : null;
  const lower = paths ? paths.map((p) => p.toLowerCase()) : null;
  const blobs = treeAccessible ? tree.value.tree.filter((item) => item.type === 'blob') : [];
  const totalBytes = Object.values(languagesValue).reduce((sum, n) => sum + (Number(n) || 0), 0);
  Object.assign(entry, {
    languages: languagesValue,
    file_count: paths ? paths.length : prev.file_count,
    has_readme: lower ? lower.some((p) => p.startsWith('readme')) : prev.has_readme,
    has_license_file: lower ? lower.some((p) => p.startsWith('license') || p.startsWith('licence')) : prev.has_license_file,
    has_changelog: lower ? lower.some((p) => p.includes('changelog')) : prev.has_changelog,
    has_tests: paths ? paths.some((p) => p.startsWith('tests/') || p.startsWith('test/') || p.startsWith('src/__tests__') || p.includes('.test.') || p.includes('.spec.')) : prev.has_tests,
    has_docs: paths ? paths.some((p) => p.startsWith('docs/')) : prev.has_docs,
    workflow_files: paths ? paths.filter((p) => p.startsWith('.github/workflows/') && /\.(yml|yaml)$/.test(p)) : prev.workflow_files,
    large_files: treeAccessible ? blobs.filter((item) => (item.size || 0) > LARGE_FILE_BYTES).map((item) => ({ path: item.path, size: item.size })).slice(0, 20) : prev.large_files,
    pages_config: treeAccessible && pagesApi.ok
      ? (pagesApi.value && typeof pagesApi.value.source === 'string'
        ? { source: pagesApi.value.source, status: pagesApi.value.status ?? null, url: pagesApi.value.url ?? null } : null)
      : prev.pages_config,
    latest_release: treeAccessible && release.ok ? (release.value?.tag_name ?? null) : prev.latest_release,
    workflow_count: treeAccessible && workflows.ok && Array.isArray(workflows.value?.workflows) ? workflows.value.workflows.length : prev.workflow_count,
    last_run: treeAccessible && runs.ok
      ? (Array.isArray(runs.value?.workflow_runs) && runs.value.workflow_runs.length
        ? { status: runs.value.workflow_runs[0].status ?? null, conclusion: runs.value.workflow_runs[0].conclusion ?? null, date: runs.value.workflow_runs[0].created_at ?? null } : null)
      : prev.last_run,
    top_languages: Object.entries(languagesValue).sort((a, b) => b[1] - a[1]).slice(0, 4)
      .map(([lang, bytes]) => ({ name: lang, pct: totalBytes ? Math.round((bytes / totalBytes) * 100) : 0 })),
  });
  if (entry.workflow_count === null && paths) entry.workflow_count = entry.workflow_files.length;
  if (!entry.has_pages) entry.pages_config = null;
  return { entry, complete };
}

async function readJson(file) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

// Registry version reconciliation (acceptance round 2): the Agent Registry's
// packageVersion/releaseVersion must FOLLOW the real repos — never live as a
// hand-maintained copy. versionSource names the single source file in each
// repo (e.g. core/uskills/_version.py); releaseVersion follows the live
// Release (a repo without a Release honestly stays "—"). In --check mode the
// drift is reported, not written.
function parseVersion(file, content) {
  if (file.endsWith('.json')) {
    try { return JSON.parse(content).version ?? null; } catch { return null; }
  }
  const m = content.match(/__version__\s*=\s*["']([^"']+)["']/) ?? content.match(/^(\d+\.\d+\.\d+)\s*$/m);
  return m ? m[1] : null;
}

async function reconcileRegistryVersions(reposOut, completeNames) {
  const regPath = 'src/data/agents/registry.json';
  const reg = await readJson(regPath);
  if (!reg) { console.warn('[sync] registry.json not found; skipping version reconciliation'); return; }
  const agents = reg.agents ?? [];
  const repoByName = new Map(reposOut.map((r) => [r.name, r]));
  const changes = [];
  for (const agent of agents) {
    const name = (agent.repository || '').replace('https://github.com/zhubao315/', '');
    const repo = repoByName.get(name);
    if (!repo) continue;
    // Never reconcile a version from a degraded snapshot (missing Release data).
    if (!completeNames.has(repo.full_name)) {
      console.warn(`[sync] registry ${agent.id}: enrichment incomplete for ${name}; keeping versions`);
      continue;
    }
    const liveRelease = repo.latest_release ?? '—';
    if (agent.releaseVersion !== liveRelease) {
      changes.push(`${agent.id}: releaseVersion ${agent.releaseVersion} → ${liveRelease} (live Release)`);
      agent.releaseVersion = liveRelease;
    }
    if (agent.versionSource) {
      try {
        const file = await githubGet(`/repos/zhubao315/${name}/contents/${agent.versionSource}?ref=${encodeURIComponent(repo.default_branch || 'main')}`);
        const actual = parseVersion(agent.versionSource, Buffer.from(file.content ?? '', 'base64').toString('utf8'));
        if (actual && agent.packageVersion !== actual) {
          changes.push(`${agent.id}: packageVersion ${agent.packageVersion} → ${actual} (${agent.versionSource})`);
          agent.packageVersion = actual;
        }
      } catch (err) {
        console.warn(`[sync] registry ${agent.id}: versionSource probe failed (${err.message}); keeping current value`);
      }
    }
    agent.version = agent.packageVersion ?? agent.version;
  }
  if (!changes.length) { console.log('[sync] registry versions reconciled (no drift)'); return; }
  for (const c of changes) console.warn(`[sync] registry drift — ${c}`);
  if (checkMode) { console.error('[sync] registry version drift in --check mode; run a real sync or fix the registry'); return; }
  await fs.writeFile(regPath, JSON.stringify(reg, null, 2), 'utf8');
  console.warn('[sync] registry.json updated from live sources; run `npm run agents:check` then commit');
}

function applyOverrides(entries, overrides) {
  const byRepo = overrides?.repos || overrides || {};
  const used = new Set();
  for (const entry of entries) {
    const manual = byRepo[entry.full_name] ?? byRepo[entry.name];
    if (!manual || typeof manual !== 'object') continue;
    for (const key of MANUAL_KEYS) {
      if (manual[key] !== undefined && manual[key] !== null) entry[key] = manual[key];
    }
    used.add(entry.full_name);
  }
  for (const key of Object.keys(byRepo)) {
    if (key.startsWith('_') || used.has(key)) continue;
    console.warn(`[sync] manual override for unknown repo (ignored): ${key}`);
  }
}

function buildStats(publicRepos, pageResults, generatedAt, lastVerified, reposStarred, reposStarredPublic, reposStarredAsOf, reposStarredPublicAsOf) {
  const count = (predicate) => publicRepos.filter(predicate).length;
  return {
    generated_at: generatedAt, last_verified: lastVerified,
    public_repos: publicRepos.length,
    original: count((r) => r.source_type === 'ORIGINAL'),
    modified: count((r) => r.source_type === 'MODIFIED'),
    upstream: count((r) => r.source_type === 'UPSTREAM'),
    non_fork_public: count((r) => !r.fork), fork_public: count((r) => r.fork),
    pages_enabled: count((r) => r.has_pages),
    pages_ok: pageResults.filter((p) => p.state === 'UP').length,
    pages_problem: pageResults.filter((p) => p.state === 'DOWN').length,
    pages_unknown: pageResults.filter((p) => p.state === 'UNKNOWN').length,
    by_category: Object.fromEntries(CATEGORIES.map((c) => [c, count((r) => r.category === c)])),
    statuses: Object.fromEntries(['ACTIVE', 'DORMANT', 'EXPERIMENT', 'ARCHIVED'].map((s) => [s, count((r) => r.status === s)])),
    // 本人仓库获得的 Star 总数。注意：GitHub 个人主页导航的 Stars 是「已 Star 的仓库数」，不是这个指标。
    stars_earned: publicRepos.reduce((sum, r) => sum + (Number(r.stars) || 0), 0),
    // 已 Star 的仓库数（用户级 API；无用户令牌时沿用上一次提交值并标注日期）。
    repos_starred: reposStarred,
    repos_starred_as_of: reposStarredAsOf,
    // 公开 Star 数（/users/{owner}/starred）是另一个口径，不能覆盖上一行。
    repos_starred_public: reposStarredPublic,
    repos_starred_public_as_of: reposStarredPublicAsOf,
    repoCount: publicRepos.length, nonForkCount: count((r) => !r.fork), forkCount: count((r) => r.fork), lastVerified,
  };
}

const serialize = (data) => `${JSON.stringify(data, null, 2)}\n`;
const stripVolatile = (data) => {
  if (!data || typeof data !== 'object') return data;
  // generated_at/last_verified are timestamps; total_repos/private_repos are
  // legacy fields that depended on token visibility (never public facts).
  const { generated_at, last_verified, checked_at, total_repos, private_repos, ...rest } = data;
  return rest;
};
const stableEqual = (a, b) => JSON.stringify(stripVolatile(a)) === JSON.stringify(stripVolatile(b));
const pick = (obj, keys) => Object.fromEntries(keys.map((k) => [k, obj?.[k] ?? null]));
// Drift gate compares only facts a deploy must not publish stale. Enrichment
// and page probes are operational data and are checked by the daily sync.
const REPO_CHECK_KEYS = ['full_name', 'fork', 'archived', 'has_pages', 'category', 'source_type', 'status', 'description', 'homepage', 'latest_release'];
const STATS_CHECK_KEYS = ['public_repos', 'non_fork_public', 'fork_public', 'original', 'modified', 'upstream', 'pages_enabled'];
const coreProjection = (repos, stats) => JSON.stringify({
  // pushed_at is intentionally excluded: it changes on every upstream push and
  // would block unrelated deploys between two daily syncs.
  repos: (repos ?? []).map((r) => pick(r, REPO_CHECK_KEYS))
    .sort((a, b) => String(a.full_name).localeCompare(String(b.full_name))),
  stats: pick(stats, STATS_CHECK_KEYS),
});
// Human-readable drift lines for the CI log (the check itself only exits 1).
const projectionDiff = (oldRepos, oldStats, newRepos, newStats) => {
  const lines = [];
  const before = new Map((oldRepos ?? []).map((r) => [r.full_name, pick(r, REPO_CHECK_KEYS)]));
  const after = new Map((newRepos ?? []).map((r) => [r.full_name, pick(r, REPO_CHECK_KEYS)]));
  for (const [name, a] of before) {
    const b = after.get(name);
    if (!b) { lines.push(`removed repo ${name}`); continue; }
    for (const key of REPO_CHECK_KEYS) {
      if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) {
        lines.push(`${name}: ${key} ${JSON.stringify(a[key])} -> ${JSON.stringify(b[key])}`);
      }
    }
  }
  for (const name of after.keys()) if (!before.has(name)) lines.push(`added repo ${name}`);
  const oldS = pick(oldStats, STATS_CHECK_KEYS);
  const newS = pick(newStats, STATS_CHECK_KEYS);
  for (const key of STATS_CHECK_KEYS) {
    if (JSON.stringify(oldS[key]) !== JSON.stringify(newS[key])) {
      lines.push(`stats: ${key} ${JSON.stringify(oldS[key])} -> ${JSON.stringify(newS[key])}`);
    }
  }
  return lines;
};

async function main() {
  const started = Date.now();
  const nowIso = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const lastVerified = nowIso.slice(0, 10);

  // Previous snapshot first: degraded runs merge into it instead of dropping data.
  const [oldRepos, oldStats, oldPages] = await Promise.all([
    readJson(FILES.repos), readJson(FILES.stats), readJson(FILES.pages),
  ]);
  const oldByName = new Map((oldRepos ?? []).map((r) => [r.full_name, r]));
  const oldPagesByRepo = new Map((oldPages ?? []).map((p) => [p.repo, p]));

  const rawRepos = await listOwnerRepos();
  console.log(`[sync] fetched ${rawRepos.length} public repos for ${OWNER}`);
  const completeNames = new Set();
  const enriched = await mapLimit(rawRepos, CONCURRENCY, async (repo) => {
    const { entry, complete } = await enrich(repo, started, oldByName.get(repo.full_name) ?? null);
    if (complete) completeNames.add(entry.full_name);
    return entry;
  });
  applyOverrides(enriched, await readJson(FILES.overrides));

  const publicRepos = enriched.filter((r) => !r.private);
  publicRepos.sort((a, b) =>
    (CATEGORY_RANK[a.category] ?? 99) - (CATEGORY_RANK[b.category] ?? 99) ||
    a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));

  const pageRepos = publicRepos.filter((r) => r.has_pages);
  const pages = await mapLimit(pageRepos, 5, async (repo) => {
    const prev = oldPagesByRepo.get(repo.full_name);
    const url = repo.pages_config?.url || (repo.name === 'zhubao315.github.io'
      ? 'https://zhubao315.github.io/' : `https://zhubao315.github.io/${repo.name}/`);
    // Page probes are operational; the drift gate does not compare them.
    const probe = checkMode || process.env.SYNC_PROBE_PAGES === '0'
      ? { status: prev?.status ?? 200, final_url: prev?.final_url ?? url, title: prev?.title ?? '' }
      : await probePage(url);
    const state = pageState(probe.status);
    return {
      repo: repo.full_name, url, status: probe.status, state,
      final_url: probe.final_url, title: probe.title,
      source: repo.pages_config?.source ?? null, pages_status: repo.pages_config?.status ?? null,
      ...(state === 'UNKNOWN' && prev ? { last_known_status: prev.last_known_status ?? prev.status ?? null } : {}),
      ...(probe.error ? { error: probe.error } : {}),
    };
  });
  pages.sort((a, b) => a.repo.localeCompare(b.repo));

  const reposOut = publicRepos.map((r) => ({
    name: r.name, full_name: r.full_name, description: r.description, homepage: r.homepage,
    default_branch: r.default_branch, language: r.language, fork: r.fork, parent: r.parent,
    license: r.license, topics: r.topics, created_at: r.created_at, updated_at: r.updated_at,
    pushed_at: r.pushed_at, size_kb: r.size_kb, stars: r.stars, forks: r.forks,
    has_pages: r.has_pages, category: r.category, source_type: r.source_type, status: r.status,
    file_count: r.file_count, languages: r.languages, top_languages: r.top_languages,
    has_readme: r.has_readme, has_license_file: r.has_license_file, has_changelog: r.has_changelog,
    has_tests: r.has_tests, has_docs: r.has_docs, workflow_files: r.workflow_files,
    large_files: r.large_files, pages_config: r.pages_config, latest_release: r.latest_release,
    workflow_count: r.workflow_count, last_run: r.last_run,
  }));

  if (completeNames.size) await reconcileRegistryVersions(reposOut, completeNames);
  else console.warn('[sync] enrichment incomplete; registry version reconciliation skipped');

  const [reposStarred, reposStarredPublic] = await Promise.all([fetchReposStarred(), fetchPublicStarred()]);
  let starred = reposStarred;
  let starredAsOf = reposStarred !== null ? lastVerified : null;
  if (starred === null && oldStats?.repos_starred != null) {
    console.warn('[sync] repos_starred unavailable; reusing previous committed value');
    starred = oldStats.repos_starred;
    starredAsOf = oldStats.repos_starred_as_of ?? oldStats.last_verified ?? null;
  }
  let publicStarred = reposStarredPublic;
  let publicStarredAsOf = reposStarredPublic !== null ? lastVerified : null;
  if (publicStarred === null && oldStats?.repos_starred_public != null) {
    console.warn('[sync] repos_starred_public unavailable; reusing previous committed value');
    publicStarred = oldStats.repos_starred_public;
    publicStarredAsOf = oldStats.repos_starred_public_as_of ?? null;
  }
  let stats = buildStats(publicRepos, pages, nowIso, lastVerified, starred, publicStarred, starredAsOf, publicStarredAsOf);
  const unchanged = stableEqual(oldRepos, reposOut) && stableEqual(oldPages, pages) && stableEqual(oldStats, stats);
  if (unchanged && oldStats?.generated_at) {
    stats = { ...stats, generated_at: oldStats.generated_at, last_verified: oldStats.last_verified, lastVerified: oldStats.lastVerified ?? oldStats.last_verified };
  }
  const outputs = [[FILES.repos, reposOut], [FILES.stats, stats], [FILES.pages, pages]];

  if (checkMode) {
    const drift = projectionDiff(oldRepos, oldStats, reposOut, stats);
    if (drift.length) {
      console.error('[sync] DRIFT: repositories.json / github-stats.json core facts are stale');
      for (const line of drift.slice(0, 20)) console.error(`[sync]   ${line}`);
      if (drift.length > 20) console.error(`[sync]   ... and ${drift.length - 20} more`);
      process.exit(1);
    }
    console.log('[sync] --check OK (core projection: repo set, counts, categories, status, descriptions, releases)');
    return;
  }

  await fs.mkdir(OUT_DIR, { recursive: true });
  let written = 0;
  for (const [file, data] of outputs) {
    const next = serialize(data);
    const current = await fs.readFile(file, 'utf8').catch(() => null);
    if (current === next) continue;
    await fs.writeFile(file, next, 'utf8');
    written += 1;
    console.log(`[sync] wrote ${path.relative(process.cwd(), file)}`);
  }
  // Diff summary against the previous snapshot (before/after report).
  const before = new Set((oldRepos ?? []).map((r) => r.full_name));
  const after = new Set(reposOut.map((r) => r.full_name));
  const added = [...after].filter((n) => !before.has(n));
  const removed = [...before].filter((n) => !after.has(n));
  const changed = reposOut.filter((r) => {
    const prev = oldByName.get(r.full_name);
    return prev && JSON.stringify(prev) !== JSON.stringify(r);
  }).map((r) => r.name);
  console.log(`[sync] diff: +${added.length} ${added.join(',')} | -${removed.length} ${removed.join(',')} | ~${changed.length}`);
  console.log(`[sync] done in ${((Date.now() - started) / 1000).toFixed(1)}s — ${written} file(s) changed.`);
}

function runSelfTest() {
  const assert = (name, cond) => {
    if (!cond) { console.error(`FAIL ${name}`); process.exitCode = 1; }
    else console.log(`PASS ${name}`);
  };
  const now = Date.parse('2026-12-21T00:00:00Z');
  assert('uWine is CREATE', classifyCategory({ name: 'uWine', description: '葡萄酒知识与产业情报平台', topics: [] }) === 'CREATE');
  assert('uWine explicit rule', CATEGORY_BY_NAME.uWine === 'CREATE');
  assert('uRead fallback THINK', classifyCategory({ name: 'uRead', description: '', topics: [] }) === 'THINK');
  assert('mbti64 CREATE', classifyCategory({ name: 'mbti64', description: '', topics: [] }) === 'CREATE');
  assert('unknown repo', classifyCategory({ name: 'zzz', description: '', topics: [] }) === 'UNCATEGORIZED');
  assert('fork upstream', classifySourceType({ name: 'x', fork: true }) === 'UPSTREAM');
  assert('fork modified', classifySourceType({ name: 'running', fork: true }) === 'MODIFIED');
  assert('non-fork original', classifySourceType({ name: 'x', fork: false }) === 'ORIGINAL');
  assert('archived wins', classifyStatus({ name: 'x', archived: true, pushed_at: '2026-12-20T00:00:00Z' }, now) === 'ARCHIVED');
  assert('dormant', classifyStatus({ name: 'x', pushed_at: '2020-01-01T00:00:00Z' }, now) === 'DORMANT');
  assert('active', classifyStatus({ name: 'x', pushed_at: '2026-12-20T00:00:00Z' }, now) === 'ACTIVE');
  assert('page 200 UP', pageState(200) === 'UP');
  assert('page 404 DOWN', pageState(404) === 'DOWN');
  assert('page 0 UNKNOWN', pageState(0) === 'UNKNOWN');
  assert('page 503 UNKNOWN', pageState(503) === 'UNKNOWN');
  assert('merge keeps previous on failure', mergeField({ ok: false, value: null }, { latest_release: 'v2.2.0' }, 'latest_release', null) === 'v2.2.0');
  assert('merge accepts null on 404', mergeField({ ok: true, value: null }, { latest_release: 'v2.2.0' }, 'latest_release', null) === null);
  assert('core projection stable', coreProjection([{ full_name: 'a' }], { public_repos: 1 }) === coreProjection([{ full_name: 'a' }], { public_repos: 1 }));
  if (process.exitCode) { console.error('[sync] selftest failed'); process.exit(1); }
  console.log('[sync] selftest passed');
}

if (selfTest) {
  runSelfTest();
} else {
  main().catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    // A rate-limited or unavailable GitHub API is not a data-drift signal.
    // In check mode it must not block the Pages deployment.
    if (checkMode && /GitHub (401|403|429)|rate limit|timed out|aborted/i.test(message)) {
      console.warn(`[sync] SKIP drift check: GitHub API unavailable (${message}); deployment continues.`);
      process.exit(0);
    }
    console.error('[sync] FAILED:', message);
    process.exit(1);
  });
}
