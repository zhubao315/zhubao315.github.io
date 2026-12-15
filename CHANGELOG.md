# Changelog

本文件记录主站可核实的变更。只写已经落地并通过门禁的事实，不写路线图承诺。

## 2026-12-15

### 版本治理三字段（验收整改轮 PROMPT 3）
- Agent Registry 弃用单一 `version` 字段，改为 `packageVersion`（源码）/ `releaseVersion`（正式 Release）/ `verifiedVersion` + `verifiedAt` + `verificationEvidence`（实测证据）；`versionSource` 声明版本单源文件。修复漂移：uSkill 2.1.0→2.2.0、ai-agent-master skill-v2.1.0→skill-v2.2.0、uRead 0.34.5→0.35.0、active-watch 2.0.0→2.2.1（Release 已发布）。
- `sync-github-data.mjs` 新增 registry 版本对账：packageVersion 跟随 versionSource 真实文件、releaseVersion 跟随线上 Release（无 Release 如实为「—」）；--check 模式只报告不写。本轮实测「no drift」。
- `check-agents-registry.mjs` 新增 10 项守卫（release_match × N / verified_evidence / verified_at ISO 格式），共 59 项全过。
- `npm run sync:github` 全量刷新：68 公开仓（29 原创/39 Fork，API 实测）。
- Profile README 对账 61→68 仓 + Agent Hub 入口 + 月度自动 stats 同步 job（profile 仓 `eb1de8e`）；主站内容快照 2026-11-26→2026-12-15。

### 场景层接入（生态使用轮 O2）
- /agents/workflows/ 新增「立即试用 · 10 个场景」命令卡区：10 条真实可复制命令（active-watch Agent API + 场景运行器），复用 AgentsCopy 组件；e2e 106/106、agents:check 49/49。

### 易用性迭代 U1（Agent Hub）
- 目录页新增全文搜索（名称/能力/描述，120ms 去抖）；过滤与搜索状态写入 URL query（`?category=…&q=…`），过滤结果链接可直接分享，加载时自动恢复；重置同时清空 URL。
- 新增 e2e：搜索过滤 + 分享链接状态恢复 + 重置清 URL（106/106 通过）。

### Agent Hub（生态进化 R2）
- 新增 `/agents/` 一级入口与 6 个页面：总览、目录（客户端过滤+深链）、工作流、技能资产、架构、安全治理；主导航与页脚新增 AGENTS。
- 新增统一注册表 `src/data/agents/`（registry/schema/categories/workflows/permissions + 类型封装），14 项注册能力、5 条工作流模板，全部标注真实验证状态（VERIFIED/BLOCKED/PENDING 等审计标签）。
- 新增 CI 守卫 `scripts/check-agents-registry.mjs`（`npm run agents:check`，49 项）：Schema 校验、id 唯一、仓库存在性、版本与 GitHub Release 对账、工作流引用完整性、页面构建存在性、诚实性守卫（禁止虚构在线运行）；已并入 `test:all`。
- 新增 e2e `tests/agents.spec.ts`（14 用例：渲染/导航/过滤/深链/复制按钮/移动端无横向溢出/红线清单）。
- 首页新增 Agent Hub 深色控制台入口卡（保留作品集展示与既有数据快照）。
- 修复：Agent 页覆盖 brand-v2 的浅色 `main` 背景（控制台层暗色优先）；目录页隐藏标题泄漏。
- 数字口径对账：个人主页 README「18 个案例」修正为 24（与 `projects.ts` 同源，API 改后读回验证）。
- 门禁实测：build 0 errors；links 3401；seo 66 页；facts 34；agents:check 49；playwright 104/104；三视口截图基线 21 张存档。

## 2026-11-26

### 数据与事实源
- 新增单一事实源：`schemas/portfolio-facts.schema.json`、`src/data/portfolio-facts.json`、`scripts/build-fact-registry.mjs`、`scripts/check-fact-consistency.mjs`。
- CI 增加 GitHub 数据漂移检查、`npm run test:seo`、`npm run facts:build && npm run facts:check`、`npm audit --omit=dev --audit-level=high`。
- 仓库口径统一为 GitHub API：公开 68 / 非 Fork 29 / Fork 39；不再用 `original + modified` 推导非 Fork 数。
- 运动数据按各站 README 更新：健康 1,054 天、跑步 2,044 次 / 24,660 km、骑行 5,808 次 / 45,549 km、徒步 344 次 / 2,694 km；派生合计 8,196 次 / 72,903 km 改为从 `lifeSites` 计算并附 `as_of`。
- uSkill 卡片视觉版本从硬编码 `v1.1 / BETA` 改为读取项目数据（v2.0.0）。

