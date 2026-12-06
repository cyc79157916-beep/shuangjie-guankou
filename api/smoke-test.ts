/**
 * API 冒烟测试：在进程内启动服务，逐一调用全部端点并校验响应。
 * 运行: ./node_modules/.bin/tsx api/smoke-test.ts
 */
import { createApp } from './app.js';
import { getDb, closeDb } from './database/db.js';
import { unlinkSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** 项目根目录（相对路径以此为锚，不依赖进程 cwd） */
const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** 生产默认库名/路径：冒烟测试硬性禁止使用 */
const PROD_MYSQL_DB = 'shuangjie';
const PROD_SQLITE_PATH = path.join(PROJECT_ROOT, 'database', 'shuangjie.db');

// 使用独立测试数据库，避免污染正式数据。
// 双驱动（模块7+）：默认 SQLite 文件库；`--mysql` 参数或 DB_DRIVER=mysql 时用 MySQL 测试库（DROP+CREATE 重建）。
if (process.argv.includes('--mysql')) process.env.DB_DRIVER = 'mysql';
const USE_MYSQL = process.env.DB_DRIVER === 'mysql';
// 独立的测试库变量（默认 shuangjie_smoke_test），绝不复用生产配置 MYSQL_DATABASE
const MYSQL_TEST_DB = process.env.MYSQL_TEST_DATABASE ?? 'shuangjie_smoke_test';
if (USE_MYSQL && MYSQL_TEST_DB === PROD_MYSQL_DB) {
  console.error(`[smoke] 拒绝运行：MYSQL_TEST_DATABASE 不得为生产默认库名 ${PROD_MYSQL_DB}`);
  process.exit(1);
}

if (USE_MYSQL) {
  const mysql = await import('mysql2/promise');
  const conn = await mysql.createConnection({
    host: process.env.MYSQL_HOST ?? '127.0.0.1',
    port: Number(process.env.MYSQL_PORT ?? 3306),
    user: process.env.MYSQL_USER ?? 'root',
    password: process.env.MYSQL_PASSWORD ?? '',
  });
  await conn.query(`DROP DATABASE IF EXISTS \`${MYSQL_TEST_DB}\``);
  await conn.query(
    `CREATE DATABASE \`${MYSQL_TEST_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  await conn.end();
  process.env.MYSQL_DATABASE = MYSQL_TEST_DB;
  console.log(`[smoke] MySQL 模式：测试库 ${MYSQL_TEST_DB} 已重建`);
} else {
  const testDbPath = path.join(PROJECT_ROOT, 'database', 'smoke-test.db');
  if (testDbPath === PROD_SQLITE_PATH) {
    console.error('[smoke] 拒绝运行：SQLite 冒烟库不得指向生产库 database/shuangjie.db');
    process.exit(1);
  }
  process.env.DB_PATH = testDbPath;
  for (const suffix of ['', '-wal', '-shm']) {
    const p = testDbPath + suffix;
    if (existsSync(p)) unlinkSync(p);
  }
}
await getDb();

const app = createApp();
const server = app.listen(0);
const port = (server.address() as { port: number }).port;
const base = `http://127.0.0.1:${port}`;

let passed = 0;
let failed = 0;

async function check(name: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${name}: ${(err as Error).message}`);
  }
}

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(msg);
}

async function api(path: string, init?: RequestInit): Promise<{ status: number; body: any }> {
  const res = await fetch(base + path, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  return { status: res.status, body: await res.json() };
}

// ---------- 1. 用户管理 API ----------
let userId = 0;
await check('POST /api/users/login 新用户自动注册', async () => {
  const { status, body } = await api('/api/users/login', {
    method: 'POST',
    body: JSON.stringify({ department: '党建工作部', name: '张三' }),
  });
  assert(status === 200 && body.success, `status=${status}`);
  assert(body.data.id > 0 && body.data.department === '党建工作部', '用户字段不正确');
  userId = body.data.id;
});

await check('POST /api/users/login 重复登录返回同一用户', async () => {
  const { body } = await api('/api/users/login', {
    method: 'POST',
    body: JSON.stringify({ department: '党建工作部', name: '张三' }),
  });
  assert(body.data.id === userId, `期望 id=${userId}，实际 ${body.data.id}`);
});

await check('POST /api/users/login 缺参数返回 400', async () => {
  const { status, body } = await api('/api/users/login', {
    method: 'POST',
    body: JSON.stringify({ department: '' }),
  });
  assert(status === 400 && body.success === false, `status=${status}`);
});

await check('GET /api/users/:id 获取用户信息', async () => {
  const { status, body } = await api(`/api/users/${userId}`);
  assert(status === 200 && body.data.name === '张三', `status=${status}`);
});

await check('GET /api/users/:id 不存在返回 404', async () => {
  const { status } = await api('/api/users/9999');
  assert(status === 404, `status=${status}`);
});

// ---------- 2. 章节管理 API ----------
await check('GET /api/chapters 返回 5 个章节', async () => {
  const { status, body } = await api('/api/chapters');
  assert(status === 200 && body.data.length === 5, `章节数=${body.data.length}`);
  assert(body.data[0].title.includes('第一章'), '章节排序不正确');
});

await check('GET /api/chapters/progress/:userId 初始全为 locked', async () => {
  const { status, body } = await api(`/api/chapters/progress/${userId}`);
  assert(status === 200 && body.data.length === 5, `status=${status}`);
  assert(body.data.every((p: any) => p.status === 'locked' && p.score === 0), '初始进度不正确');
});

await check('POST /api/chapters/progress 更新进度为 completed', async () => {
  const { status, body } = await api('/api/chapters/progress', {
    method: 'POST',
    body: JSON.stringify({
      userId, chapterId: 1, status: 'completed', score: 85,
      endingId: 'A', choices: [{ nodeId: 'n1', optionId: 'o2' }], playDuration: 300,
    }),
  });
  assert(status === 200 && body.data.status === 'completed', `status=${status}`);
  assert(body.data.score === 85 && body.data.completed_at, '进度字段不正确');
});

await check('POST /api/chapters/progress 重复提交为幂等更新', async () => {
  await api('/api/chapters/progress', {
    method: 'POST',
    body: JSON.stringify({ userId, chapterId: 1, status: 'completed', score: 90 }),
  });
  const { body } = await api(`/api/chapters/progress/${userId}`);
  const ch1 = body.data.find((p: any) => p.chapter_id === 1);
  assert(ch1.score === 90, `分数未更新: ${ch1.score}`);
  assert(ch1.ending_id === 'A', '未传字段应保留旧值');
});

await check('POST /api/chapters/progress 非法 status 返回 400', async () => {
  const { status } = await api('/api/chapters/progress', {
    method: 'POST',
    body: JSON.stringify({ userId, chapterId: 1, status: 'hacked' }),
  });
  assert(status === 400, `status=${status}`);
});

await check('POST /api/chapters/progress 拒绝隐式类型转换', async () => {
  const cases = [
    { userId: true, chapterId: 1 },
    { userId, chapterId: '1' },
    { userId, chapterId: 1, score: '90' },
    { userId, chapterId: 1, playDuration: true },
  ];
  for (const body of cases) {
    const { status } = await api('/api/chapters/progress', {
      method: 'POST',
      body: JSON.stringify(body),
    });
    assert(status === 400, `隐式类型输入应返回 400，实际 ${status}`);
  }
});

await check('POST /api/chapters/progress 章节不存在返回 404', async () => {
  const { status } = await api('/api/chapters/progress', {
    method: 'POST',
    body: JSON.stringify({ userId, chapterId: 99, status: 'unlocked' }),
  });
  assert(status === 404, `status=${status}`);
});

// ---------- 3. 统计查询 API ----------
await check('GET /api/stats/user/:userId 用户统计', async () => {
  const { status, body } = await api(`/api/stats/user/${userId}`);
  assert(status === 200 && body.data.total_score === 90, `status=${status} score=${body.data?.total_score}`);
  assert(body.data.completed_chapters === 1, 'completed_chapters 不正确');
});

await check('GET /api/stats/department 部门排名', async () => {
  await api('/api/users/login', {
    method: 'POST',
    body: JSON.stringify({ department: '纪检监察部', name: '李四' }),
  });
  const { status, body } = await api('/api/stats/department');
  assert(status === 200 && body.data.length === 2, `部门数=${body.data.length}`);
  assert(body.data[0].department === '党建工作部' && body.data[0].rank === 1, '排名不正确');
  assert(body.data[0].total_score === 90, '部门总分不正确');
});

await check('GET /api/stats/all 全局统计', async () => {
  const { status, body } = await api('/api/stats/all');
  assert(status === 200, `status=${status}`);
  assert(body.data.total_users === 2 && body.data.total_departments === 2, '用户/部门总数不正确');
  assert(body.data.total_plays === 1 && body.data.completed_count === 1, '进度统计不正确');
  assert(body.data.completion_rate === 10, `完成率=${body.data.completion_rate}`);
  assert(body.data.chapters.length === 5, '章节统计缺失');
});

await check('未匹配路由返回 404', async () => {
  const { status } = await api('/api/nope');
  assert(status === 404, `status=${status}`);
});

// ---------- 4. 成就系统 API（模块5） ----------
await check('POST /api/achievements/sync 同步解锁成就', async () => {
  const { status, body } = await api('/api/achievements/sync', {
    method: 'POST',
    body: JSON.stringify({
      userId,
      achievements: [
        { achievementId: 'ending-e1', assistMode: false, unlockedAt: '2026-09-10T12:00:00.000Z' },
        { achievementId: 'behavior-no-gift' },
      ],
    }),
  });
  assert(status === 200 && body.success, `status=${status}`);
  assert(body.data.unlockedCount === 2 && body.data.total === 23, `unlockedCount=${body.data.unlockedCount}`);
  const e1 = body.data.achievements.find((a: any) => a.achievement_id === 'ending-e1');
  assert(e1 && e1.unlocked_at === '2026-09-10T12:00:00.000Z' && e1.assist_mode === 0, '成就字段不正确');
});

await check('POST /api/achievements/sync 重复同步幂等', async () => {
  const { body } = await api('/api/achievements/sync', {
    method: 'POST',
    body: JSON.stringify({
      userId,
      achievements: [{ achievementId: 'ending-e1', assistMode: true }],
    }),
  });
  assert(body.data.unlockedCount === 2, `重复同步产生重复记录: ${body.data.unlockedCount}`);
  const e1 = body.data.achievements.find((a: any) => a.achievement_id === 'ending-e1');
  assert(e1.assist_mode === 0, '首次解锁记录不应被覆盖');
});

await check('POST /api/achievements/sync 非法参数返回 400', async () => {
  const r1 = await api('/api/achievements/sync', {
    method: 'POST',
    body: JSON.stringify({ userId, achievements: [{ achievementId: '' }] }),
  });
  assert(r1.status === 400, `空 achievementId status=${r1.status}`);
  const r2 = await api('/api/achievements/sync', {
    method: 'POST',
    body: JSON.stringify({ userId, achievements: [{ achievementId: 'x', unlockedAt: 'not-a-date' }] }),
  });
  assert(r2.status === 400, `非法 unlockedAt status=${r2.status}`);
  const r3 = await api('/api/achievements/sync', {
    method: 'POST',
    body: JSON.stringify({ userId, achievements: [{ achievementId: 'x', unlockedAt: 123 }] }),
  });
  assert(r3.status === 400, `非字符串 unlockedAt status=${r3.status}`);
  const r4 = await api('/api/achievements/sync', {
    method: 'POST',
    body: JSON.stringify({ userId, achievements: 'not-array' }),
  });
  assert(r4.status === 400, `非数组 achievements status=${r4.status}`);
});

await check('POST /api/achievements/sync 用户不存在返回 404', async () => {
  const { status } = await api('/api/achievements/sync', {
    method: 'POST',
    body: JSON.stringify({ userId: 9999, achievements: [] }),
  });
  assert(status === 404, `status=${status}`);
});

await check('GET /api/achievements/user/:userId 成就查询（含部门排名）', async () => {
  const { status, body } = await api(`/api/achievements/user/${userId}`);
  assert(status === 200 && body.data.unlockedCount === 2, `status=${status}`);
  assert(body.data.departmentRank === 1, `部门排名=${body.data.departmentRank}`);
});

await check('GET /api/achievements/user/:userId 非法/不存在 400/404', async () => {
  const r1 = await api('/api/achievements/user/abc');
  assert(r1.status === 400, `status=${r1.status}`);
  const r2 = await api('/api/achievements/user/9999');
  assert(r2.status === 404, `status=${r2.status}`);
});

await check('全员教育：同部门≥10人完成全部章节自动代发', async () => {
  // 另起 10 名同部门用户并完成全部 5 章
  for (let i = 1; i <= 10; i++) {
    const { body: u } = await api('/api/users/login', {
      method: 'POST',
      body: JSON.stringify({ department: '全员教育部', name: `员工${i}` }),
    });
    for (let ch = 1; ch <= 5; ch++) {
      await api('/api/chapters/progress', {
        method: 'POST',
        body: JSON.stringify({ userId: u.data.id, chapterId: ch, status: 'completed' }),
      });
    }
  }
  // 第 10 人 sync 时应被代发 special-full-dept（此前 9 人完成 + 自己 = 10）
  const { body: u10 } = await api('/api/users/login', {
    method: 'POST',
    body: JSON.stringify({ department: '全员教育部', name: '员工10' }),
  });
  const { status, body } = await api('/api/achievements/sync', {
    method: 'POST',
    body: JSON.stringify({ userId: u10.data.id, achievements: [] }),
  });
  assert(status === 200, `status=${status}`);
  const granted = body.data.achievements.some((a: any) => a.achievement_id === 'special-full-dept');
  assert(granted, '全员教育未代发');
  // 未达标部门不代发（党建工作部仅 1 人完成部分章节）
  const { body: notGranted } = await api(`/api/achievements/user/${userId}`);
  assert(
    !notGranted.data.achievements.some((a: any) => a.achievement_id === 'special-full-dept'),
    '未达标部门不应代发',
  );
});

server.close(() => {
  void (async () => {
    await closeDb();
    if (!USE_MYSQL) {
      for (const suffix of ['', '-wal', '-shm']) {
        const p = process.env.DB_PATH + suffix;
        if (existsSync(p)) unlinkSync(p);
      }
    }

    console.log(`\n结果: ${passed} 通过, ${failed} 失败（驱动: ${USE_MYSQL ? 'MySQL' : 'SQLite'}）`);
    process.exitCode = failed > 0 ? 1 : 0;
  })();
});
