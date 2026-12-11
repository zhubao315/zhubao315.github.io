# 浏览器性能基线（实验室实测）

- 生成时间：2026-12-11T05:58:10Z
- 来源：live before P2 (lab, real network)（https://zhubao315.github.io）
- 工具：Playwright Chromium + PerformanceObserver；**不是 Lighthouse，不是 RUM**。INP 未采样。
- 目标（Google 建议，按移动端/桌面端第 75 百分位）：LCP ≤ 2500ms、INP ≤ 200ms、CLS ≤ 0.1。
- 本机到目标站点的网络延迟会计入 TTFB/LCP，不能等同于用户所在地表现。

| 视口 | 路由 | 状态 | TTFB ms | DCL ms | LCP ms | CLS | Long Tasks | 传输 KiB | 错误 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| mobile | / | 200 | 279 | 1010 | 1032 | 0 | 1 | 180 | 0 |
| mobile | /work/ | 200 | 271 | 634 | 656 | 0 | 1 | 20 | 0 |
| mobile | /think/ | 200 | 287 | 409 | 656 | 0.001 | 0 | 16 | 0 |
| mobile | /books/ | 200 | 269 | 747 | 764 | 0 | 1 | 37 | 0 |
| mobile | /repositories/ | 200 | 272 | 660 | 676 | 0 | 1 | 19 | 0 |
| mobile | /about/ | 200 | 260 | 393 | 416 | 0 | 1 | 13 | 0 |
| mobile | /health/ | 200 | 261 | 1198 | 1344 | 0.0447 | 2 | 487 | 0 |
| mobile | /zhuocheng-terminal/ | 200 | 725 | 1332 | 1400 | 0 | 5 | 1183 | 1 |
| desktop | / | 200 | 391 | 770 | 840 | 0 | 1 | 228 | 0 |
| desktop | /work/ | 200 | 98 | 167 | 244 | 0 | 0 | 78 | 0 |
| desktop | /think/ | 200 | 95 | 132 | 196 | 0 | 0 | 16 | 0 |
| desktop | /books/ | 200 | 384 | 504 | 556 | 0 | 0 | 37 | 0 |
| desktop | /repositories/ | 200 | 98 | 222 | 276 | 0 | 0 | 19 | 0 |
| desktop | /about/ | 200 | 94 | 155 | 224 | 0 | 0 | 151 | 0 |
| desktop | /health/ | 200 | 91 | 592 | 652 | 0.2993 | 1 | 487 | 0 |
| desktop | /zhuocheng-terminal/ | 200 | 93 | 197 | 228 | 0 | 0 | 1183 | 1 |

## 说明

- LCP/CLS 来自浏览器 PerformanceObserver，页面加载后等待 1.5 秒采样。
- Long Tasks 计数用于观察主线程阻塞，不等同 INP。
- 复跑：`node scripts/measure-web-vitals.mjs`（可加 `BASE_URL` / `LABEL` 环境变量）。
