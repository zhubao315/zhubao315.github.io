# ZHUBAO Ecosystem Operations

> 目的：让「新增一个项目」只需要登记一次，其余索引、案例、统计、状态与导航按规则更新；
> 同时保留人工审核，不允许自动发布未经核验的事实。
>
> 适用仓库：`zhubao315`（Profile）、`zhubao315.github.io`（主站）、`uWine`、
> `active-watch` 以及所有通过 Pages 发布的独立站点。

## 1. 事实的唯一来源（Single Source of Truth）

| 事实 | 唯一来源 | 消费方 |
|---|---|---|
| 仓库清单 / Fork / Pages 开关 / pushed_at / Release | GitHub API → `src/data/generated/repositories.json` | REPOS、ABOUT、HOME、fact registry |
| 仓库计数 / 分类计数 / 在线站点 | `src/data/generated/github-stats.json` | `site.ts`、ABOUT、HOME |
| Pages 探测状态 | `src/data/generated/pages.json` | REPOS |
| 人工权威数字（健康、运动、版本、Star 口径） | `src/data/portfolio-facts.json` | `build-fact-registry.mjs` → 页面 |
| 分类 / 状态 / 描述的人工覆盖 | `src/data/generated/manual-overrides.json`（只读，脚本永不写入） | 同步脚本 |
| 项目案例（WORK） | `src/data/projects.ts` | `/work/`、首页精选 |
| Agent 能力与版本 | `src/data/agents/registry.json` | `/agents/` |
| Profile 数字 | `zhubao315` 仓库 README + `profile-guard` 月度同步 | GitHub Profile |

**规则**

1. 同一个事实只允许有一个正本。README、content-manifest 等文档不得手写可自动生成的事实。
2. 生成文件（`src/data/generated/*`）不得手工编辑；需要修正时改脚本、覆盖文件或事实源，再重新生成。
3. 每个数字必须带 `as_of` 或核验日期。历史快照必须显式标注「历史」，不能冒充实时值。
4. 不同口径不得混用：获星（stars_earned）≠ 已 Star 仓库数（repos_starred）；
   非 Fork ≠ 原创 + 二次开发。

## 2. 项目注册规范

新增公开仓库时，至少完成以下登记（前 4 项为必须）：

| 字段 | 位置 | 说明 |
|---|---|---|
| `category` | 自动分类或 `manual-overrides.json` | BUILD / THINK / MEASURE / CREATE，不允许长期 UNCATEGORIZED |
| `source_type` | 自动（Fork 元数据）+ 人工覆盖 | ORIGINAL / MODIFIED / UPSTREAM；MODIFIED 必须有本人提交证据 |
| `status` | `manual-overrides.json` 或自动 | ACTIVE / EXPERIMENT / DORMANT / ARCHIVED |
| `description` | GitHub 仓库描述 | 一句话说明「是什么」，不写营销形容词 |
| `homepage` | GitHub 仓库设置 | 独立站点或主站案例页 |
| `topics` | GitHub 仓库设置 | 建议含产品名、领域、技术栈 |
| `license` | 仓库 `LICENSE` | 必须是可识别的单一主许可；多许可写在 NOTICE |
| `WORK case` | `projects.ts` | 有独立价值的项目才建案例；实验与上游研究不建 |
| `Agent entry` | `registry.json`（可选） | 仅当项目真的提供可调用能力时登记 |

**建议的项目注册契约（提案，尚未实现为程序）**

```json
{
  "id": "uwine",
  "name": "uWine",
  "source_type": "original",
  "category": "CREATE",
  "status": "active",
  "repository": "https://github.com/zhubao315/uWine",
  "website": "https://zhubao315.github.io/uWine/",
  "version": "0.0.1",
  "agent_ready": true,
  "last_verified": "2026-12-21"
}
```

## 3. 项目生命周期

```
登记 → 分类 → 案例（可选）→ 发布 → 巡检 → 更新 / 冻结 → 归档
```

- **登记**：新仓库第一次公开后 7 天内完成 §2 的必须项。
- **分类**：同步脚本自动分类；人工覆盖只用于纠正，不用于隐藏 UNCATEGORIZED。
- **发布**：独立站点必须启用 Pages 并登记 homepage；主站案例必须有真实 Demo 或明确「无 Demo」。
- **巡检**：Pages 状态 UP / DOWN / UNKNOWN；UNKNOWN 不等于 DOWN（网络失败不得记为故障）。
- **冻结**：`EXPERIMENT` 或长期无更新；保留案例但标注「历史归档」，不删除。
- **归档**：GitHub archived 或明确停止维护；页面保留，状态改为 ARCHIVED。

