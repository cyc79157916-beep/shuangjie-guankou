/**
 * cloudConfig.ts —— WorkBuddy 云服务配置（2026-09-20 云环境接入）
 *
 * 本文件只存放 activate 时返回的 publicConfig（可公开的发布配置，无敏感凭据），
 * 以及云功能启用判定。SDK 客户端的惰性初始化在 cloudSync.ts 中（动态 import，
 * 仅线上模式才会真正加载 SDK chunk，离线试玩包不受影响）。
 */

export interface CloudPublicConfig {
  resourceId: string;
  endpoint: string;
  publishableKey: string;
}

/** workbuddy_cloud_service activate 返回的 publicConfig（endpoint/publishableKey 必须原样透传） */
export const CLOUD_PUBLIC_CONFIG: CloudPublicConfig = {
  resourceId: 'wbcs_h9VbO5O9gxRKI6yDHEXslS',
  endpoint: 'https://shuangjie-guankou.app.workbuddy.host',
  publishableKey: 'wbpk_M9NfxgjaR17WaMwLM5UgBP_JVy5xZHbeVwB5rAhcMIar2bfYabaV80N',
};

/**
 * 云服务仅在 WorkBuddy 线上托管域名启用（三层传输策略，与模块4「游玩容错」同原则）：
 *   - *.workbuddy.host（线上应用）→ 云 SDK（本配置）
 *   - localhost（本地开发）      → 本地 Express /api（vite proxy，开发联调用）
 *   - file://（离线试玩包）      → 无网络，降级为本地模式（user.id=0）
 */
export function isCloudEnabled(): boolean {
  if (typeof window === 'undefined' || !window.location?.hostname) return false;
  return window.location.hostname.endsWith('.workbuddy.host');
}

/**
 * 是否离线试玩包（file:// 直开单文件包）。
 * 登录容错口径（2026-09-20 云环境接入时理顺）：
 *   - 离线包登录失败 → 降级本地用户进游戏（试玩包无后端概念，原 7efc5ed 语义）；
 *   - 线上/本地开发登录失败 → 明确报错停留登录页（数据必须落库，静默降级会丢成绩）。
 */
export function isOfflinePackage(): boolean {
  if (typeof window === 'undefined' || !window.location?.protocol) return false;
  return window.location.protocol === 'file:';
}
