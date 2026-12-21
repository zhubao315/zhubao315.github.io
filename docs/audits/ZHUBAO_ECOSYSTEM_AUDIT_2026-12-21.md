# ZHUBAO 生态全量审计 · 2026-12-21

> 审计基准：2026-12-21 · 审计者：Hermes（本地 clone + GitHub 公开 API + 静态代码阅读）
> 范围：`zhubao315`（Profile）、`zhubao315.github.io`（主站）、`uWine`、`active-watch` 及 GitHub 账号公开仓库清单。
> 本报告只做审计，不改业务代码（本轮仅运行了主站自带的检查脚本）。

## 0. 方法与证据边界

**证据等级**

| 标记 | 含义 |
|---|---|
| ✅ 实测 | 本轮实际运行/查询所得（API、脚本、构建） |
| 📄 代码 | 直接阅读仓库源码所得 |
| 📚 文档 | 仓库内文档/快照的记载，未独立复算 |
| ❓ 未验证 | 本轮无法验证（无权限、无日志、无凭据） |

**本轮实际做了什么**

- 克隆并检查 4 个仓库：`zhubao315.github.io`（HEAD `24e6f32`，2026-12-15）、`zhubao315`（HEAD `eb1de8e`，2026-12-15）、`active-watch`（HEAD `8d627c3`，2026-12-21）、`uWine`（本地工作副本 `/data/obsidian/hermes/.runtime/uwine`，HEAD `4d69ef5` = origin/main，2026-12-21）。
- GitHub API（未认证）：`/users/zhubao315`、`/users/zhubao315/repos`（全部分页）、`/repos/{owner}/{repo}/actions/runs`（4 个仓库）。
- 主站本地验证：`npm ci` → `npm run build` → `npm run test:seo` → `npm run test:links` → `npm run facts:build` → `npm run facts:check`。
- npm registry 查询 Astro 最新版本。

**没有做什么**

- 没有对全部 69 个仓库逐一做源代码级安全审计；Fork/上游仓库只看 API 元数据。
- 没有拿到 GitHub Actions 失败步骤的原始日志（需要仓库权限）→ 同步失败根因是代码 + 官方文档推断，标记为「高度疑似」。
- 没有做真机/读屏浏览器验收（Playwright 浏览器未安装）；主站已有 2026-12-11 的 axe 基线可引用。

**本轮关键 API 事实（✅ 实测，2026-12-21）**

| 指标 | API 实测 | 仓库内快照（2026-12-15） | 差异 |
|---|---:|---:|---|
| 公开仓库 | **69** | 68 | +1（uWine） |
| 非 Fork | **30** | 29 | +1（uWine） |
| Fork | **39** | 39 | 0 |
| 已归档 | 0 | 0 | 0 |
| 启用 Pages | **23** | 22 | +1 |
| 获星总数（stargazers 求和） | **3** | 3 | 0 |

> 账号创建于 2011-11-19；69 个公开仓库全部由本人拥有（列表来自 `/users/zhubao315/repos`）。

---

## 1. 当前生态架构图

```mermaid
flowchart TB
  subgraph ID["身份层"]
    PROFILE["GitHub Profile README<br/>zhubao315/zhubao315"]
    SITE["ZHUBAO 主站<br/>zhubao315.github.io<br/>Astro 7.4.13"]
    BRAND["ZHUBAO CIS 1.0<br/>Midnight Signal"]
  end
  subgraph DATA["事实与数据层"]
    FACTS["portfolio-facts.json<br/>人工权威事实"]
    GEN["generated/<br/>repositories · github-stats · pages<br/>fact-registry · manual-overrides"]
    SYNC["sync-github-data.mjs<br/>+ sync-data.yml（每日）"]
  end
  subgraph PRODUCTS["产品层（30 个非 Fork 仓库）"]
    AG["Agent / Skills<br/>uSkill · uLife OS Infra · AI-Agent Master<br/>GDMP Master · growth-master"]
    KN["Knowledge<br/>uRead · uWise · Knowledge Base Engineering<br/>e-Life Method · TESCREAL · H029"]
    LIFE["Quantified Life<br/>health · running · cycling · hiking<br/>active-watch（运营中枢）"]
    CR["Create<br/>MBTI64 · Perfect Me · Memoir<br/>2D Micro Anime · uWine"]
  end
  subgraph PRODUCTSITES["独立站点层"]
    PAGES["23 个启用 Pages 的仓库<br/>22 个已登记探测（uWine 未登记）"]
  end
  subgraph AGENTS["Agent 能力层"]
    HUB["/agents/ 六页 + Agent Registry V3<br/>能力目录 · 工作流 · 技能 · 安全"]
  end
  PROFILE --> SITE
  SITE --> BRAND
  SITE --> FACTS
  FACTS --> GEN
  SYNC --> GEN
  GEN --> SITE
  PRODUCTS --> PAGES
  PRODUCTS --> HUB
  HUB --> SITE
  PAGES --> SITE
```

