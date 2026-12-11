#!/usr/bin/env node
/**
 * audit-devices.mjs — reproducible multi-viewport layout + a11y structure audit.
 *
 * NOT an axe scan, NOT real-device testing. Playwright Chromium at fixed
 * viewports checks horizontal overflow, images without alt, unlabeled controls,
 * duplicate ids, heading structure and small touch targets.
 *
 * Usage:
 *   BASE_URL=https://zhubao315.github.io node scripts/audit-devices.mjs
 */
import { chromium } from 'playwright';
import { promises as fs } from 'node:fs';
import process from 'node:process';

const BASE = (process.env.BASE_URL || 'https://zhubao315.github.io').replace(/\/$/, '');
const ROUTES = ['/', '/work/', '/repositories/', '/about/', '/books/', '/think/'];
const VIEWPORTS = [
  { name: '320', width: 320, height: 568 },
  { name: '360', width: 360, height: 740 },
  { name: '390', width: 390, height: 844 },
  { name: '430', width: 430, height: 932 },
  { name: '768', width: 768, height: 1024 },
  { name: '1024', width: 1024, height: 768 },
  { name: '1440', width: 1440, height: 900 },
  { name: '1920', width: 1920, height: 1080 },
];
const generatedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const browser = await chromium.launch({ headless: true });
const results = [];

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
  for (const route of ROUTES) {
    const page = await context.newPage();
    try {
      // 单次重试：线上偶发 30s 导航超时（网络抖动），重试后仍失败才记为导航失败。
      for (let attempt = 1; ; attempt += 1) {
        try {
          await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
          break;
        } catch (e) {
          if (attempt >= 2) throw e;
        }
      }
      await page.waitForTimeout(600);
    } catch (e) {
      results.push({ viewport: vp.name, route, error: String(e.message).slice(0, 120) });
      await page.close();
      continue;
    }
    const audit = await page.evaluate((width) => {
      const out = {
        docWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        overflow: document.documentElement.scrollWidth > width + 1,
        imgsNoAlt: 0,
        controlsNoName: 0,
        duplicateIds: [],
        h1Count: document.querySelectorAll('h1').length,
        h1Empty: 0,
        inputsNoLabel: 0,
        smallTargets: [],
        smallTargetCount: 0,
      };
      document.querySelectorAll('img').forEach((el) => {
        if (!el.hasAttribute('alt')) out.imgsNoAlt += 1;
      });
      const nameOf = (el) =>
        (el.getAttribute('aria-label') || el.getAttribute('title') ||
         el.textContent || '').trim() ||
        (el.getAttribute('aria-labelledby') ? 'labelled' : '');
      const isHidden = (el) =>
        !el.offsetParent || el.closest('details:not([open])') ||
        getComputedStyle(el).visibility === 'hidden';
      document.querySelectorAll('button, a[href], select, [role="button"]').forEach((el) => {
        if (isHidden(el)) return;
        if (!nameOf(el)) out.controlsNoName += 1;
        if (width <= 768) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44)) {
            out.smallTargets.push({ tag: el.tagName, cls: String(el.className).slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) });
          }
        }
      });
      const ids = new Set();
      document.querySelectorAll('[id]').forEach((el) => {
        if (ids.has(el.id)) out.duplicateIds.push(el.id);
        ids.add(el.id);
      });
      document.querySelectorAll('h1').forEach((el) => { if (!el.textContent.trim()) out.h1Empty += 1; });
      document.querySelectorAll('input:not([type=hidden]), textarea').forEach((el) => {
        const labelled = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') ||
          (el.id && document.querySelector(`label[for="${el.id}"]`)) || el.closest('label');
        if (!labelled) out.inputsNoLabel += 1;
      });
      out.smallTargets = out.smallTargets.slice(0, 8);
      out.smallTargetCount = out.smallTargets.length;
      return out;
    }, vp.width);
    results.push({ viewport: vp.name, route, ...audit });
    await page.close();
  }
  await context.close();
}
await browser.close();

const report = {
  _meta: {
    generated_at: generatedAt,
    base_url: BASE,
    tool: 'Playwright Chromium fixed viewports + DOM structural checks',
    caveat: '不是真实设备测试，不是 axe 扫描；只覆盖结构与布局，颜色对比/屏幕阅读器需人工复核。',
  },
  results,
};

await fs.mkdir('docs', { recursive: true });
await fs.writeFile('docs/device-a11y-baseline.json', `${JSON.stringify(report, null, 2)}\n`);

const errors = results.filter((r) => r.error);
const checks = results.filter((r) => !r.error);
const problems = checks.filter((r) => r.overflow || r.imgsNoAlt || r.controlsNoName || r.duplicateIds.length || r.h1Count !== 1 || r.h1Empty || r.inputsNoLabel || r.smallTargetCount);
const lines = [
  '# 多设备视口与无障碍结构基线',
  '',
  `- 生成时间：${generatedAt}`,
  `- 来源：${BASE}（Playwright Chromium 固定视口，不是真实设备，不是 axe）`,
  `- 检查：${results.length} 组（8 视口 × 6 路由），导航成功 ${checks.length} 组${errors.length ? `，失败 ${errors.length} 组` : ''}`,
  '',
  '## 汇总',
  '',
  `| 检查项 | 异常组数 |`,
  '| --- | ---: |',
  `| 导航失败 | ${errors.length} |`,
  `| 横向溢出 | ${checks.filter((r) => r.overflow).length} |`,
  `| 图片缺 alt | ${checks.filter((r) => r.imgsNoAlt).length} |`,
  `| 控件无可访问名称 | ${checks.filter((r) => r.controlsNoName).length} |`,
  `| 重复 id | ${checks.filter((r) => r.duplicateIds.length).length} |`,
  `| H1 数量 ≠ 1 | ${checks.filter((r) => r.h1Count !== 1).length} |`,
  `| 输入框无标签 | ${checks.filter((r) => r.inputsNoLabel).length} |`,
  `| 小触摸目标（≤768px） | ${checks.filter((r) => r.smallTargetCount).length} |`,
  '',
  '## 异常明细（最多 40 条）',
  '',
  ...errors.map((r) => `- 导航失败：${r.viewport}px ${r.route}: ${String(r.error).slice(0, 100)}`),
  '',
  '## 已知例外',
  '',
  '- 正文内联文本链接（.text-link 及内容区无类名链接）低于 44px：满足 WCAG 2.5.8 AA（≥24px 或间距等效），44px 属 WCAG 2.5.5 增强级；放大命中区会改变行距与品牌排版，暂不处理。',
  '- 颜色对比度、屏幕阅读器与键盘焦点顺序需 axe 扫描与人工真机复核，本脚本不覆盖。',
  '',
  ...problems.slice(0, 40).map((r) =>
    `- ${r.viewport}px ${r.route}: overflow=${r.overflow} alt=${r.imgsNoAlt} name=${r.controlsNoName} dupId=${r.duplicateIds.length} h1=${r.h1Count} label=${r.inputsNoLabel} small=${r.smallTargetCount} ${r.smallTargets?.length ? JSON.stringify(r.smallTargets.slice(0, 3)) : ''}`),
  '',
];
await fs.writeFile('docs/device-a11y-baseline.md', lines.join('\n'));
console.log(`[devices] ${results.length} checks, ${problems.length} with findings; wrote docs/device-a11y-baseline.{json,md}`);
