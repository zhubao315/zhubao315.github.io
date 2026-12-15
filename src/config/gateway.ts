/**
 * ZHUBAO Agent Gateway 配置（构建期注入，绝不含密钥）。
 *
 * - GATEWAY_URL 为空：/agents/ 显示「未配置 Gateway（本地 Runtime 模式）」。
 * - 部署 Gateway 后（uSkill docs/gateway/DEPLOYMENT_PLAN.md 批准后）：
 *   填入公开可达的 /healthz 基址（仅 URL，无任何凭据），页面会自动探测并
 *   显示真实连接状态；探测失败会如实显示失败，不伪造运行记录。
 */
export const GATEWAY_URL = '';
