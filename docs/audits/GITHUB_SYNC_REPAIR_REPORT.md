# GitHub 同步修复报告 · 2026-12-21

> 对应 Prompt 2「修复 GitHub 自动同步和全量项目事实源」。
> 本报告区分**已实测**、**代码证据**与**待远端验证**三类结论。

## 1. 结论

- 根因：每日同步工作流把仓库级 `GITHUB_TOKEN`（GitHub App installation token）传给了依赖**用户级**接口的脚本（`GET /user/repos`、`GET /user/starred`）。
- 修复：仓库清单改为公开接口 `GET /users/zhubao315/repos`（无令牌也可用，带 `type=owner` + 全量分页 + 去重）；令牌变成可选；非核心统计失败不再阻断索引；uWine 增加 CREATE 分类；Pages 探测区分 UP / DOWN / UNKNOWN；降级运行保留上一次快照，不丢数据。
- 验证：离线自测 18 条断言通过；11 个 mock API 场景全部通过；主站 `build` / `facts:build` / `facts:check`（34 项）/ `test:seo` / `test:links` 全部通过。
- 未完成：推送到 GitHub 与真实 Actions 手动触发（本环境无推送凭据）。

## 2. 根因证据

| 证据 | 内容 |
|---|---|
| 工作流 | `.github/workflows/sync-data.yml`：`GITHUB_TOKEN: ${{ github.token }}` |
| 脚本 | `scripts/sync-github-data.mjs`（修复前）`listOwnerRepos()` 调用 `GET /user/repos?...affiliation=owner`；另调 `GET /user/starred` |
| Actions 实测 | `Sync GitHub data` 在 12-15、12-16、12-17、12-18、12-19、12-20 均失败（公开 API 查询） |
| 官方文档 | GitHub App installation token 的可用端点清单只列 `POST /user/repos`（创建仓库），不列 `GET /user/repos`；`/user/starred` 是用户级端点 |
| 结论等级 | **高度疑似根因**。未取得失败步骤原始日志（需要仓库权限），但从「工作流令牌类型 + 脚本调用的端点」可以确定不匹配。 |

## 3. 修改内容

### 3.1 `scripts/sync-github-data.mjs`

- **公开优先的仓库清单**：`GET /users/{owner}/repos?per_page=100&page=N&type=owner&sort=full_name`，只保留 owner 本人的仓库并按 `full_name` 去重。令牌缺失或 401/403 时自动回退到未认证请求。
- **令牌可选**：不再强制 `GITHUB_TOKEN`；无令牌时打警告并继续（60 请求/小时）。
- **不再依赖用户级 Star 接口**：
  - `repos_starred`（`/user/starred`，需用户令牌）失败时沿用上次值并记录 `repos_starred_as_of`；
  - 新增 `repos_starred_public`（`/users/{owner}/starred`，公开接口，独立口径，绝不覆盖前者）。
- **uWine 分类**：`CATEGORY_BY_NAME.uWine = 'CREATE'`，CREATE 关键词补充 wine / 葡萄酒 / sommelier / 侍酒 / vineyard / 酒庄；`manual-overrides.json` 同步登记。
- **不写私有信息**：公开统计中移除 `total_repos` / `private_repos`。
- **Pages 语义**：`UP`（200）/ `DOWN`（4xx）/ `UNKNOWN`（网络错误或 5xx）。UNKNOWN 不记为故障，保留 `last_known_status`。
- **降级不丢数据**：每次运行先读上一份快照；enrichment 失败时逐字段保留旧值；tree 不可读（典型的 installation token 404）时整组保留，避免把「无权限」误判为「空仓库」。
- **限流保护**：`SYNC_RATE_FLOOR`（默认 5）以下停止 enrichment；`SYNC_MAX_WAIT_MS`（默认 60s）以上不等待重置。
- **--check 改为核心投影比较**：仓库集合、数量、分类、状态、描述、主页、release 等发布必须正确的字段（`pushed_at` 刻意排除，避免上游一次推送就阻断无关部署）；enrichment 和页面探测属于运营数据，不再阻断部署。
- **自测模式**：`--selftest`（离线，不联网），覆盖分类、来源、状态、Pages 语义、合并策略与投影。

### 3.2 `.github/workflows/sync-data.yml`

