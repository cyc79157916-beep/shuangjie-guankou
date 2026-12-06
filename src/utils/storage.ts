/**
 * 本地存储工具
 *
 * 容错策略（UX 错误处理）：
 *   - localStorage 在隐私模式 / 存储已满 / 浏览器禁用 Cookie 时可能抛异常，
 *     所有读写均 try/catch 兜底，保证游戏主流程不崩溃（降级为纯内存态）。
 *   - JSON.parse 失败（数据损坏 / 版本变更）时返回默认值，避免首屏白屏。
 */

import { isRecord, isChapter, isEnding } from './storedData';

const STORAGE_KEYS = {
  USER: 'shuangjie_user',
  PROGRESS: 'shuangjie_progress',
  SCORES: 'shuangjie_scores',
  PLAYTHROUGH: 'shuangjie_playthrough',
} as const;

/** 安全读取并解析 JSON；失败返回 fallback */
function readJSON<T>(key: string, fallback: T): T {
  try {
    const data = localStorage.getItem(key);
    return data ? (JSON.parse(data) as T) : fallback;
  } catch (err) {
    console.warn(`[storage] 读取 ${key} 失败，使用默认值:`, err);
    return fallback;
  }
}

/** 安全写入；失败仅告警（降级为本会话内存态，不阻断流程） */
function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`[storage] 写入 ${key} 失败（可能为隐私模式或存储已满）:`, err);
  }
}

export const storage = {
  // 用户信息
  getUser() {
    const user = readJSON<unknown>(STORAGE_KEYS.USER, null);
    if (!isRecord(user) || typeof user.department !== 'string' || !user.department.trim() ||
      typeof user.name !== 'string' || !user.name.trim()) return null;
    return { department: user.department, name: user.name,
      ...(Number.isInteger(user.id) && user.id > 0 ? { id: user.id } : {}),
      ...(typeof user.created_at === 'string' ? { created_at: user.created_at } : {}) };
  },

  setUser(user: { department: string; name: string; id?: number; created_at?: string }) {
    writeJSON(STORAGE_KEYS.USER, user);
  },

  clearUser() {
    try {
      localStorage.removeItem(STORAGE_KEYS.USER);
    } catch {
      /* 忽略：隐私模式下 removeItem 亦可能抛异常 */
    }
  },

  // 进度信息
  getProgress() {
    const progress = readJSON<unknown>(STORAGE_KEYS.PROGRESS, {});
    return isRecord(progress) ? progress : {};
  },

  setProgress(progress: Record<string, any>) {
    writeJSON(STORAGE_KEYS.PROGRESS, progress);
  },

  // 得分记录
  getScores() {
    const scores = readJSON<unknown>(STORAGE_KEYS.SCORES, []);
    if (!Array.isArray(scores)) return [];
    const valid = scores.filter(s => isRecord(s) && isChapter(s.chapterId) &&
      Number.isFinite(s.score) && s.score >= 0 && s.score <= 20 &&
      (s.endingId === undefined || isEnding(s.endingId)) &&
      (s.completedAt === undefined || typeof s.completedAt === 'string'));
    return [...new Map(valid.map(s => [s.chapterId, s])).values()];
  },

  /**
   * 追加得分记录（按 chapterId 去重：重玩章节时覆盖旧记录而非追加，
   * 避免分数重复累计、总分虚高）。
   *
   * 已知限制：read-modify-write 无原子性，多标签页同时写入存在竞态
   * （localStorage 无事务机制）；本应用按单标签页游玩设计，不引入复杂方案。
   */
  addScore(score: any) {
    const scores = this.getScores().filter((s: any) => s?.chapterId !== score?.chapterId);
    scores.push(score);
    writeJSON(STORAGE_KEYS.SCORES, scores);
  },

  // 周目状态（模块2 v3.2：二周目暗线/三周目内心戏解锁；正式存档系统属后续模块）
  getPlaythrough<T>(fallback: T): T {
    return readJSON<T>(STORAGE_KEYS.PLAYTHROUGH, fallback);
  },

  setPlaythrough(state: unknown) {
    writeJSON(STORAGE_KEYS.PLAYTHROUGH, state);
  },

  /**
   * 清除所有数据（登出/换号）。
   * 按 `shuangjie_` 前缀清理全部键——除 STORAGE_KEYS 外还覆盖周目状态
   * （playthroughStore）、进行态/小结/终局结果（runStateStore）、结局历史、
   * 成就画像（achievementStore）等散列键，防止下一个登录者继承旧数据。
   */
  clearAll() {
    try {
      const keys: string[] = [];
      // 先收集再删除：removeItem 会改变 localStorage.length/索引，边遍历边删会漏键
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('shuangjie_')) keys.push(key);
      }
      keys.forEach((key) => localStorage.removeItem(key));
    } catch {
      /* 忽略 */
    }
  },
};
