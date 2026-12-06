/**
 * 统计查询 API
 *  - GET /api/stats/user/:userId   单个用户统计
 *  - GET /api/stats/department     部门排名
 *  - GET /api/stats/all            全局统计总览
 */
import { Router } from 'express';
import { getDb } from '../database/db.js';
import { asyncHandler, notFound, parseId } from '../middleware/errorHandler.js';
import type { ApiResponse, DepartmentRankItem, UserStats } from '../models/types.js';

export const statsRouter = Router();

/**
 * GET /api/stats/user/:userId
 * 获取单个用户的统计数据（基于 user_stats 视图）。
 *
 * 响应 200: {
 *   "success": true,
 *   "data": {
 *     "department": "...", "name": "...",
 *     "total_plays": 3, "total_score": 240, "avg_score": 80, "completed_chapters": 2
 *   }
 * }
 * 错误 400: userId 非法；404: 用户不存在
 */
statsRouter.get(
  '/user/:userId',
  asyncHandler(async (req, res) => {
    const userId = parseId(req.params.userId, '用户 id');
    const db = await getDb();

    if (!(await db.query('SELECT id FROM users WHERE id = ?', [userId]))[0]) {
      throw notFound(`用户不存在: id=${userId}`);
    }

    const [stats] = await db.query<UserStats>(
      `SELECT s.department, s.name, s.total_plays, s.total_score, s.avg_score, s.completed_chapters
       FROM user_stats s
       JOIN users u ON u.department = s.department AND u.name = s.name
       WHERE u.id = ?`,
      [userId],
    );

    const body: ApiResponse<UserStats> = { success: true, data: stats };
    res.json(body);
  }),
);

/**
 * GET /api/stats/department
 * 部门排名：按部门汇总总分、平均分、完成章节数，并按总分降序排名。
 *
 * 响应 200: { "success": true, "data": DepartmentRankItem[] }
 */
statsRouter.get(
  '/department',
  asyncHandler(async (_req, res) => {
    const rows = await (
      await getDb()
    ).query<Omit<DepartmentRankItem, 'rank'>>(
      `SELECT
         u.department                                AS department,
         COUNT(DISTINCT u.id)                        AS user_count,
         COALESCE(SUM(p.score), 0)                   AS total_score,
         ROUND(COALESCE(AVG(p.score), 0), 1)         AS avg_score,
         COUNT(CASE WHEN p.status = 'completed' THEN 1 END) AS completed_chapters
       FROM users u
       LEFT JOIN user_progress p ON p.user_id = u.id
       GROUP BY u.department
       ORDER BY total_score DESC, completed_chapters DESC, department ASC`,
    );

    const data: DepartmentRankItem[] = rows.map((row, i) => ({ ...row, rank: i + 1 }));
    const body: ApiResponse<DepartmentRankItem[]> = { success: true, data };
    res.json(body);
  }),
);

/**
 * GET /api/stats/all
 * 全局统计总览：用户/部门/进度总量、分数均值、完成率，以及各章节完成情况。
 *
 * 响应 200: {
 *   "success": true,
 *   "data": {
 *     "total_users": 10, "total_departments": 3, "total_plays": 25,
 *     "avg_score": 76.5, "completed_count": 15, "completion_rate": 30.0,
 *     "chapters": [{ "chapter_id": 1, "title": "...", "plays": 10, "completed": 8, "avg_score": 80.2 }]
 *   }
 * }
 */
statsRouter.get(
  '/all',
  asyncHandler(async (_req, res) => {
    const db = await getDb();

    const [overview] = await db.query<{
      total_users: number;
      total_departments: number;
      total_plays: number;
      avg_score: number;
      completed_count: number;
    }>(
      `SELECT
         (SELECT COUNT(*) FROM users)                                    AS total_users,
         (SELECT COUNT(DISTINCT department) FROM users)                  AS total_departments,
         (SELECT COUNT(*) FROM user_progress)                            AS total_plays,
         ROUND(COALESCE((SELECT AVG(score) FROM user_progress), 0), 1)   AS avg_score,
         (SELECT COUNT(*) FROM user_progress WHERE status = 'completed') AS completed_count`,
    );

    /** 完成率 = 已完成进度 / 应完成进度（用户数 × 章节数），百分比 */
    const [chapterCount] = await db.query<{ c: number }>(
      'SELECT COUNT(*) AS c FROM chapters WHERE is_active = 1',
    );
    const expected = overview.total_users * chapterCount.c;
    const completionRate =
      expected > 0 ? Math.round((overview.completed_count / expected) * 1000) / 10 : 0;

    const chapters = await db.query(
      `SELECT
         c.id                                            AS chapter_id,
         c.title                                         AS title,
         COUNT(p.id)                                     AS plays,
         COUNT(CASE WHEN p.status = 'completed' THEN 1 END) AS completed,
         ROUND(COALESCE(AVG(p.score), 0), 1)             AS avg_score
       FROM chapters c
       LEFT JOIN user_progress p ON p.chapter_id = c.id
       WHERE c.is_active = 1
       GROUP BY c.id
       ORDER BY c.sort_order ASC`,
    );

    const body: ApiResponse<unknown> = {
      success: true,
      data: { ...overview, completion_rate: completionRate, chapters },
    };
    res.json(body);
  }),
);