**基线判断（与用户总体判断一致）**：生态已经从「个人代码仓库集合」变成「身份 + 数据 + 产品 + Agent 入口」的四层体系。主站与 Profile 的架构不需要推倒重建；当前缺的是**唯一事实源 → 自动同步 → 全端一致**的闭环。

---

## 2. 所有项目清单

### 2.1 非 Fork 仓库（30 个，✅ API 实测 + 仓库内分类快照）

| 仓库 | 分类 | 状态 | 来源类型 | 最新 Release | 最近推送 |
|---|---|---|---|---|---|
| active-watch | BUILD | ACTIVE | ORIGINAL | v2.2.1 | 2026-12-21 |
| ai-agent-master | BUILD | ACTIVE | ORIGINAL | skill-v2.2.0 | 2026-12-20 |
| gdmp-master | BUILD | ACTIVE | ORIGINAL | skill-v2.0.0 | 2026-12-07 |
| growth-master | BUILD | ACTIVE | ORIGINAL | — | 2026-12-15 |
| piglet-docker | BUILD | ACTIVE | ORIGINAL | — | 2026-12-15 |
| ulife-os-infra | BUILD | ACTIVE | ORIGINAL | — | 2026-11-25 |
| uSkill | BUILD | ACTIVE | ORIGINAL | v2.2.0 | 2026-12-15 |
| zhubao315.github.io | BUILD | ACTIVE | ORIGINAL | — | 2026-12-15 |
| zhuocheng-terminal | BUILD | ACTIVE | ORIGINAL | v3.0.0 | 2026-12-11 |
| dual-asset-strategy | THINK | ACTIVE | ORIGINAL | — | 2026-12-15 |
| e-life-method | THINK | ACTIVE | ORIGINAL | — | 2026-12-15 |
| h029-psychology | THINK | ACTIVE | ORIGINAL | — | 2026-12-15 |
| investment-discipline | THINK | ACTIVE | ORIGINAL | — | 2026-12-15 |
| knowledge-base-engineering-skill | THINK | ACTIVE | ORIGINAL | v1.2.0 | 2026-12-02 |
| reading-2026 | THINK | ACTIVE | ORIGINAL | — | 2026-12-15 |
| tescreal-guide | THINK | ACTIVE | ORIGINAL | — | 2026-12-15 |
| uPrompt | THINK | EXPERIMENT | ORIGINAL | — | 2026-12-15 |
| uRead | THINK | ACTIVE | ORIGINAL | — | 2026-12-21 |
| uRepo | THINK | EXPERIMENT | ORIGINAL | — | 2026-12-15 |
| uWise | THINK | EXPERIMENT | ORIGINAL | — | 2026-12-15 |
| zhubao315（Profile） | THINK | ACTIVE | ORIGINAL | — | 2026-12-15 |
| cycling | MEASURE | ACTIVE | ORIGINAL | v2.0.0 | 2026-12-21 |
| health | MEASURE | ACTIVE | ORIGINAL | v2.0.0 | 2026-12-20 |
| hiking | MEASURE | ACTIVE | ORIGINAL | v2.0.0 | 2026-12-15 |
| hip-drive-running | MEASURE | ACTIVE | ORIGINAL | — | 2026-12-15 |
| 2d-micro-anime-skill | CREATE | ACTIVE | ORIGINAL | — | 2026-12-15 |
| mbti64 | CREATE | ACTIVE | ORIGINAL | — | 2026-12-15 |
| memoir | CREATE | ACTIVE | ORIGINAL | v1.1.0 | 2026-11-28 |
| perfectme | CREATE | ACTIVE | ORIGINAL | — | 2026-12-15 |
| **uWine** | **CREATE（应为）** | **ACTIVE** | **ORIGINAL** | — | **2026-12-21** |

