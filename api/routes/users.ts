/**
 * 用户管理 API
 *  - POST /api/users/login  用户登录（部门+姓名，不存在则自动注册）
 *  - GET  /api/users/:id    获取用户信息
 */
import { Router } from 'express';
import { getDb } from '../database/db.js';
import { asyncHandler, badRequest, notFound, parseId } from '../middleware/errorHandler.js';
import type { ApiResponse, User } from '../models/types.js';

export const usersRouter = Router();

/**
 * POST /api/users/login
 * 用户登录：按「部门 + 姓名」查找用户，不存在则自动创建（同名同部门唯一）。
 *
 * 请求体: { "department": "党建工作部", "name": "张三" }
 * 响应 200: { "success": true, "data": { "id": 1, "department": "...", "name": "...", "created_at": "..." } }
 * 错误 400: department / name 缺失或为空
 */
usersRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { department, name } = (req.body ?? {}) as { department?: unknown; name?: unknown };

    if (typeof department !== 'string' || !department.trim()) {
      throw badRequest('department（部门）不能为空');
    }
    if (typeof name !== 'string' || !name.trim()) {
      throw badRequest('name（姓名）不能为空');
    }

    const dept = department.trim();
    const userName = name.trim();
    // name 列 VARCHAR(50)、department 列 VARCHAR(100)，超长写入在 MySQL STRICT 下会 500，提前拦截
    if (dept.length > 50) throw badRequest('department（部门）长度不能超过 50 个字符');
    if (userName.length > 50) throw badRequest('name（姓名）长度不能超过 50 个字符');
    const db = await getDb();

    const found = await db.query<User>('SELECT * FROM users WHERE department = ? AND name = ?', [
      dept,
      userName,
    ]);
    let user = found[0];

    if (!user) {
      // INSERT OR IGNORE（MySQL 适配器译为 INSERT IGNORE）：并发注册撞 UNIQUE 时静默跳过，
      // 随后按 (department, name) 重查，保证始终返回同一用户行
      await db.run('INSERT OR IGNORE INTO users (department, name) VALUES (?, ?)', [
        dept,
        userName,
      ]);
      [user] = await db.query<User>('SELECT * FROM users WHERE department = ? AND name = ?', [
        dept,
        userName,
      ]);
    }

    const body: ApiResponse<User> = { success: true, data: user };
    res.json(body);
  }),
);

/**
 * GET /api/users/:id
 * 获取用户信息。
 *
 * 响应 200: { "success": true, "data": { "id": 1, "department": "...", "name": "...", "created_at": "..." } }
 * 错误 400: id 非法；404: 用户不存在
 */
usersRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id, '用户 id');
    const [user] = await (await getDb()).query<User>('SELECT * FROM users WHERE id = ?', [id]);

    if (!user) throw notFound(`用户不存在: id=${id}`);

    const body: ApiResponse<User> = { success: true, data: user };
    res.json(body);
  }),
);
