/**
 * 章节管理 API
 *  - GET  /api/chapters                    获取章节列表
 *  - GET  /api/chapters/progress/:userId   获取用户章节进度
 *  - POST /api/chapters/progress           更新用户章节进度（幂等 upsert）
 */
import { Router } from 'express';
import { getDb } from '../database/db.js';
import { asyncHandler, badRequest, notFound, parseId } from '../middleware/errorHandler.js';
import type {
  ApiResponse,
  Chapter,
  ChapterProgressItem,
  ProgressStatus,
  UserProgress,
} from '../models/types.js';

export const chaptersRouter = Router();

const VALID_STATUSES: readonly ProgressStatus[] = ['locked', 'unlocked', 'in_progress', 'completed'];

/**
 * GET /api/chapters
 * 获取章节列表（仅 is_active = 1，按 sort_order 排序）。
 *
 * 响应 200: { "success": true, "data": Chapter[] }
 */
chaptersRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const chapters = await (
      await getDb()
    ).query<Chapter>('SELECT * FROM chapters WHERE is_active = 1 ORDER BY sort_order ASC');

    const body: ApiResponse<Chapter[]> = { success: true, data: chapters };
    res.json(body);
  }),
);

/**
 * GET /api/chapters/progress/:userId
 * 获取指定用户在全部章节上的进度（未开始的章节状态为 locked、分数 0）。
 *
 * 响应 200: { "success": true, "data": ChapterProgressItem[] }
 * 错误 400: userId 非法；404: 用户不存在
 */
chaptersRouter.get(
  '/progress/:userId',
  asyncHandler(async (req, res) => {
    const userId = parseId(req.params.userId, '用户 id');
    const db = await getDb();

    const [user] = await db.query('SELECT id FROM users WHERE id = ?', [userId]);
    if (!user) throw notFound(`用户不存在: id=${userId}`);

    const items = await db.query<ChapterProgressItem>(
      `SELECT
         c.id          AS chapter_id,
         c.title       AS title,
         c.sort_order  AS sort_order,
         COALESCE(p.status, 'locked') AS status,
         COALESCE(p.score, 0)         AS score,
         p.ending_id   AS ending_id,
         p.completed_at AS completed_at
       FROM chapters c
       LEFT JOIN user_progress p
         ON p.chapter_id = c.id AND p.user_id = ?
       WHERE c.is_active = 1
       ORDER BY c.sort_order ASC`,
      [userId],
    );

    const body: ApiResponse<ChapterProgressItem[]> = { success: true, data: items };
    res.json(body);
  }),
);

/**
 * POST /api/chapters/progress
 * 更新用户章节进度。同一 (userId, chapterId) 只保留一条记录，重复提交为更新（幂等）。
 * status 为 completed 时自动写入 completed_at。
 *
 * 请求体: {
 *   "userId": 1, "chapterId": 2,
 *   "status": "completed",          // 可选: locked | unlocked | in_progress | completed
 *   "score": 85,                     // 可选，0-100
 *   "endingId": "A",                 // 可选
 *   "choices": [{ "nodeId": "n1", "optionId": "o2" }],  // 可选，数组或对象，存为 JSON
 *   "playDuration": 320              // 可选，秒
 * }
 * 响应 200: { "success": true, "data": UserProgress }
 * 错误 400: 参数缺失/非法；404: 用户或章节不存在
 */
chaptersRouter.post(
  '/progress',
  asyncHandler(async (req, res) => {
    const { userId, chapterId, status, score, endingId, choices, playDuration } = (req.body ??
      {}) as {
      userId?: unknown;
      chapterId?: unknown;
      status?: unknown;
      score?: unknown;
      endingId?: unknown;
      choices?: unknown;
      playDuration?: unknown;
    };

    // ---- 参数校验 ----
    const uid = userId;
    const cid = chapterId;
    if (typeof uid !== 'number' || !Number.isSafeInteger(uid) || uid <= 0) {
      throw badRequest('userId 必须是正整数');
    }
    if (typeof cid !== 'number' || !Number.isSafeInteger(cid) || cid <= 0) {
      throw badRequest('chapterId 必须是正整数');
    }

    if (status !== undefined && !VALID_STATUSES.includes(status as ProgressStatus)) {
      throw badRequest(`status 非法，可选值: ${VALID_STATUSES.join(' | ')}`);
    }
    if (score !== undefined) {
      if (typeof score !== 'number' || !Number.isSafeInteger(score) || score < 0 || score > 100) {
        throw badRequest('score 必须是 0-100 的整数');
      }
    }
    if (playDuration !== undefined) {
      if (typeof playDuration !== 'number' || !Number.isSafeInteger(playDuration) || playDuration < 0) {
        throw badRequest('playDuration 必须是非负整数（秒）');
      }
    }
    // ending_id 列为 VARCHAR(10)，超长写入在 MySQL STRICT 模式下会 500，提前拦截
    if (endingId !== undefined && (typeof endingId !== 'string' || endingId.length > 10)) {
      throw badRequest('endingId 必须是字符串且长度不能超过 10 个字符');
    }

    const db = await getDb();

    if (!(await db.query('SELECT id FROM users WHERE id = ?', [uid]))[0]) {
      throw notFound(`用户不存在: id=${uid}`);
    }
    if (!(await db.query('SELECT id FROM chapters WHERE id = ?', [cid]))[0]) {
      throw notFound(`章节不存在: id=${cid}`);
    }

    // ---- 组装写入值（未传字段沿用旧值/默认值）----
    // 旧值仅用于字段合并；写入由下方单条 upsert 完成（UNIQUE(user_id, chapter_id) 兜底并发）
    const [existing] = await db.query<UserProgress>(
      'SELECT * FROM user_progress WHERE user_id = ? AND chapter_id = ?',
      [uid, cid],
    );

    const nextStatus = (status as ProgressStatus | undefined) ?? existing?.status ?? 'locked';
    const nextScore = score !== undefined ? score : (existing?.score ?? 0);
    const nextEndingId =
      endingId !== undefined ? endingId : (existing?.ending_id ?? null);
    const nextChoices =
      choices !== undefined ? JSON.stringify(choices) : (existing?.choices ?? null);
    const nextDuration =
      playDuration !== undefined ? playDuration : (existing?.play_duration ?? null);
    const completedAt =
      nextStatus === 'completed' ? new Date().toISOString() : (existing?.completed_at ?? null);

    // ---- 单条 upsert（SQLite 方言；MySQL 由适配器译为 ON DUPLICATE KEY UPDATE）----
    await db.run(
      `INSERT INTO user_progress (user_id, chapter_id, status, score, ending_id, choices, play_duration, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, chapter_id) DO UPDATE SET
         status = ?, score = ?, ending_id = ?, choices = ?, play_duration = ?, completed_at = ?`,
      [
        uid, cid, nextStatus, nextScore, nextEndingId, nextChoices, nextDuration, completedAt,
        nextStatus, nextScore, nextEndingId, nextChoices, nextDuration, completedAt,
      ],
    );

    const [saved] = await db.query<UserProgress>(
      'SELECT * FROM user_progress WHERE user_id = ? AND chapter_id = ?',
      [uid, cid],
    );

    const body: ApiResponse<UserProgress> = { success: true, data: saved };
    res.json(body);
  }),
);
