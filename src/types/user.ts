/**
 * 用户类型定义
 */

export interface User {
  id: number;
  department: string;
  name: string;
  created_at: string;
}

export interface UserProgress {
  id: number;
  user_id: number;
  chapter_id: number;
  status: 'locked' | 'unlocked' | 'in_progress' | 'completed';
  score: number;
  /** 后端可为 null（未填结局）；可选字段兼容历史数据缺字段 */
  ending_id?: string | null;
  choices?: Record<string, string>;
  /** 后端可为 null（未上报时长） */
  play_duration?: number | null;
  /** 后端可为 null（未完成时无完成时间） */
  completed_at?: string | null;
  created_at: string;
}

export interface UserStats {
  department: string;
  name: string;
  total_plays: number;
  total_score: number;
  avg_score: number;
  completed_chapters: number;
}

export interface Chapter {
  id: number;
  title: string;
  description: string;
  sort_order: number;
  is_active: boolean;
}
