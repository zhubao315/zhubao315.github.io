#!/usr/bin/env node
/**
 * measure-web-vitals.mjs — repeatable browser lab measurement.
 *
 * NOT Lighthouse and NOT field/RUM data. Launch Chromium via Playwright,
 * visit the built/deployed pages and collect PerformanceObserver based
 * LCP/CLS plus navigation timing. INP is not sampled (no scripted interaction).
 *
 * Usage:
 *   BASE_URL=https://zhubao315.github.io node scripts/measure-web-vitals.mjs
 *   npm run preview & BASE_URL=http://localhost:4321 node scripts/measure-web-vitals.mjs
 */
import { chromium } from 'playwright';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const BASE = (process.env.BASE_URL || 'https://zhubao315.github.io').replace(/\/$/, '');
const LABEL = process.env.LABEL || (BASE.includes('localhost') ? 'local preview (lab)' : 'live site via Playwright (lab, real network)');
const ROUTES = ['/', '/work/', '/think/', '/books/', '/repositories/', '/about/', '/health/', '/zhuocheng-terminal/'];
const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
];
const OUT_DIR = path.resolve('docs');
const generatedAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

const browser = await chromium.launch({ headless: true });
const results = [];

for (const vp of VIEWPORTS) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
    userAgent: vp.name === 'mobile'
      ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
      : 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  for (const route of ROUTES) {
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.__v = { lcp: 0, cls: 0, longTasks: 0, shifts: 0 };
      try {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) window.__v.lcp = Math.max(window.__v.lcp, e.startTime);
        }).observe({ type: 'largest-contentful-paint', buffered: true });
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) {
            if (!e.hadRecentInput) { window.__v.cls += e.value; window.__v.shifts += 1; }
          }
        }).observe({ type: 'layout-shift', buffered: true });
        new PerformanceObserver((list) => { window.__v.longTasks += list.getEntries().length; })
          .observe({ type: 'longtask', buffered: true });
      } catch (_) { /* observer unsupported */ }
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 120)));
    page.on('requestfailed', (r) => errors.push(`requestfailed ${r.url().slice(0, 100)}`));
    let status = 0;
    try {
      const resp = await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
      status = resp?.status() ?? 0;
      await page.waitForTimeout(1500);
    } catch (e) {
      errors.push(String(e.message).slice(0, 120));
    }
    const metrics = await page.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0] || {};
      const res = performance.getEntriesByType('resource');
      const bytes = (n.transferSize || 0) + res.reduce((s, r) => s + (r.transferSize || 0), 0);
      const v = window.__v || {};
      return {
        ttfb_ms: Math.round(n.responseStart || 0),
        dcl_ms: Math.round(n.domContentLoadedEventEnd || 0),
        load_ms: Math.round(n.loadEventEnd || 0),
        lcp_ms: Math.round(v.lcp || 0),
        cls: Number((v.cls || 0).toFixed(4)),
        layout_shifts: v.shifts || 0,
        long_tasks: v.longTasks || 0,
        resources: res.length,
        transfer_kib: Math.round(bytes / 1024),
      };
    }).catch(() => null);
    results.push({ viewport: vp.name, route, status, errors, metrics });
    await page.close();
  }
  await context.close();
}
await browser.close();

const report = {
  _meta: {
    generated_at: generatedAt,
    source: LABEL,
    base_url: BASE,
    tool: 'Playwright Chromium + PerformanceObserver (lab)',
    caveat: '不是 Lighthouse，不是真实用户数据(RUM)。INP 未采样（无脚本交互）。不得据此宣称生产环境 Core Web Vitals 达标。',
    targets: { lcp_ms: 2500, cls: 0.1, inp_ms: 200 },
  },
  results,
};

await fs.mkdir(OUT_DIR, { recursive: true });
await fs.writeFile(path.join(OUT_DIR, 'web-vitals-baseline.json'), `${JSON.stringify(report, null, 2)}\n`);

const rows = results.map((r) => {
  const m = r.metrics || {};
  return `| ${r.viewport} | ${r.route} | ${r.status} | ${m.ttfb_ms ?? '—'} | ${m.dcl_ms ?? '—'} | ${m.lcp_ms ?? '—'} | ${m.cls ?? '—'} | ${m.long_tasks ?? '—'} | ${m.transfer_kib ?? '—'} | ${r.errors.length} |`;
});
const lines = [
  '# 浏览器性能基线（实验室实测）',
  '',
  `- 生成时间：${generatedAt}`,
  `- 来源：${LABEL}（${BASE}）`,
  '- 工具：Playwright Chromium + PerformanceObserver；**不是 Lighthouse，不是 RUM**。INP 未采样。',
  '- 目标（Google 建议，按移动端/桌面端第 75 百分位）：LCP ≤ 2500ms、INP ≤ 200ms、CLS ≤ 0.1。',
  '- 本机到目标站点的网络延迟会计入 TTFB/LCP，不能等同于用户所在地表现。',
  '',
  '| 视口 | 路由 | 状态 | TTFB ms | DCL ms | LCP ms | CLS | Long Tasks | 传输 KiB | 错误 |',
  '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |',
  ...rows,
  '',
  '## 说明',
  '',
  '- LCP/CLS 来自浏览器 PerformanceObserver，页面加载后等待 1.5 秒采样。',
  '- Long Tasks 计数用于观察主线程阻塞，不等同 INP。',
  '- 复跑：`node scripts/measure-web-vitals.mjs`（可加 `BASE_URL` / `LABEL` 环境变量）。',
  '',
];
await fs.writeFile(path.join(OUT_DIR, 'web-vitals-baseline.md'), lines.join('\n'));
console.log(`[vitals] ${results.length} measurements; wrote docs/web-vitals-baseline.{json,md}`);
