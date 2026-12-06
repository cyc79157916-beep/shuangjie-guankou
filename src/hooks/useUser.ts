import { useState } from 'react';
import { storage } from '../utils/storage';
import { userApi } from '../utils/api';
import { isOfflinePackage } from '../utils/cloudConfig';
import { reconcileProgressOnLogin } from '../utils/syncProgress';
import type { User } from '../types/user';

export function useUser() {
  // 模块3 修复：localStorage 为同步 API，用惰性初始化在首渲染即拿到已存用户；
  // 原实现放在 useEffect 中，首渲染 user=null，导致 HomePage 的 showLogin 初始值
  // 被固化为 true——从章节页/结果页返回首页时错误地再次要求登录。
  const [user, setUser] = useState<User | null>(() => storage.getUser() as User | null);

  /**
   * 登录（模块4：强依赖后端）
   * 调 POST /api/users/login 拿到服务端用户 id 后才写入本地；
   * 后端不可用时降级为本地离线用户（2026-09-15：纯静态试玩包无后端，
   * id=0 标记本地用户；统计/排名等服务端功能在离线包中自动隐藏）。
   */
  const login = async (department: string, name: string): Promise<User> => {
    try {
      const serverUser = await userApi.login(department, name);
      storage.setUser(serverUser);
      setUser(serverUser);
      // 登录后对账：拉取服务端进度补记本地缺失章节（fire-and-forget，失败静默降级）
      void reconcileProgressOnLogin(serverUser);
      return serverUser;
    } catch (err) {
      // 2026-09-20 云环境接入时理顺容错口径：
      // 仅离线试玩包（file:// 无后端概念）降级本地用户进游戏；线上/本地开发失败须明确报错（HomePage 捕获），
      // 否则成绩静默丢失。assist-and-errors e2e「后端不可用：登录明确报错」即约束本语义。
      if (isOfflinePackage()) {
        console.warn('[useUser] 离线包无后端，降级为本地离线模式:', err);
        const localUser = { id: 0, department, name } as User;
        storage.setUser(localUser);
        setUser(localUser);
        return localUser;
      }
      throw err;
    }
  };

  /**
   * 老用户静默补登（模块4：本地已有用户但无服务端 id 时回填）。
   * 已登录用户属「游玩容错」范畴：失败仅告警，不影响本地游玩。
   */
  const ensureServerUser = async (): Promise<void> => {
    if (!user || user.id) return;
    try {
      const serverUser = await userApi.login(user.department, user.name);
      storage.setUser(serverUser);
      setUser(serverUser);
    } catch (err) {
      console.warn('[useUser] 服务端补登失败（已降级为本地模式）:', err);
    }
  };

  /**
   * 登出/换号：清全部 `shuangjie_*` 数据（周目/成就/断点/结局历史/得分/用户），
   * 防止下一个登录者继承旧数据（原实现只删 user 键导致串号）。
   */
  const logout = () => {
    storage.clearAll();
    setUser(null);
  };

  return {
    user,
    login,
    logout,
    ensureServerUser,
    isLoggedIn: !!user,
  };
}
