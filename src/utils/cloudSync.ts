/**
 * cloudSync.ts —— WorkBuddy 云传输层（2026-09-20 云环境接入）
 *
 * 与 api.ts 四组客户端（userApi/chapterApi/statsApi/achievementApi）同语义，
 * 由 api.ts 在 isCloudEnabled()（*.workbuddy.host 线上域名）时切换到本层。
 *
 * 设计口径（与主任 2026-09-20 拍板一致）：
 *   - 身份：部门+姓名建档（players 表 UNIQUE(department,name)），客户端令牌仅存档不做安全边界
 *     （云 Auth 一期仅邮箱验证，内部警示教育要求零门槛进入，故不走邮箱验证）；
 *   - 流水：每次游玩一个 run_token（幂等键），逐章 record_chapter，终局 finish_run，
 *     「每次游玩都留痕」，发奖统计以 runs 表为准；
 *   - 容错：与模块4同原则——调用失败抛错，调用方（syncProgress/achievementStore）静默降级，
 *     localStorage 仍为真相源。
 *
 * 数据面：不直连表（RLS 全部服务端专用），全部经 SECURITY DEFINER 函数（见云库 migrate 脚本）。
 */

import { ACHIEVEMENTS } from '../core/achievements';
import type { User, UserStats } from '../types/user';
import { CLOUD_PUBLIC_CONFIG } from './cloudConfig';
import type {
  AchievementSyncItem,
  ChapterProgressItem,
  DepartmentRankItem,
  GlobalStats,
  UpdateProgressPayload,
  UserAchievementsData,
} from './api';

// ============================================================================
// SDK 客户端（惰性初始化，动态 import——仅线上模式才加载 SDK chunk）
// ============================================================================

interface RpcErrorLike {
  message: string;
}

interface RpcResult<T> {
  data: T | null;
  error: RpcErrorLike | null;
}

/** cloud.database.rpc 的最小可用形状（SDK 无 Schema 泛型时签名被约束为 never，这里按运行时形状收窄） */
interface DatabaseLike {
  rpc: (fn: string, args?: Record<string, unknown>) => Promise<RpcResult<unknown>>;
}

let clientPromise: Promise<DatabaseLike> | null = null;

function getDatabase(): Promise<DatabaseLike> {
  if (!clientPromise) {
    clientPromise = import('@tencent-ai/workbuddy-cloud-sdk').then((m) => {
      const cloud = m.createWorkBuddyCloud({
        endpoint: CLOUD_PUBLIC_CONFIG.endpoint,
        publishableKey: CLOUD_PUBLIC_CONFIG.publishableKey,
      });
      return cloud.database as unknown as DatabaseLike;
    });
  }
  return clientPromise;
}

/** 调云函数：统一解包，失败抛错（调用方按游玩容错原则静默降级） */
async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const db = await getDatabase();
  const { data, error } = await db.rpc(fn, args);
  if (error) throw new Error(`[cloud] ${fn} 失败：${error.message}`);
  return data as T;
}

// ============================================================================
// 客户端令牌与当局 run_token（localStorage，容错读写）
// ============================================================================

const TOKEN_KEY = 'shuangjie_cloud_token';
const RUN_KEY = 'shuangjie_cloud_run';

/** 生成 UUID（crypto.randomUUID 不可用时回退随机串；云功能仅跑在 https 线上域名，一般可用） */
function genId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    /* 继续走回退 */
  }
  return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function getClientToken(): string {
  try {
    const existing = localStorage.getItem(TOKEN_KEY);
    if (existing) return existing;
    const token = genId();
    localStorage.setItem(TOKEN_KEY, token);
    return token;
  } catch {
    return genId();
  }
}

interface StoredRun {
  playerId: number;
  token: string;
}