## 4. 数据同步规范

每日工作流：`.github/workflows/sync-data.yml` → `npm run sync:github`。

- 仓库清单：`GET /users/zhubao315/repos`（公开接口；令牌可选）。
- 令牌只从 secret 读取，绝不写入文件或日志。
- enrichment 失败时保留上一份快照；tree 不可读时整组保留，不把「无权限」当成「空仓库」。
- 限额：剩余请求低于 `SYNC_RATE_FLOOR`（默认 5）停止 enrichment；等待超过 `SYNC_MAX_WAIT_MS`（默认 60s）不等待。
- 用户级统计（`repos_starred`）需要用户令牌，没有时沿用上次值并标注 `repos_starred_as_of`。
- 漂移检查：`npm run sync:github:check` 只比较核心事实（仓库集合、计数、分类、状态、描述、主页、Release）；运营数据不阻断部署。

**禁止**

- 用 `github.token` 访问用户级端点（`/user/repos`、`/user/starred`）。
- 把私有仓库数量写进公开文件。
- 在令牌不可用时把统计写成 0 或「最新」。

## 5. 发布流程

1. 本地：`npm run build && npm run test:links && npm run test:seo && npm run facts:build && npm run facts:check && npm run agents:check`。
2. 同步数据（如有仓库变化）：`npm run sync:github`，检查 diff 后再提交。
3. PR / push 到 `main` → Deploy 工作流自动构建、链接检查、事实检查、SEO、Playwright、发布 Pages。
4. 发布后抽查：首页、`/work/`、`/repositories/`、新增案例页、404。
5. Profile 仅在主站发布后更新数字（避免先于站点）。

## 6. 站点巡检

| 检查 | 频率 | 工具 |
|---|---|---|
| Pages 可用性 | 每日（同步时） | `sync-github-data.mjs` 探测 |
| 内链 | 每次发布 | `scripts/check-links.mjs` |
| 外链（诊断） | 每周 | `.github/workflows/external-links.yml` |
| SEO 结构 | 每次发布 | `scripts/audit-seo.mjs` |
| 无障碍 | 每季度 / 大改版 | `scripts/audit-a11y-axe.mjs` |
| 设备与溢出 | 每季度 | `scripts/audit-devices.mjs` |
| 性能基线 | 每季度 | `scripts/measure-baseline.mjs` |
| Profile 事实 | 每月 + push | `profile-guard.yml` |
| 项目元数据 | 每月 | 本文件 §2 清单人工核对 |

## 7. Agent 接入规范

- 只有真正提供可调用能力的项目才进入 `registry.json`。
- 每个 Agent 必须写清：能力边界、输入输出、版本来源（`versionSource`）、验证证据、最后核验日期。
- 状态必须区分：`RULE_BASED` / `LLM_ENABLED` / `NOT_CONFIGURED`；不得把规则引擎称为 LLM。
- 版本必须跟随真实 Release 或源文件，不得手写副本。
- `npm run agents:check` 必须通过（当前 71 项守卫）。

## 8. 质量门禁

主站（`npm run test:all` 的组成部分）：

- `astro check` + 构建 0 错误；
- 内链 0 断链；
- SEO 结构（canonical / OG / JSON-LD / sitemap）；
- `facts:build` 0 冲突、`facts:check` 全部通过；
- `agents:check`；
- Playwright E2E。

uWine：Python unittest（895）、站点 Node 测试（169）、`astro check`、构建 569 页、内部链接、数据治理与图片权利审计。

## 9. 异常处理

| 异常 | 处理 |
|---|---|
| 同步连续失败 | 工作流自动开/更新 `[sync-data]` issue；先看是否限流，再看令牌权限 |
| Pages DOWN | 探测真实 URL 与 HTTP 状态；区分部署失败与站点删除 |
| Pages UNKNOWN | 网络问题，保留上次已知状态；不得直接标红 |
| 数字冲突 | 以唯一事实源为准，修正另一处；禁止两边各改一半 |
| Release 丢失 | 检查 GitHub Release；不要用「—」覆盖已核验版本 |
| 令牌泄露 | 立即撤销、轮换 secret、检查日志与提交历史 |

## 10. 版本与变更记录

- 本文件是流程正本；修改需在提交信息中说明原因。
- 当前版本：2026-12-21 · v1.0（同步修复 + uWine 纳入 + Profile 事实守卫）。
- 相关记录：`docs/audits/ZHUBAO_ECOSYSTEM_AUDIT_2026-12-21.md`、`docs/audits/GITHUB_SYNC_REPAIR_REPORT.md`、`docs/content-manifest.md`（历史快照）。
