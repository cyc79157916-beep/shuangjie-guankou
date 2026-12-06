/**
 * API 工具函数（模块4：后端联调）
 *
 * - 后端统一响应格式：{ success: true, data } / { success: false, error: { code, message } }
 * - 本模块负责解包：成功返回 data 本体；HTTP 非 2xx / success:false / 网络异常统一抛 ApiError。
 * - 字段口径与后端一致：camelCase（userId/chapterId/endingId/playDuration），
 *   后端 api/routes/chapters.ts 只认 camelCase，snake_case 会直接 400。
 */

import type { User, UserProgress, UserStats } from '../types/user';
import { isCloudEnabled } from './cloudConfig';
import {
  cloudGetAllStats,
  cloudGetDepartmentRanking,
  cloudGetUserAchievements,
  cloudGetUserProgress,
  cloudGetUserStats,
  cloudLogin,
  cloudSyncAchievements,
  cloudUpdateProgress,
} from './cloudSync';

const API_BASE = '/api';

/** API 调用失败统一错误类型（网络异常 / 业务错误码 / HTTP 错误） */
export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface ApiSuccessBody<T> {
  success: true;
  data: T;
}

interface ApiFailureBody {
  success: false;
  error: { code: string; message: string };
}

/** 默认请求超时（ms）；可经 apiRequest 第三参按调用点调整 */
export const DEFAULT_TIMEOUT_MS = 10_000;

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<T> {
  // 超时控制：AbortController 到时中断，避免弱网/服务挂起时请求永不返回
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      // headers 须在 ...options 之后单独合并：调用方传 headers 时保留默认 Content-Type
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      signal: controller.signal,
    });
  } catch {
    // fetch 仅在网络层失败时 reject（断网 / 服务不可达 / CORS）；abort 即超时
    if (controller.signal.aborted) {
      throw new ApiError('TIMEOUT', '请求超时，请检查网络后重试');
    }
    throw new ApiError('NETWORK_ERROR', '无法连接服务，请检查网络后重试');
  } finally {
    clearTimeout(timer);
  }

  let body: ApiSuccessBody<T> | ApiFailureBody | null = null;
  try {
    body = (await response.json()) as ApiSuccessBody<T> | ApiFailureBody;
  } catch {
    // 非 JSON 响应（如代理 404 返回 HTML），按 HTTP 错误处理
  }

  if (!response.ok) {
    if (body && body.success === false) {
      throw new ApiError(body.error.code, body.error.message, response.status);
    }
    throw new ApiError('HTTP_ERROR', `请求失败（HTTP ${response.status}）`, response.status);
  }

  if (!body || body.success !== true) {
    throw new ApiError('BAD_RESPONSE', '服务响应格式异常', response.status);
  }

  return body.data;
}

// ---------- 类型（与后端 api/models/types.ts 对齐） ----------

/** 章节进度状态 */
export type ProgressStatus = 'locked' | 'unlocked' | 'in_progress' | 'completed';

/** 部门排名项 */
export interface DepartmentRankItem {
  department: string;
  user_count: number;
  total_score: number;
  avg_score: number;
  completed_chapters: number;
  rank: number;
}

/** 全局统计总览 */
export interface GlobalStats {
  total_users: number;
  total_departments: number;
  total_plays: number;
  avg_score: number;
  completed_count: number;
  completion_rate: number;
  chapters: {
    chapter_id: number;
    title: string;
    plays: number;
    completed: number;
    avg_score: number;
  }[];
}

/** 服务端章节进度项（GET /chapters/progress/:userId，snake_case 与后端一致） */
export interface ChapterProgressItem {
  chapter_id: number;
  title: string;
  sort_order: number;
  status: ProgressStatus;
  score: number;
  ending_id: string | null;
  completed_at: string | null;
}

/** 进度上报请求体（camelCase，与后端参数校验一致） */
export interface UpdateProgressPayload {
  userId: number;
  chapterId: number;
  status: ProgressStatus;
  score?: number;
  endingId?: string;
  /** 选择记录：Record<choicePointId, optionId>，后端 JSON 序列化存储、不校验结构 */
  choices?: Record<string, string>;
  /** 游玩时长（秒），非负整数 */
  playDuration?: number;
  /** 终局结算时的廉洁值（仅第 5 章上报；云流水 finish_run 用，本地 Express 后端忽略） */
  integrity?: number;
  /** 终局结算时的当前周目（仅第 5 章上报；云流水 finish_run 用，本地 Express 后端忽略） */
  playthrough?: number;
}

