#!/usr/bin/env node
/**
 * check-agents-registry.mjs — CI guard for src/data/agents/registry.json.
 * Rules (anti-fabrication contract, see docs/evolution audit R1):
 *  - schema validation (required fields, enums, patterns)
 *  - unique ids; repository must exist in generated repositories.json
 *  - version must match the repo's latest_release when a Release exists
 *  - lastVerified must be a real ISO date
 *  - built /agents/ pages must exist after `npm run build`
 * Usage: npm run agents:check
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT = process.cwd();
const failures = [];
const checks = [];
const expect = (name, ok, detail) => {
  checks.push({ name, ok: Boolean(ok), detail });
  if (!ok) failures.push(`${name}: ${detail}`);
};

const readJson = async (file) => JSON.parse(await fs.readFile(path.join(ROOT, file), 'utf8'));

// ---- minimal JSON-schema validator (type/enum/required/additionalProperties/pattern/items/minItems/minLength) ----
function validate(instance, schema, at = '$') {
  const errors = [];
  const types = schema.type ? (Array.isArray(schema.type) ? schema.type : [schema.type]) : null;
  if (types) {
    const actual = Array.isArray(instance) ? 'array' : instance === null ? 'null' : typeof instance;
    if (!types.includes(actual)) errors.push(`${at}: expected ${types.join('|')}, got ${actual}`);
  }
  if ('const' in schema && instance !== schema.const) errors.push(`${at}: expected const`);
  if (schema.enum && !schema.enum.includes(instance)) errors.push(`${at}: "${instance}" not in enum`);
  if (typeof instance === 'string') {
    if (schema.pattern && !new RegExp(schema.pattern).test(instance)) errors.push(`${at}: does not match ${schema.pattern}`);
    if (schema.minLength !== undefined && instance.length < schema.minLength) errors.push(`${at}: shorter than minLength ${schema.minLength}`);
  }
  if (Array.isArray(instance) && schema.minItems !== undefined && instance.length < schema.minItems) {
    errors.push(`${at}: fewer than minItems ${schema.minItems}`);
  }
  if (Array.isArray(instance) && schema.items) {
    instance.forEach((item, i) => errors.push(...validate(item, schema.items, `${at}[${i}]`)));
  }
  if (instance && typeof instance === 'object' && !Array.isArray(instance)) {
    for (const key of schema.required ?? []) {
      if (!(key in instance)) errors.push(`${at}.${key}: required`);
    }
    for (const [key, value] of Object.entries(instance)) {
      const sub = schema.properties?.[key];
      if (sub) errors.push(...validate(value, sub, `${at}.${key}`));
      else if (schema.additionalProperties === false) errors.push(`${at}.${key}: additional property not allowed`);
    }
  }
  return errors;
}

const registry = await readJson('src/data/agents/registry.json');
const schema = await readJson('src/data/agents/schema.json');
// Resolve the single $ref by hand (validator is dependency-free and does not walk $ref).
const agentSchema = schema.definitions.agent;
const rootSchema = { ...schema, definitions: undefined, properties: { agents: { type: 'array', minItems: 1, items: agentSchema } } };
const schemaErrors = validate(registry, rootSchema);
expect('agents.schema', schemaErrors.length === 0, schemaErrors.slice(0, 8).join('; ') || 'schema ok');

const agents = registry.agents ?? [];
const ids = agents.map((a) => a.id);
expect('agents.unique_ids', new Set(ids).size === ids.length, `duplicate ids: ${ids.filter((id, i) => ids.indexOf(id) !== i).join(', ') || 'none'}`);

// repository + three-field version reconciliation against the GitHub sync
// snapshot (acceptance round 2): packageVersion = source, releaseVersion =
// published Release, verifiedVersion = tested. Rules:
//  - a live Release must be reflected in releaseVersion (no silent skips
//    when the registry says "—" while GitHub has a Release);
//  - a claimed verifiedVersion needs verifiedAt + verificationEvidence.
const repos = await readJson('src/data/generated/repositories.json');
const repoByName = new Map(repos.map((r) => [r.name, r]));
for (const agent of agents) {
  const name = agent.repository?.replace('https://github.com/zhubao315/', '');
  const repo = repoByName.get(name);
  expect(`agents.repo_exists.${agent.id}`, Boolean(repo), `${agent.repository} → ${name ?? '?'}`);
  if (repo?.latest_release) {
    const rel = agent.releaseVersion ?? '—';
    expect(`agents.release_match.${agent.id}`, rel === repo.latest_release,
      `releaseVersion "${rel}" ≠ live latest_release "${repo.latest_release}" (run sync:github or update registry)`);
  }
  if (agent.verifiedVersion && agent.verifiedVersion !== '—') {
    expect(`agents.verified_evidence.${agent.id}`,
      Boolean(agent.verifiedAt) && Boolean(agent.verificationEvidence),
      'verifiedVersion claimed without verifiedAt/verificationEvidence');
    expect(`agents.verified_at.${agent.id}`, /^\d{4}-\d{2}-\d{2}$/.test(agent.verifiedAt ?? ''),
      `verifiedAt "${agent.verifiedAt}" is not ISO YYYY-MM-DD`);
  }
}

// workflows reference existing agents
const workflows = (await readJson('src/data/agents/workflows.json')).workflows ?? [];
const idSet = new Set(ids);
for (const wf of workflows) {
  const missing = (wf.agents ?? []).filter((a) => !idSet.has(a));
  expect(`agents.workflow_refs.${wf.id}`, missing.length === 0, `unknown agent refs: ${missing.join(', ') || 'none'}`);
}

// built pages must exist (run after build)
for (const page of ['agents', 'agents/directory', 'agents/workflows', 'agents/skills', 'agents/architecture', 'agents/security']) {
  const file = path.join(ROOT, 'dist', page, 'index.html');
  const exists = await fs.access(file).then(() => true, () => false);
  expect(`agents.page_built.${page}`, exists, `dist/${page}/index.html missing (run npm run build)`);
}

// directory page must render every registered agent id
const dirHtml = await fs.readFile(path.join(ROOT, 'dist/agents/directory/index.html'), 'utf8').catch(() => '');
for (const agent of agents) {
  expect(`agents.directory_renders.${agent.id}`, dirHtml.includes(agent.id), `directory page missing agent ${agent.id}`);
}

// honesty guard: no fake live-execution claims
const hubHtml = await fs.readFile(path.join(ROOT, 'dist/agents/index.html'), 'utf8').catch(() => '');
expect('agents.hub_no_fake_runtime', hubHtml.includes('未接入') || hubHtml.includes('PENDING') || hubHtml.includes('静态'),
  'Agent Hub 首页必须明示当前为静态门户/Runtime 未接入');

// ---- Registry V3 guards (Round 2 PROMPT 01, 2026-12-15) ----
// 1) 用户确认的长期决策不得被自动脚本回退（uRead 全开终局，2026-12-15 两次确认）
const rc = agents.find((a) => a.id === 'reading-companion');
if (rc) {
  const note = rc.statusNote ?? '';
  const noRevert = !note.includes('待切换') && !note.includes('必须先切白名单') && !note.includes('切换前');
  const hasDecision = note.includes('长期正式决策') || note.includes('终局');
  expect('agents.user_decision_guard.uRead', noRevert && hasDecision,
    'reading-companion 必须如实记录全量为长期正式决策，不得回退为「白名单待切换」口径');
}
for (const wf of workflows) {
  const stalePre = (wf.prerequisites ?? []).filter((p) => p.includes('白名单'));
  expect(`agents.no_stale_whitelist_prereq.${wf.id}`, stalePre.length === 0,
    `prerequisite 引用已作废的白名单切换: ${stalePre.join('; ')}`);
}
// 2) BLOCKED/PENDING 必须给出原因（statusNote 足够具体）
for (const a of agents) {
  if (['BLOCKED', 'PENDING'].includes(a.verificationStatus)) {
    expect(`agents.blocked_has_reason.${a.id}`, (a.statusNote ?? '').length >= 20,
      'BLOCKED/PENDING 状态的 statusNote 过短，必须说明原因');
  }
  // 3) VERIFIED 必须有对应测试或运行证据
  if (a.verificationStatus === 'VERIFIED') {
    expect(`agents.verified_has_evidence.${a.id}`,
      Boolean((a.verificationEvidence ?? '').trim()) || (a.tests ?? []).length > 0,
      'VERIFIED 状态必须有 verificationEvidence 或 tests 记录');
  }
  // 4) 过期核验提醒（WARN，不阻断：提醒人工复验）
  const ageDays = a.lastVerified ? Math.floor((Date.now() - Date.parse(a.lastVerified)) / 86400000) : NaN;
  if (!Number.isNaN(ageDays) && ageDays > 14) {
    console.warn(`WARN agents.stale_verification.${a.id} — lastVerified ${a.lastVerified} 已 ${ageDays} 天，请复验`);
  }
}


for (const check of checks) {
  console.log(`${check.ok ? 'PASS' : 'FAIL'} ${check.name}${check.ok ? '' : ` — ${check.detail}`}`);
}
if (failures.length) {
  console.error(`\n[agents] ${failures.length} failure(s)`);
  process.exit(1);
}
console.log(`\n[agents] all ${checks.length} checks passed`);