> uWine 的分类是本次审计的判断：当前同步脚本会把它归为 THINK（见 AUD-07）。「最近推送」列 2026-12-15 的行来自 12-15 快照，API 当前值可能更新（例如 uPrompt/uRepo 等 12-15 之后未再动）。

### 2.2 Fork / 上游研究（39 个，✅ API 实测）

- 2 个 `MODIFIED`（有本人提交证据）：`running`、`docker_image_pusher`。
- 37 个 `UPSTREAM`（研究样本，不包装为原创）。
- 代表样本：DeepSeek Harness、GPUStack、Cube Studio、KubeSphere、Flowise、FastChat、AgentTuning、Cherry Studio、Auto-GPT、Langflow、Pigsty、Portainer。
- 完整列表与逐仓描述见主站 `/repositories/` 与 `src/data/generated/repositories.json`。

### 2.3 元数据质量（30 个非 Fork 中）

| 问题 | 仓库（✅ API 实测） |
|---|---|
| 无 Topics | `uWine`（全账号 39 个仓库无 topics，绝大多数是 Fork） |
| 无 Homepage | `hip-drive-running`、`reading-2026`、`uPrompt`、`piglet-docker`、`2d-micro-anime-skill`、`gdmp-master`、`ai-agent-master`、`knowledge-base-engineering-skill`、`investment-discipline` |
| 无 Description | `piglet-docker` |
| 无 License | 4 个（含 Fork；非 Fork 中 uWine 为 `NOASSERTION`，见 AUD-14） |

---

## 3. 项目来源和维护状态

| 来源分类 | 数量（✅ API + 快照） | 规则 |
|---|---:|---|
| ORIGINAL（非 Fork 原创） | 30（含 uWine） | 非 Fork；原创作品 |
| MODIFIED（Fork 但本人实质修改） | 2 | 必须有本人提交证据；`running`、`docker_image_pusher` |
| UPSTREAM（Fork 研究） | 37 | 不包装为原创，不计入作品 |

**维护状态**：非 Fork 中 90 天内无推送的为 0 个（✅ API 实测）；Fork 中大量长期未动，属于研究样本，符合定位。`uPrompt`、`uRepo`、`uWise` 被标为 EXPERIMENT，其中 uWise 当前仍在更新，建议在事实源中重新评审其状态（见 AUD-20）。

**数量口径陷阱（重要）**：`original(29) + modified(2) = 31 ≠ 非 Fork(30)`。因为 `modified` 的 2 个都是 Fork。任何页面都不得用 `original + modified` 推导非 Fork 数（主站已在 `site.ts:21-24` 写明该规则，✅ 代码）。

---

## 4. 主站完整问题清单

主站本地构建通过：`npm run build` ✅、SEO 154 页/144 sitemap URL ✅、内链 7,539 条引用 ✅、`facts:check` 34 项 ✅。以下问题均在「检查通过」之外。

### AUD-01 · P0 · GitHub 数据快照过期（68 vs 69）

- **文件**：`src/data/generated/repositories.json`（68 条）、`src/data/generated/github-stats.json`（`public_repos: 68`, `non_fork_public: 29`）、`src/data/generated/pages.json`（22 条）。
- **证据**：API 实测 69/30/39、23 个 Pages；uWine 不在 `repositories.json` 和 `pages.json` 中（`grep -c '"name": "uWine"' src/data/generated/repositories.json` → 0）。
- **复现**：`curl -s https://api.github.com/users/zhubao315 | jq .public_repos` → 69；`python3 -c "import json;print(len(json.load(open('src/data/generated/repositories.json'))))"` → 68。
- **影响**：REPOS 页面、ABOUT、首页统计、Profile 全部沿用旧快照。
- **建议**：先修复同步（AUD-02），再重新生成；在同步恢复前不要手工改 generated 文件（会被下次同步覆盖）。

### AUD-02 · P0 · 每日同步工作流连续失败

