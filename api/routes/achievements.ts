/**
 * 成就系统 API（模块5）
 *  - POST /api/achievements/sync          批量同步已解锁成就（幂等 upsert）
 *  - GET  /api/achievements/user/:userId  获取用户成就 + 完成度 + 部门排名
 *
 * 设计口径：
 *  - 前端 localStorage 为真相源，本模块为同步/统计层（模块4「游玩容错」同原则）；
 *  - UNIQUE(user_id, achievement_id) + INSERT OR IGNORE（MySQL 适配器转 INSERT IGNORE）保证重复同步幂等；
 *  - 「全员教育」（special-full-dept）只能由服务端判定：同部门 ≥10 名用户
 *    完成全部活跃章节时，sync/查询自动为当前用户代发（幂等）。
 */
import { Router } from 'express';
import { getDb, type DbAdapter } from '../database/db.js';
import { asyncHandler, badRequest, notFound, parseId } from '../middleware/errorHandler.js';
import type {
  AchievementSyncItem,
  ApiResponse,
  UserAchievementsData,
} from '../models/types.js';

export const achievementsRouter = Router();

/** 成就总数（前端目录 23 个，见 src/core/achievements.ts） */
const TOTAL_ACHIEVEMENTS = 23;

/** 「全员教育」成就 id（服务端判定代发） */
const FULL_DEPT_ACHIEVEMENT_ID = 'special-full-dept';

/** 全员教育：同部门完成全部章节的人数门槛 */
const FULL_DEPT_USER_THRESHOLD = 10;

/**
 * 判定用户所在部门是否达成「全员教育」：
 * 同部门完成全部活跃章节（status='completed' 覆盖每章）的用户数 ≥ 门槛。
 */
async function isFullDeptQualified(db: DbAdapter, userId: number): Promise<boolean> {
  const [row] = await db.query<{ c: number }>(
    `SELECT COUNT(*) AS c
     FROM users u
     WHERE u.department = (SELECT department FROM users WHERE id = ?)
       AND (
         SELECT COUNT(DISTINCT p.chapter_id)
         FROM user_progress p
         WHERE p.user_id = u.id
           AND p.status = 'completed'
           AND p.chapter_id IN (SELECT id FROM chapters WHERE is_active = 1)
       ) = (SELECT COUNT(*) FROM chapters WHERE is_active = 1)`,
    [userId],
  );
  return row.c >= FULL_DEPT_USER_THRESHOLD;
}

/** 达成「全员教育」时为用户代发（幂等） */
async function grantFullDeptIfQualified(db: DbAdapter, userId: number): Promise<void> {
  if (!(await isFullDeptQualified(db, userId))) return;
  await db.run(
    `INSERT OR IGNORE INTO achievements (user_id, achievement_id, assist_mode, unlocked_at)
     VALUES (?, ?, 0, ?)`,
    [userId, FULL_DEPT_ACHIEVEMENT_ID, new Date().toISOString()],
  );
}

/** 部门人均成就完成度排名（按人均解锁数降序，并列按部门名升序） */
async function getDepartmentRank(db: DbAdapter, userId: number): Promise<number | null> {
  const [user] = await db.query<{ department: string }>(
    'SELECT department FROM users WHERE id = ?',
    [userId],
  );
  if (!user) return null;

  const rows = await db.query<{ department: string }>(
    `SELECT
       u.department                              AS department,
       COUNT(a.id) * 1.0 / COUNT(DISTINCT u.id)  AS avg_unlocked
     FROM users u
     LEFT JOIN achievements a ON a.user_id = u.id
     GROUP BY u.department
     ORDER BY avg_unlocked DESC, department ASC`,
  );

  const idx = rows.findIndex((r) => r.department === user.department);
  return idx >= 0 ? idx + 1 : null;
}