### 体验与可访问性
- OG 图片宽高改为参数化，项目页传入真实尺寸；移除项目页重复的 JSON-LD（每页从 5 个降为 4 个）。
- `.publications-note` 文本对比度从 3.81:1 提升到 7.39:1，字号从 0.56rem 提升到 0.76rem。
- 6 个原生 `<img>` 补齐 width/height；`color-scheme` 与深色 `theme-color` 对齐。
- 文章项目回链按项目名动态映射，不再全部指向 uSkill；THINK 页新增「全部原创文章」入口。
- 修复 3 篇文章中的 6 处相对链接断裂；`check-links.mjs` 现在会解析相对链接。
- 书稿页「相关观点」改为从文章集合实时读取标题，不再使用手写标题表（实测发现 `obsidian-governance-workflow` 的旧标题已与文章实际标题不符）；指向不存在文章的条目自动跳过。
- 案例页新增「03 / ENGINEERING DECISIONS / 技术决策与取舍」区块；uSkill、uRead、Knowledge Base Engineering、Quantified Life 四个旗舰项目已写入可追溯的决策、理由和取舍，Evidence / Boundaries 顺延为 04 / 05。

### 内容
- 补齐 `/books/` 与 4 个书稿落地页、真实书封与互引（提交 `06b8382` 及其前序提交）。
- README 与 content manifest 的数量、快照日期与 CI 说明同步到当前状态。

### 性能
- 新增 `npm run measure:baseline`，把 `dist/` 的静态构成写入 `docs/perf-baseline.{json,md}`（实验室静态分析，非 Lighthouse / RUM）。
- `npm run build` 增加 `scripts/dedupe-brand-assets.mjs`：只从 `dist/brand` 移除 SHA-256 完全相同且未被 HTML 引用的导出副本，`public/brand/` 源文件和 manifest 哈希不变。实测产物从 588 文件 / 21,837 KiB 降到 544 文件 / 18,745 KiB。

### 链接与巡检
- 新增 `npm run test:links:external` 与 `external-links.yml`（每周 + 手动，诊断性、不阻断部署）；403/429/5xx/网络超时记为警告，只有 404/410 记为断链，报告写入 `docs/link-report.json`。
- 外链巡检发现并修复 3 处真实问题：`uRepo` 的 Pages 404、`DockerTarBuilder` 的外部域名 404、404 页面 canonical 指向不存在的 `/404/`。前两者从仓库目录移除失效入口（`src/data/broken-homepages.json` 记录原因），noindex 页面不再输出 canonical / og:url。
- 最新外链巡检：194 个 URL，0 断链，16 条警告（网络超时/反爬）；内链 2572 条 0 断链。

### 实测性能（2026-11-28，实验室移动端 Lighthouse）
- 页头/页脚 Logo 从 273 KB / 250 KB 的 PNG 换成同设计的矢量 SVG（1.4 KB / 3.5 KB）。
- 首屏三种 woff2 字体加 `rel=preload`。
- 结果：Performance 76 → **98**，LCP 5.0 s → **2.5 s**，CLS 0.122 → **0**，总传输 771 KiB → **251 KiB**；Best Practices 96 / SEO 100 不变。这是实验室数据，不是 RUM。详见 `/oc/docs/quality/lighthouse-lab.md`。
- 无障碍修正：移动菜单 visible 文字与 aria-label 冲突、深色页脚与浅色面板小字对比度、仓库页链接只靠颜色区分、ABOUT 页 scoped style 里的亮蓝色强调文字。按明暗背景分别设置 `--muted` 上下文变量，复测首页、WORK、REPOS、THINK、EXPLORE、ABOUT、BOOKS、ARTICLES 八个页面的 Accessibility 均为 **100**；LCP 均 ≤2.9 s、CLS 0。
- 巡检降噪与历史：`docs/link-report.json` 现在包含 `noise_reduction`，把最近 2 次运行中出现过的断链标为「已知问题」，只把新出现的记为事件；同时追加写入 `docs/link-history.jsonl`（最多保留 200 次），CI 工件同时上传两者。

## 验证口径

每次改动后运行：`npm run build`、`npm run test:links`、`npm run test:seo`、`npm run facts:build`、`npm run facts:check`、`npm audit`、`npx playwright test`。最新一次本地结果：2572 条内链 0 断链、55 页 SEO 0 错误、28 项事实检查通过、生产依赖 0 漏洞。