- **文件**：`.github/workflows/sync-data.yml`（`GITHUB_TOKEN: ${{ github.token }}`）、`scripts/sync-github-data.mjs:254-263`（`listOwnerRepos()` 调用 `GET /user/repos`）、`scripts/sync-github-data.mjs:186-212`（`/user/starred`）。
- **证据**：Actions API 实测 `Sync GitHub data` 失败：12-15 20:34、12-16 12:39、12-17 07:29、12-18 06:52、12-19 06:37、12-20 06:46（UTC）。GitHub 官方 installation-token 端点清单只列 `POST /user/repos`，不列 `GET /user/repos`；`/user/starred` 属于用户级端点。因此 `github.token` 与脚本的 API 用法不匹配是**高度疑似根因**（❓ 无原始日志）。
- **复现**：`gh run list -R zhubao315/zhubao315.github.io -w "Sync GitHub data"`（需权限）；或看 Actions 页面。
- **建议**：改用 `GET /users/zhubao315/repos` 分页；`/user/starred` 改为公开的 `GET /users/zhubao315/starred` 或可选凭据；非核心统计失败不得阻断仓库索引（详见 Prompt 2 修复）。

### AUD-03 · P0 · Profile README 回退到旧数据

- **文件**：`zhubao315/README.md`（HEAD `eb1de8e`）。
- **证据**：README 第 30 行「18 个案例、6 个旗舰项目」；第 50 行「六个旗舰项目」；uSkill 写 `v1.1`；量化生活写 `1,039 天 / 2,037 次跑步 24,548 km / 5,776 次骑行 45,291 km`；第 96 行 `68 个公开仓库 · 29 个非 Fork · 39 个 Fork`。而主站 `projects.ts` 有 24 个案例，`portfolio-facts.json` 为 1,054 天 / 2,044 次 24,660 km / 5,808 次 45,549 km。提交 `e060b4e`（12-15 11:34）曾把 18 改为 24，随后 `eb1de8e`（12-15 14:11）的 README 编辑又把它改回 18（✅ `git show e060b4e:README.md | grep -c "18 个案例"` → 0；`git show eb1de8e:README.md | grep -c "18 个案例"` → 1）。
- **复现**：`git -C zhubao315 show HEAD:README.md | grep "18 个案例"`。
- **建议**：Profile README 的案例数、仓库数、运动数字改为「单一事实源 + 月度生成」；`profile-guard.yml` 增加事实断言（当前只检查 README 非空和链接格式，📄 代码）。

### AUD-04 · P0 · 主站 README 案例数 25 与实际 24 不符

- **文件**：`README.md:16`（`Filterable index driven by projects.ts (25 cases)`）。
- **证据**：`projects.ts` 共 24 个 `slug`；`/work/` 实测渲染「显示 24 / 24」；首页 hero 也显示 24（✅ 构建产物 + 代码）。
- **复现**：`grep -c "slug: '" src/data/projects.ts` → 24；`grep -n "25 cases" README.md`。
- **建议**：删除所有手写案例数，改为从 `projects.ts` 生成的片段，或在 CI 中断言 README 数字 = `projects.length`。

### AUD-05 · P1 · content-manifest 是第二套过期事实

- **文件**：`docs/content-manifest.md:3-5`（Snapshot 2026-11-28）、第 15 行「Public repositories 68（2026-11-27）」、第 41 行「24 work pages」。
- **证据**：当前 69 个公开仓库、24 个案例页；清单还写着 68/29/39。
- **复现**：`grep -n "68" docs/content-manifest.md`。
- **建议**：要么改名为「历史快照」并标注 as_of，要么并入 `portfolio-facts.json` 自动生成；禁止两处手写同一事实（对应 G6 单一 home 原则）。

### AUD-06 · P1 · portfolio-facts 的 public_repos 落后于 API 且没有更新机制

- **文件**：`src/data/portfolio-facts.json`（`public_repos` as_of 2026-12-11 = 68）。
- **证据**：API 69（12-21）。`facts:check` 通过是因为它只和同样过期的 `github-stats.json` 对账（✅ 运行结果 34 项通过）。
- **复现**：`npm run facts:check` 通过；对比 API 即见差异。
- **建议**：fact registry 增加「API 实时对账」模式（需要网络/凭据时运行），CI 中允许标记 SKIP 但不许标记 PASS。

### AUD-07 · P0（数据治理） · uWine 会被分到 THINK，且无分类规则

