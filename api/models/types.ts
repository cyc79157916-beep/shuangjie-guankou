/**
 * 《双节·关口》后端 API - 数据模型类型定义
 * 表结构来源: database/init.sql
 */

/** 用户表 users */
export interface User {
  id: number;
  department: string;
  name: string;
  created_at: string;
}

/** 章节表 chapters */
export interface Chapter {
  id: number;
  title: string;
  description: string | null;
  sort_order: number | null;
  is_active: number;
}

/** 章节进度状态 */
export type ProgressStatus = 'locked' | 'unlocked' | 'in_progress' | 'completed';

/** 用户章节进度表 user_progress */
export interface UserProgress {
  id: number;
  user_id: number;
  chapter_id: number;
  status: ProgressStatus;
  score: number;
  ending_id: string | null;
  /** JSON 字符串，记录用户选择 */
  choices: string | null;
  /** 游玩时长（秒） */
  play_duration: number | null;
  completed_at: string | null;
  created_at: string;
}

/** 用户进度 + 章节信息（含未开始章节） */
export interface ChapterProgressItem {
  chapter_id: number;
  title: string;
  sort_order: number | null;
  status: ProgressStatus;
  score: number;
  ending_id: string | null;
  completed_at: string | null;
}

/** 统计视图 user_stats */
export interface UserStats {
  department: string;
  name: string;
  total_plays: number;
  total_score: number;
  avg_score: number;
  completed_chapters: number;
}

/** 部门排名项 */
export interface DepartmentRankItem {
  department: string;
  user_count: number;
  total_score: number;
  avg_score: number;
  completed_chapters: number;
  rank: number;
}

/** 成就表 achievements（模块5） */
export interface AchievementRecord {
  id: number;
  user_id: number;
  achievement_id: string;
  assist_mode: number;
  unlocked_at: string | null;
  created_at: string;
}

/** 成就同步条目（POST /api/achievements/sync 请求体元素，camelCase） */
export interface AchievementSyncItem {
  achievementId: string;
  assistMode?: boolean;
  unlockedAt?: string;
}

/** 用户成就视图（GET /user/:userId 与 POST /sync 的响应 data） */
export interface UserAchievementsData {
  achievements: Array<{
    achievement_id: string;
    assist_mode: number;
    unlocked_at: string | null;
  }>;
  /** 已解锁数量 */
  unlockedCount: number;
  /** 成就总数（23） */
  total: number;
  /** 本部门人均成就完成度在全部部门中的排名（并列按部门名升序） */
  departmentRank: number | null;
}

/** 统一成功响应 */
export interface ApiSuccess<T> {
  success: true;
  data: T;
}

/** 统一失败响应 */
export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;