/** 成就同步条目（模块5，与后端 AchievementSyncItem 对齐） */
export interface AchievementSyncItem {
  achievementId: string;
  assistMode?: boolean;
  /** ISO 8601 时间戳；不传则由服务端写当前时间 */
  unlockedAt?: string;
}

/** 用户成就视图（模块5，与后端 UserAchievementsData 对齐） */
export interface UserAchievementsData {
  achievements: Array<{
    achievement_id: string;
    assist_mode: number;
    unlocked_at: string | null;
  }>;
  unlockedCount: number;
  total: number;
  /** 本部门人均成就完成度排名（无排名数据时为 null） */
  departmentRank: number | null;
}

// ---------- 用户相关 API ----------

export const userApi = {
  /** 登录（按「部门+姓名」查找，不存在则自动注册；线上走云建档，本地走 Express） */
  async login(department: string, name: string): Promise<User> {
    if (isCloudEnabled()) return cloudLogin(department, name);
    return apiRequest<User>('/users/login', {
      method: 'POST',
      body: JSON.stringify({ department, name }),
    });
  },

  /** 获取用户信息 */
  async getUser(userId: number): Promise<User> {
    return apiRequest<User>(`/users/${userId}`);
  },
};

// ---------- 章节相关 API ----------

export const chapterApi = {
  /** 获取所有章节 */
  async getChapters() {
    return apiRequest('/chapters');
  },

  /** 获取用户章节进度（线上云库为流水口径，不做本地回填，返回空列表） */
  async getUserProgress(userId: number): Promise<ChapterProgressItem[]> {
    if (isCloudEnabled()) return cloudGetUserProgress(userId);
    return apiRequest<ChapterProgressItem[]>(`/chapters/progress/${userId}`);
  },

  /** 更新章节进度（幂等；线上为流水口径：每章挂本局 run，终局 finish_run） */
  async updateProgress(data: UpdateProgressPayload): Promise<UserProgress> {
    if (isCloudEnabled()) {
      await cloudUpdateProgress(data);
      // 云流水写入无返回体，补一个占位结构（调用方不消费返回值）
      return {
        id: 0,
        user_id: data.userId,
        chapter_id: data.chapterId,
        status: data.status,
        score: data.score ?? 0,
        created_at: new Date().toISOString(),
      } as UserProgress;
    }
    return apiRequest<UserProgress>('/chapters/progress', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};

// ---------- 统计相关 API ----------

export const statsApi = {
  /** 获取用户统计 */
  async getUserStats(userId: number): Promise<UserStats> {
    if (isCloudEnabled()) return cloudGetUserStats(userId);
    return apiRequest<UserStats>(`/stats/user/${userId}`);
  },

  /** 获取部门排名 */
  async getDepartmentRanking(): Promise<DepartmentRankItem[]> {
    if (isCloudEnabled()) return cloudGetDepartmentRanking();
    return apiRequest<DepartmentRankItem[]>('/stats/department');
  },

  /** 获取全局统计总览 */
  async getAllStats(): Promise<GlobalStats> {
    if (isCloudEnabled()) return cloudGetAllStats();
    return apiRequest<GlobalStats>('/stats/all');
  },
};

// ---------- 成就相关 API（模块5） ----------

export const achievementApi = {
  /** 批量同步已解锁成就（幂等：重复同步不产生重复记录） */
  async syncAchievements(
    userId: number,
    achievements: AchievementSyncItem[],
  ): Promise<UserAchievementsData> {
    if (isCloudEnabled()) return cloudSyncAchievements(userId, achievements);
    return apiRequest<UserAchievementsData>('/achievements/sync', {
      method: 'POST',
      body: JSON.stringify({ userId, achievements }),
    });
  },

  /** 获取用户成就（含完成度与部门排名；「全员教育」由服务端代发） */
  async getUserAchievements(userId: number): Promise<UserAchievementsData> {
    if (isCloudEnabled()) return cloudGetUserAchievements(userId);
    return apiRequest<UserAchievementsData>(`/achievements/user/${userId}`);
  },
};