- **文件**：`scripts/sync-github-data.mjs:51-92`（`CATEGORY_BY_NAME` 无 `uWine`；`KEYWORD_RULES` 无 wine 关键词）。
- **证据**：uWine 描述含「葡萄酒知识与产业情报平台」→ 命中 THINK 的 `知识` 关键词 → category=THINK（✅ 用脚本同款规则复算）。期望 CREATE（数字产品）。
- **复现**：见上；`node -e` 复算或等同步修复后看 `repositories.json`。
- **建议**：`CATEGORY_BY_NAME.uWine = 'CREATE'`，并在 `manual-overrides.json` 增加治理覆盖与二级标签（Wine Intelligence / Knowledge Engineering / Digital Product / Industry Research）。

### AUD-08 · P1 · Pages 探测把「未知」当成「故障」

- **文件**：`scripts/sync-github-data.mjs:227-251`（`probePage` 网络错误返回 `status: 0`）、第 404-405 行（`pages_problem = status !== 200`）。
- **证据**：一次 DNS/超时就会把站点计为 problem，并在 `github-stats.json` 落盘；没有 `UNKNOWN` 状态。
- **复现**：断网运行探测，或读代码。
- **建议**：区分 `200 / 4xx / 5xx / UNKNOWN(0)`；UNKNOWN 不参与 problem 计数，保留上次已知状态并标注 checked_at。

### AUD-09 · P1 · 公开事实文件泄露私有仓库数量

- **文件**：`scripts/sync-github-data.mjs:394-414`（`buildStats` 输出 `total_repos`、`private_repos`）、`src/data/generated/github-stats.json`（`total_repos: 76`, `private_repos: 8`）。
- **证据**：该 JSON 在公开仓库中；`stripVolatile` 只在漂移比较时剔除，不阻止写盘（📄 代码 417-424）。
- **复现**：`grep private_repos src/data/generated/github-stats.json`。
- **建议**：公开产物不写私有仓库数量；需要时只写在本地/受保护产物，或设为 `null` + `source: unknown`。

### AUD-10 · P2 · 每页核验日期口径不一

- **文件**：`src/data/projects.ts`（各项目 `lastVerified` 从 2026-11-11 到 2026-12-14）、`src/data/site.ts:25`（全站 `lastVerified` 来自 github-stats = 2026-12-15）。
- **证据**：WORK 页「最后核验」显示全站日期，但每个卡片内部的核验日期不同（✅ 构建产物）。
- **建议**：区分「站点快照日期」与「项目事实核验日期」，页面文案明确两者；不要用一个日期代表全部。

### AUD-11 · P2 · 仓库元数据缺口（非 Fork）

- **文件/数据**：GitHub API。
- **证据**：9 个非 Fork 无 homepage、1 个无 description、uWine 无 topics（见 §2.3）。
- **建议**：把「description / homepage / topics / license」作为项目登记的最低标准（与 Prompt 5 的 Project Registry 对齐）。

### AUD-12 · P2 · 主站对「38 上游研究样本」与 39 Fork 的关系没有解释

- **文件**：`src/data/projects.ts:1479`（`researchProjects` 手写列表 38 条）、`src/data/generated/repositories.json`（39 Fork）。
- **证据**：WORK 页实测「38 上游研究样本」，API 为 39 Fork；差 1 的来源没有说明。
- **建议**：要么由 API 生成研究样本列表，要么在页面注明「精选 38 个，完整 39 个见 REPOS」。

---

## 5. uWine 产品与技术审计

### 5.1 已核实的资产（📚 README 自动生成块，2026-12-21；✅ 结构实测）

| 指标 | 值 |
|---|---:|
| Python 测试 | 874 |
| 站点 Node 测试 | 169 |
| 静态页面 | 569 |
| 葡萄品种 / 产区 / 酒庄 | 108 / 280 / 59 |
| Schema / 术语 / 侍酒师候选 | 13 / 51 / 247 |
| 12 Variables | 12 |

结构：`apps/site`（Astro 5.18.2 + React 19.3.1 + Tailwind 3.4 + MapLibre 6.22）、`schemas/`（JSON Schema 2020-12，含 entities/knowledge/market/intel/wine-graph）、`pipelines/`（纯标准库 Python 情报管线：collectors/normalizers/entity_resolution/verification/signals/sommelier）、`data/`（sources registry、seed、curated、examples、raw）、`docs/`（产品/架构/治理/方法论/radar/法律等 20+ 子目录）、`tests/`。