function loadStoredRun(): StoredRun | null {
  try {
    const raw = localStorage.getItem(RUN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredRun;
    return typeof parsed?.playerId === 'number' && typeof parsed?.token === 'string'
      ? parsed
      : null;
  } catch {
    return null;
  }
}

function saveStoredRun(run: StoredRun): void {
  try {
    localStorage.setItem(RUN_KEY, JSON.stringify(run));
  } catch {
    /* 存储不可用时当局不上传，不影响游玩 */
  }
}

function clearStoredRun(): void {
  try {
    localStorage.removeItem(RUN_KEY);
  } catch {
    /* 同上 */
  }
}

/** 取（或建）本局 run_token：同一玩家跨章复用，终局结算后清除、下次开局另起一条流水 */
async function ensureRun(playerId: number): Promise<StoredRun> {
  const stored = loadStoredRun();
  if (stored && stored.playerId === playerId) return stored;
  const run: StoredRun = { playerId, token: genId() };
  await rpc('start_run', { p_player_id: playerId, p_run_token: run.token });
  saveStoredRun(run);
  return run;
}

// ============================================================================
// userApi 云实现
// ============================================================================

/** 登录（部门+姓名查找，不存在则建档；last_seen_at/client_token 顺带刷新） */
export async function cloudLogin(department: string, name: string): Promise<User> {
  const id = await rpc<number>('find_or_create_player', {
    p_department: department,
    p_name: name,
    p_token: getClientToken(),
  });
  if (!id) throw new Error('[cloud] 建档失败：未返回玩家 id');
  return { id, department, name, created_at: new Date().toISOString() };
}

// ============================================================================
// chapterApi 云实现
// ============================================================================

/**
 * 章节进度上报（流水口径）：
 *   - 每章完成 → record_chapter（挂在本局 run 下，重试幂等）；
 *   - 终局（带 endingId）→ finish_run 结算本局 + 清除 run_token + 触发「全员教育」代发判定。
 */
export async function cloudUpdateProgress(payload: UpdateProgressPayload): Promise<void> {
  const run = await ensureRun(payload.userId);
  await rpc('record_chapter', {
    p_run_token: run.token,
    p_chapter_id: `ch${payload.chapterId}`,
    p_score: payload.score ?? 0,
    p_ending_id: payload.endingId ?? null,
    p_choices: payload.choices ?? {},
    p_duration: payload.playDuration ?? null,
  });
  if (payload.endingId) {
    await rpc('finish_run', {
      p_run_token: run.token,
      p_ending_id: payload.endingId,
      p_score: payload.score ?? 0,
      p_integrity: payload.integrity ?? null,
      p_playthrough: payload.playthrough ?? null,
      p_duration: payload.playDuration ?? null,
    });
    clearStoredRun();
    // 「全员教育」服务端代发：同部门 ≥10 人完成全部章节则补发（失败静默，下次进成就页会再合并）
    rpc<boolean>('award_full_dept', { p_player_id: payload.userId }).catch(() => undefined);
  }
}

/**
 * 登录后章节对账：云库为流水口径（每人多局），与本地「每章最新」结构差异大，
 * 不做回填合并——本地统计照常展示，服务端数据由云库 runs/run_chapters 承载（供发奖导出）。
 */
export async function cloudGetUserProgress(_userId: number): Promise<ChapterProgressItem[]> {
  return [];
}

// ============================================================================
// statsApi 云实现
// ============================================================================

interface CloudPlayerStats {
  department: string | null;
  name: string | null;
  totalRuns: number | null;
  completedRuns: number | null;
  bestScore: number | null;
  serverTotalScore: number | null;
}

export async function cloudGetUserStats(userId: number): Promise<UserStats> {
  const stats = await rpc<CloudPlayerStats | null>('get_player_stats', { p_player_id: userId });
  if (!stats) throw new Error('[cloud] 玩家不存在');
  return {
    department: stats.department ?? '',
    name: stats.name ?? '',
    total_plays: stats.totalRuns ?? 0,
    total_score: stats.serverTotalScore ?? 0,
    avg_score: stats.bestScore ?? 0,
    completed_chapters: stats.completedRuns ?? 0,
  };
}

interface CloudDeptRow {
  department: string;
  players: number;
  totalruns: number;
  completedruns: number;
  totalscore: number;
  avgscore: number | null;
  fullcompletionplayers: number;
}

export async function cloudGetDepartmentRanking(): Promise<DepartmentRankItem[]> {
  const rows = await rpc<CloudDeptRow[]>('get_dept_ranking');
  return (rows ?? []).map((r, i) => ({
    department: r.department,
    user_count: Number(r.players),
    total_score: Number(r.totalscore),
    avg_score: Number(r.avgscore ?? 0),
    completed_chapters: Number(r.completedruns),
    rank: i + 1,
  }));
}

export async function cloudGetAllStats(): Promise<GlobalStats> {
  const rows = await rpc<CloudDeptRow[]>('get_dept_ranking');
  const list = rows ?? [];
  const totalUsers = list.reduce((s, r) => s + Number(r.players), 0);
  const totalPlays = list.reduce((s, r) => s + Number(r.totalruns), 0);
  const completed = list.reduce((s, r) => s + Number(r.completedruns), 0);
  const scored = list.filter((r) => r.avgscore != null);
  const avgScore = scored.length
    ? Math.round(scored.reduce((s, r) => s + Number(r.avgscore), 0) / scored.length)
    : 0;
  return {
    total_users: totalUsers,
    total_departments: list.length,
    total_plays: totalPlays,
    avg_score: avgScore,
    completed_count: completed,
    completion_rate: totalPlays > 0 ? Math.round((completed / totalPlays) * 100) : 0,
    chapters: [],
  };
}

// ============================================================================
// achievementApi 云实现
// ============================================================================

/** 批量同步已解锁成就（幂等：player_id+achievement_id 主键冲突忽略） */
export async function cloudSyncAchievements(
  userId: number,
  achievements: AchievementSyncItem[],
): Promise<UserAchievementsData> {
  await rpc('sync_achievements', {
    p_player_id: userId,
    p_achievements: achievements.map((a) => a.achievementId),
  });
  return { achievements: [], unlockedCount: achievements.length, total: ACHIEVEMENTS.length, departmentRank: null };
}

interface CloudAchievementRow {
  achievement_id: string;
  unlocked_at: string | null;
}

interface CloudAchievementDeptRow {
  department: string;
  players: number;
  avgachievements: number | null;
  fulldeptcount: number;
}

/** 取玩家服务端成就 + 部门人均完成度排名（「全员教育」代发记录由此合并进展示） */
export async function cloudGetUserAchievements(userId: number): Promise<UserAchievementsData> {
  const [rows, stats, deptRows] = await Promise.all([
    rpc<CloudAchievementRow[]>('get_player_achievements', { p_player_id: userId }),
    rpc<CloudPlayerStats | null>('get_player_stats', { p_player_id: userId }),
    rpc<CloudAchievementDeptRow[]>('get_achievement_dept_ranking'),
  ]);
  const achievements = (rows ?? []).map((r) => ({
    achievement_id: r.achievement_id,
    assist_mode: 0,
    unlocked_at: r.unlocked_at,
  }));
  let departmentRank: number | null = null;
  const dept = stats?.department;
  if (dept) {
    const idx = (deptRows ?? []).findIndex((r) => r.department === dept);
    if (idx >= 0) departmentRank = idx + 1;
  }
  return {
    achievements,
    unlockedCount: achievements.length,
    total: ACHIEVEMENTS.length,
    departmentRank,
  };
}
