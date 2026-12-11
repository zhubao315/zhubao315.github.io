#!/usr/bin/env node
/**
 * audit-a11y-axe.mjs — axe-core automated accessibility scan.
 *
 * Complements audit-devices.mjs (layout/structure). Covers WCAG A/AA rules
 * axe implements: color-contrast, ARIA validity, focus order heuristics,
 * form labels, alt text, heading order. NOT covered: screen-reader behavior,
 * real-device rendering, keyboard-only walkthrough — those stay manual.
 *
 * Usage:
 *   BASE_URL=https://zhubao315.github.io npm run audit:a11y
 */
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { promises as fs } from 'node:fs';

const require = createRequire(import.meta.url);
const AXE_VERSION = require('axe-core/package.json').version;

const BASE = (process.env.BASE_URL || 'https://zhubao315.github.io').replace(/\/$/, '');
const ROUTES = ['/', '/work/', '/repositories/', '/about/', '/books/', '/think/', '/explore/'];
const VIEWPORTS = [
  { name: '390', width: 390, height: 844 },
  { name: '1440', width: 1440, height: 900 },
];
const generatedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

const browser = await chromium.launch({ headless: true });
const axeSource = await fs.readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
const results = [];

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  for (const route of ROUTES) {
    const page = await context.newPage();
    try {
      for (let attempt = 1; ; attempt += 1) {
        try {
          await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
          break;
        } catch (e) {
          if (attempt >= 2) throw e;
        }
      }
      await page.waitForTimeout(600);
      await page.addScriptTag({ content: axeSource });
      const axe = await page.evaluate(async () => {
        const r = await window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] },
        });
        return {
          violations: r.violations.map((v) => ({
            id: v.id,
            impact: v.impact,
            help: v.help,
            helpUrl: v.helpUrl,
            nodes: v.nodes.length,
            sample: v.nodes.slice(0, 3).map((n) => ({
              target: n.target.join(' '),
              summary: (n.failureSummary || '').split('\n').slice(0, 3).join(' / ').slice(0, 200),
            })),
          })),
          incomplete: r.incomplete.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })),
          passes: r.passes.length,
          inapplicable: r.inapplicable.length,
        };
      });
      results.push({ viewport: vp.name, route, ...axe });
    } catch (e) {
      results.push({ viewport: vp.name, route, error: String(e.message).slice(0, 120) });
    }
    await page.close();
  }
  await context.close();
}
await browser.close();

const report = {
  _meta: {
    generated_at: generatedAt,
    base_url: BASE,
    tool: `axe-core ${AXE_VERSION} via Playwright Chromium`,
    caveat: '自动扫描，覆盖 axe 实现的 WCAG A/AA 规则；屏幕阅读器与真机键盘走查仍需人工。incomplete = 需人工复核的疑似项。',
  },
  results,
};
await fs.mkdir('docs', { recursive: true });
await fs.writeFile('docs/a11y-axe-baseline.json', `${JSON.stringify(report, null, 2)}\n`);

const errors = results.filter((r) => r.error);
const checks = results.filter((r) => !r.error);
const sev = { critical: 0, serious: 0, moderate: 0, minor: 0 };
for (const r of checks) for (const v of r.violations) if (sev[v.impact] !== undefined) sev[v.impact] += v.nodes;
const incompleteTotal = checks.reduce((a, r) => a + r.incomplete.reduce((b, v) => b + v.nodes, 0), 0);

const lines = [
  '# axe-core 无障碍自动扫描基线',
  '',
  `- 生成时间：${generatedAt}`,
  `- 来源：${BASE}（axe-core ${AXE_VERSION}，Playwright Chromium，2 视口 × ${ROUTES.length} 路由）`,
  `- 导航成功 ${checks.length} 组${errors.length ? `，失败 ${errors.length} 组` : ''}`,
  '',
  '## 违规节点数（按严重度）',
  '',
  '| 严重度 | 违规节点数 |',
  '| --- | ---: |',
  `| critical | ${sev.critical} |`,
  `| serious | ${sev.serious} |`,
  `| moderate | ${sev.moderate} |`,
  `| minor | ${sev.minor} |`,
  `| incomplete（需人工复核） | ${incompleteTotal} |`,
  '',
  '## 明细（critical / serious）',
  '',
];
for (const r of checks) {
  const hot = r.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  if (!hot.length) continue;
  for (const v of hot) {
    lines.push(`### ${r.viewport}px ${r.route} — ${v.id} (${v.impact}, ${v.nodes} 处)`);
    lines.push(`- ${v.help} — ${v.helpUrl}`);
    for (const s of v.sample) lines.push(`  - \`${s.target}\` ${s.summary}`);
    lines.push('');
  }
}
lines.push('## 导航失败', '');
for (const r of errors) lines.push(`- ${r.viewport}px ${r.route}: ${r.error}`);
lines.push(
  '',
  '## 人工复核范围（本扫描不覆盖）',
  '',
  '- 屏幕阅读器（NVDA/VoiceOver）实际朗读顺序与语义',
  '- 真机键盘/外接键盘焦点可见性与操作路径',
  '- 动态内容（筛选、移动菜单展开）的 ARIA 状态同步',
  '',
);
await fs.writeFile('docs/a11y-axe-baseline.md', lines.join('\n'));
console.log(`[axe] ${checks.length} scans; critical=${sev.critical} serious=${sev.serious} moderate=${sev.moderate} minor=${sev.minor} incomplete=${incompleteTotal}; wrote docs/a11y-axe-baseline.{json,md}`);