**这是一个有真实产品基础设施的仓库**，不是空壳：v0.0.1 已发布，Pages 已部署，CI/链接检查/部署在 12-21 实测成功（✅ Actions API）。

### AUD-13 · P0 · 商标未清查即公开品牌

- **文件**：`NOTICE` §5、`ROADMAP.md`「Naming and IP precheck」。
- **证据**：`uWine` 是工作名；已识别法国 `U'WINE SAS`（u.wine）近似风险；CN/EU/US 类别 9/35/41/42（涉酒交易加 33）检索未完成。
- **复现**：读文件即可。
- **建议**：在域名、Logo、商业推广前完成检索并保留检索报告；在此之前所有页面保持「working name」表述。

### AUD-14 · P0 · 许可证元数据与实际授权不一致（NOASSERTION）

- **文件**：`LICENSE`（MIT）、`NOTICE`（代码 MIT；12 Variables 方法论与原创内容 CC BY-NC 4.0；第三方数据按来源）。
- **证据**：GitHub API `license.spdx_id = NOASSERTION`（✅ 实测）。
- **风险**：外部使用者会误以为整个仓库可自由商用，或反之不敢使用。
- **建议**：明确多许可结构（例如 LICENSE 保留 MIT + 在 README/NOTICE 顶部写清适用范围），必要时拆分目录许可；不要只靠 NOTICE 里的长文。

### AUD-15 · P1 · 依赖版本落后一个大版本

- **文件**：`apps/site/package.json`（`astro: ^5.18.2`）。
- **证据**：npm 最新 Astro 7.5.2（✅ 2026-12-21 查询）；主站已在 7.4.13。
- **建议**：先做兼容性审计再升级（Astro 5→7 跨两个大版本），单独提交；不要和功能改造混在一起。同仓的 `@astrojs/*`、React、Tailwind 也要一并评估。

### AUD-16 · P1 · Radar 每日采集失败且无告警闭环

- **文件**：`.github/workflows/radar-collect.yml`。
- **证据**：12-21 06:39 UTC「Radar daily collect (candidate only)」失败（✅ Actions API）；其余 CI/Pages/Link 成功。
- **说明**：该工作流只采集 candidate，不发布事实，失败不影响站点；但连续失败会静默。
- **建议**：失败时开 issue 或写入状态页；区分「源不可达」与「代码错误」。

### AUD-17 · P1 · 站点 canonical 的本地默认值是占位域名

- **文件**：`apps/site/astro.config.mjs:10`（`process.env.SITE_URL || 'https://uwine.example'`）。
- **证据**：Pages 工作流设置了 `SITE_URL=https://zhubao315.github.io`（`.github/workflows/pages.yml:36`），生产正确；但本地/其他 CI 构建会生成 `uwine.example` 的 canonical/sitemap（📄 代码）。
- **建议**：默认值改为明确的构建失败或 `http://localhost:4321`，避免占位域名被误发布；文档写明生产必须设 `SITE_URL`。

### AUD-18 · P1 · 内容与数据的真实覆盖率仍然很低

- **文件**：`docs/audit/10-综合评分与问题优先级.md`（12-15 自评 60/100）、`FEATURE_STATUS_MATRIX.md`、`HONEST_STATUS_2026-12-17.md`。
- **证据**：自评「真实信号 0、已核验实体 0、来源核验 0/7」；HONEST_STATUS 记录了此前夸大测试数与编造 `event_at` 的问题（已清理）。
- **建议**：把「页面数量」与「可信内容数量」分开上报；每篇知识文章必须有来源、核验状态与缺口声明（PRD 已这样要求）。

### AUD-19 · P2 · 569 个静态页面的索引质量未逐页核验

- **文件**：`docs/audit/03-内容质量审计报告.md`、`08-SEO与增长审计.md`。
- **证据**：本轮未逐页抓取；仓库内审计指出 canonical/JSON-LD/薄内容问题，后续轮次部分修复（R30-R58）。
- **建议**：按 Prompt 4 Phase 7 做逐页清单：有独立价值的保留索引，薄页面 noindex，避免为数量而索引。

---

## 6. 自动化运营故障