- 新增离线自测步骤 `npm run test:sync`。
- `GITHUB_TOKEN: ${{ secrets.SYNC_TOKEN || github.token }}`：可选配置细粒度只读 PAT 以获得完整 enrichment；未配置时仍能更新索引。
- 新增失败告警：`issues: write`，失败时创建/更新**唯一**一张 `[sync-data]` issue，不再只依赖邮件通知。
- 超时 10 → 15 分钟（enrichment 加大时的余量）。

### 3.3 其他

- `package.json`：新增 `test:sync`。
- `src/data/generated/manual-overrides.json`：uWine 治理覆盖（CREATE / ACTIVE / 描述）。
- `src/data/portfolio-facts.json`：12-21 复核（69 公开 / 30 非 Fork / 39 Fork / 30 原创；逐项 `as_of`）。
- `src/data/generated/*`：由修复后的同步脚本重新生成（69 个仓库、23 个 Pages、uWine 入库）。

## 4. 验证结果（全部实测）

### 4.1 离线自测

```
npm run test:sync   # 18 assertions, all PASS
```

### 4.2 Mock GitHub API 端到端矩阵

在仓库副本上运行修复后的脚本，对接本地 mock（不消耗真实 API 配额）：

| 场景 | 断言 | 结果 |
|---|---|---|
| T1 核心同步跑两次 | 第二次 0 文件变更；69 仓库；public=69；non-fork=30；不写 private_repos | PASS |
| T2 enrichment 全部 500 | 14 个 enrichment 字段全部保留；registry 不变 | PASS |
| T2b enrichment 全部 404（受限令牌） | 不覆盖已有数据 | PASS |
| T3 列表接口 403（带令牌） | 自动回退未认证并成功 | PASS |
| T4 `--check` | 数据最新时通过 | PASS |
| T5 `--check` | 删除 uWine 后必须失败 | PASS |

合计 **11/11 PASS**。

### 4.3 主站工程检查

```
npm run build       # 155 个 HTML 页面（+1 uWine 案例页）
npm run facts:build # 18 facts, 0 conflicts
npm run facts:check # 34 checks passed
npm run test:seo    # All checks passed
npm run test:links  # 7,595 internal references across 155 HTML files
```

## 5. 验收清单

| # | 验收项 | 状态 |
|---|---|---|
| 1 | 同步脚本能在本地执行 | ✅ 实测（--selftest 与 mock 端到端） |
| 2 | 数据完整且符合 Schema | ✅ facts:check 34 项通过 |
| 3 | uWine 被正确识别 | ✅ repositories.json：CREATE / ORIGINAL / ACTIVE；Pages UP |
| 4 | 新增仓库自动进入索引 | ✅ mock T1；真实数据 69 仓库 |
| 5 | 仓库数量与 GitHub API 对账一致 | ✅ 69/30/39（API 实测） |
| 6 | Pages 数据通过实际探测更新 | ✅ 23 个站点全部探测为 UP |
| 7 | `npm run sync:github:check` 通过 | ✅ mock T4 |
| 8 | GitHub Actions 手动触发成功 | ⏳ 待推送后在远端执行（本环境无推送凭据） |
| 9 | 后续每日调度不再连续失败 | ⏳ 同上；失败告警已加入 |
| 10 | 同步过程不需要提交敏感 Token | ✅ 无令牌也可运行；可选 `SYNC_TOKEN` 只存 secret |

## 6. 待人工执行的步骤

1. 推送到 `zhubao315.github.io` 的 `main`。
2. Actions → **Sync GitHub data** → Run workflow，确认成功。
3. （可选）在仓库 Secrets 配置细粒度、只读的 `SYNC_TOKEN`，以获得完整的语言/文件树/Release/工作流数据；不配置也能每日更新索引。
4. 观察次日定时运行与 `[sync-data]` 告警 issue 是否正常。

## 7. 已知边界

- `repos_starred`（用户级 Star 数）在没有用户令牌时无法刷新，只能沿用 2026-12-15 的值并标注日期；公开口径 `repos_starred_public` 单独记录。
- 未认证 API 每小时 60 次：本审计期间配额用尽，最后一次真实同步在配额重置前无法执行；mock 矩阵已覆盖同等逻辑。
- `--check` 不再比较 enrichment 字段，这是为了区分「发布事实过期」与「运营数据波动」；每日同步仍会完整比较并提交所有漂移。