/** 组装用户成就视图（GET 与 POST /sync 共用） */
async function buildUserAchievements(
  db: DbAdapter,
  userId: number,
): Promise<UserAchievementsData> {
  const achievements = await db.query<UserAchievementsData['achievements'][number]>(
    `SELECT achievement_id, assist_mode, unlocked_at
     FROM achievements
     WHERE user_id = ?
     ORDER BY unlocked_at ASC, id ASC`,
    [userId],
  );

  return {
    achievements,
    unlockedCount: achievements.length,
    total: TOTAL_ACHIEVEMENTS,
    departmentRank: await getDepartmentRank(db, userId),
  };
}

/** 校验并取用户 id（400/404 统一走 errorHandler） */
async function requireUser(db: DbAdapter, rawId: unknown): Promise<number> {
  const uid = rawId;
  if (typeof uid !== 'number' || !Number.isSafeInteger(uid) || uid <= 0) {
    throw badRequest('userId 必须是正整数');
  }
  if (!(await db.query('SELECT id FROM users WHERE id = ?', [uid]))[0]) {
    throw notFound(`用户不存在: id=${uid}`);
  }
  return uid;
}

/**
 * POST /api/achievements/sync
 * 批量同步前端已解锁成就（幂等：重复同步不产生重复记录）。
 * 同步后顺带判定「全员教育」并代发。
 *
 * 请求体: {
 *   "userId": 1,
 *   "achievements": [
 *     { "achievementId": "ending-e1", "assistMode": false, "unlockedAt": "2026-09-10T12:00:00.000Z" }
 *   ]
 * }
 * 响应 200: { "success": true, "data": UserAchievementsData }
 * 错误 400: 参数缺失/非法；404: 用户不存在
 */
achievementsRouter.post(
  '/sync',
  asyncHandler(async (req, res) => {
    const { userId, achievements } = (req.body ?? {}) as {
      userId?: unknown;
      achievements?: unknown;
    };

    const db = await getDb();
    const uid = await requireUser(db, userId);

    if (achievements !== undefined && !Array.isArray(achievements)) {
      throw badRequest('achievements 必须是数组');
    }

    const items = (achievements ?? []) as AchievementSyncItem[];
    // 先全量校验，全部通过后再统一写入，避免中途 400 造成部分写入
    for (const item of items) {
      const achievementId = item?.achievementId;
      if (typeof achievementId !== 'string' || achievementId.trim().length === 0) {
        throw badRequest('achievements[].achievementId 必须是非空字符串');
      }
      if (achievementId.trim().length > 40) {
        throw badRequest('achievements[].achievementId 长度不能超过 40 个字符');
      }
      if (
        item.unlockedAt !== undefined &&
        (typeof item.unlockedAt !== 'string' || Number.isNaN(Date.parse(item.unlockedAt)))
      ) {
        throw badRequest(`achievements[].unlockedAt 非法（ISO 8601）: ${String(item.unlockedAt)}`);
      }
    }
    for (const item of items) {
      await db.run(
        `INSERT OR IGNORE INTO achievements (user_id, achievement_id, assist_mode, unlocked_at)
         VALUES (?, ?, ?, ?)`,
        [
          uid,
          item.achievementId.trim(),
          item.assistMode === true ? 1 : 0,
          item.unlockedAt ?? new Date().toISOString(),
        ],
      );
    }

    await grantFullDeptIfQualified(db, uid);

    const body: ApiResponse<UserAchievementsData> = {
      success: true,
      data: await buildUserAchievements(db, uid),
    };
    res.json(body);
  }),
);

/**
 * GET /api/achievements/user/:userId
 * 获取用户已解锁成就列表 + 完成度 + 部门人均完成度排名。
 * 查询时同样判定「全员教育」（部门后达成时可补发）。
 *
 * 响应 200: { "success": true, "data": UserAchievementsData }
 * 错误 400: userId 非法；404: 用户不存在
 */
achievementsRouter.get(
  '/user/:userId',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const uid = await requireUser(db, parseId(req.params.userId, '用户 id'));

    await grantFullDeptIfQualified(db, uid);

    const body: ApiResponse<UserAchievementsData> = {
      success: true,
      data: await buildUserAchievements(db, uid),
    };
    res.json(body);
  }),
);