| 工作流 | 仓库 | 最近状态（✅ Actions API） | 诊断 |
|---|---|---|---|
| Sync GitHub data | zhubao315.github.io | **连续失败** 12-15 → 12-20（6 次） | AUD-02：`github.token` + `/user/repos` 不匹配；无失败告警 |
| Deploy site to GitHub Pages | zhubao315.github.io | 最后一次成功 12-15 10:31Z（12-15 10:20 曾失败一次） | 12-15 后无 push，无法判断后续；部署含 `sync:github:check`，401 会阻断，403 会被吞掉 |
| CI / Link check / Deploy Pages | uWine | 12-21 全部成功 | 健康 |
| Radar daily collect | uWine | 12-21 失败 | AUD-16 |
| CI | active-watch | 连续成功 | 健康 |
| Profile Guard | zhubao315 | 月度成功（最近 12-15） | 只检查 README 存在与链接格式，不检查事实（AUD-03） |

**共性缺口**：没有任何仓库配置「工作流失败 → 开 issue / 通知」的闭环；失败只靠 GitHub 通知邮件。主站同步连续失败 6 天没有任何自动升级机制，是这次数据过期的直接原因。

---

## 7. 安全与许可风险

| # | 风险 | 证据 | 等级 |
|---|---|---|---|
| 1 | uWine 多许可边界不清 | `NOTICE`；API NOASSERTION（AUD-14） | P0 |
| 2 | uWine 商标未清查 | `ROADMAP.md`、`NOTICE` §5（AUD-13） | P0 |
| 3 | 公开文件写私有仓库数量 | `github-stats.json`（AUD-09） | P1 |
| 4 | 同步依赖用户级 Token 的隐患 | 修复时若改用 PAT，必须最小权限并只存 secret（AUD-02） | P1 |
| 5 | 第三方数据与图片授权 | uWine `docs/data-governance/copyright.md`、R58 图片权利台账（174 张、0 许可不匹配） | P2（已有治理） |
| 6 | 密钥泄露 | 本轮对 4 个仓库做了私钥/ghp_/github_pat_/sk- 模式扫描：**0 命中**（✅ 简易扫描，非完整 secret scanning） | 通过 |

---

## 8. SEO / GEO 问题

**主站（较好）**

- ✅ `robots.txt` 显式允许 `OAI-SearchBot`，禁止 `GPTBot`（训练）并写明理由；`sitemap-index.xml` + `sitemap-0.xml` 已生成；`test:seo` 通过（154 HTML / 144 sitemap URL / 24 个案例核验日期）。
- ✅ canonical、OG、JSON-LD 由 `audit-seo.mjs` 统一检查。
- 待办：sitemap 144 < 154 HTML，说明有些页面（如 404、归档）有意排除，建议在文档中写明规则。

**uWine**

- 生产 canonical 通过 `SITE_URL` 正确指向 `zhubao315.github.io/uWine`；本地默认占位域名是隐患（AUD-17）。
- 自身审计指出 JSON-LD 缺失/占位域名（`docs/audit/08-SEO与增长审计.md`），后续轮次部分关闭，需按 Prompt 4 Phase 7 复核。
- 569 页的索引价值未逐页核验（AUD-19）。

**Profile**

- README 是 GitHub 内的主要门面；数字过期会直接传播到搜索摘要与社交卡片（AUD-03）。

---

## 9. 性能与用户体验问题

**主站**

- ✅ 已有 2026-12-11 实验室基线（`docs/web-vitals-baseline.md`）：移动端首页 LCP ~1032ms、CLS 0；axe 基线 0 critical/serious/moderate/minor（367 incomplete 需人工复核）。这是真实测量，不是 RUM。
- 待办：基线是 12-11 的，之后新增了 87 篇文章页与 Agent Hub 六页；应在下一轮重测。
- 移动端导航/长页面/暗色模式已在 `docs/device-a11y-baseline.md` 有基线，需按新页面复核。

**uWine**

- 569 页静态构建 + MapLibre（自身审计记录约 1.1MB chunk）+ React islands → 需要 JS/CSS 预算与地图失败回退（Prompt 4 Phase 8）。
- 图片：R56 生成 WebP 变体，R58 完成权利台账与可访问性审计（仓库文档）。
- 未做本轮 Lighthouse 实测（❓）。

**Profile / AGENTS 入口**

- 主站 `/agents/` 六页与 Registry V3 已上线；信息架构清楚。建议每个 Agent 能力都标注「真实/规则/未配置」状态，避免把规则能力呈现为 LLM 能力（与 uWine 诗酒师的边界同类）。

---

## 10. P0 / P1 / P2 / P3 整改计划

### P0（本周，阻塞可信度）

1. **AUD-02** 修复 GitHub 同步：改用 `GET /users/zhubao315/repos`；`/user/starred` 改为公开 `GET /users/zhubao315/starred` 或可选凭据；非核心统计失败不阻断。
2. **AUD-01/06/05** 同步恢复后重新生成 `repositories.json` / `github-stats.json` / `pages.json` / `fact-registry.json`，并更新 `portfolio-facts.json` 与 `content-manifest`。
3. **AUD-07** 增加 uWine 分类（CREATE）与人工覆盖。
4. **AUD-03** 重写 Profile README 的案例数/版本/运动数据/仓库数，并让 `profile-guard` 校验关键事实。
5. **AUD-04** 修正主站 README 25 → 24，或改为生成。
6. **AUD-13/14** uWine 商标预检与多许可表达。

### P1（两周）

7. **AUD-08** Pages UNKNOWN 语义。
8. **AUD-09** 从公开统计中移除私有仓库数量。
9. **AUD-16** Radar 失败告警。
10. **AUD-15** Astro 5→7 兼容性审计与升级计划（单独 PR）。
11. **AUD-17** uWine 占位域名默认值。
12. **AUD-18** 把「可信内容数 vs 页面数」纳入状态面板。

### P2（一个月）

13. **AUD-10** 统一核验日期口径（站点快照 vs 项目事实）。
14. **AUD-11** 非 Fork 元数据最低标准（description/homepage/topics/license）。
15. **AUD-12** 研究样本 38 vs 39 的口径说明或自动生成。
16. **AUD-19** 569 页索引质量逐页复核。
17. 主站性能/axe 基线在新页面上重测。

### P3（2027 方向）

18. ZHUBAO Project Registry（单一登记 → 自动生成卡片/索引/README 片段/健康检查/Agent 入口）。
19. 跨项目 Agent 能力网络（能力可发现、可调用、可评价）。
20. 生态运营驾驶舱 `/ecosystem/`（只用可核验规则计算健康分，不造综合分）。

---

## 附：本轮验证命令清单（可复现）

```bash
# 账号事实
curl -s https://api.github.com/users/zhubao315 | jq '{public_repos}'
curl -s "https://api.github.com/users/zhubao315/repos?per_page=100&page=1" | jq '[.[]|select(.fork==false)]|length'

# 主站
cd zhubao315.github.io && npm ci && npm run build \
  && npm run test:seo && npm run test:links \
  && npm run facts:build && npm run facts:check
grep -c "slug: '" src/data/projects.ts            # 24
grep -n "25 cases" README.md                       # README 与实际不一致

# CI 状态
curl -s "https://api.github.com/repos/zhubao315/zhubao315.github.io/actions/runs?per_page=15" | jq '.workflow_runs[]|{created_at,name,conclusion}'

# uWine
cd /data/obsidian/hermes/.runtime/uwine && git log -1 --oneline
```

---

## 附：同日执行更新（2026-12-21 · Prompt 2/3 完成后）

| 问题 | 状态 |
|---|---|
| AUD-01 / AUD-06 | 已修复：同步重建 69 仓快照；portfolio-facts 12-21 复核 |
| AUD-02 | 本地修复并验证（见 `GITHUB_SYNC_REPAIR_REPORT.md`）；待推送后在 Actions 手动触发 |
| AUD-03 | 未修复（Profile README 回退；下一轮 Prompt 5） |
| AUD-04 | 已消解：新增 uWine 案例后 projects.ts 为 25，README 的 25 再次与事实一致，并更新 68→69 |
| AUD-05 | 已标注为历史快照（非实时事实源） |
| AUD-07 | 已修复：uWine → CREATE，并有 manual override |
| AUD-08 | 已修复：Pages 区分 UP / DOWN / UNKNOWN |
| AUD-09 | 已修复：公开统计不再写 private_repos / total_repos |
| AUD-13 / AUD-14 | 未修复（uWine 商标与多许可表达；下一轮） |
| AUD-15 | 未修复（uWine Astro 5.18.2 → 7.5.x 需单独兼容性审计） |
| AUD-16 | 部分：主站同步失败已加 issue 告警；uWine Radar 仍待处理 |
| AUD-17 / AUD-18 / AUD-19 | 未修复 |
