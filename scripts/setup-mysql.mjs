#!/usr/bin/env node
/**
 * setup-mysql.mjs —— 本地 MySQL 配置与验证（模块7+）
 *
 * 以 root/无密码（可用环境变量覆盖）连接 127.0.0.1:3306，
 * 创建 shuangjie（正式）与 shuangjie_test（测试）两个库并执行 init.mysql.sql 建表，
 * 最后打印版本与表清单确认。
 *
 * 用法：node scripts/setup-mysql.mjs
 * 环境变量：MYSQL_HOST / MYSQL_PORT / MYSQL_USER / MYSQL_PASSWORD
 */
import mysql from 'mysql2/promise';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const INIT_SQL = path.join(ROOT, 'database', 'init.mysql.sql');
const DATABASES = ['shuangjie', 'shuangjie_test'];

const conn = await mysql.createConnection({
  host: process.env.MYSQL_HOST ?? '127.0.0.1',
  port: Number(process.env.MYSQL_PORT ?? 3306),
  user: process.env.MYSQL_USER ?? 'root',
  password: process.env.MYSQL_PASSWORD ?? '',
  multipleStatements: true,
});

const [verRows] = await conn.query('SELECT VERSION() AS v');
console.log(`[setup-mysql] 已连接 MySQL ${verRows[0].v}`);

const initSql = readFileSync(INIT_SQL, 'utf-8');

for (const dbName of DATABASES) {
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  await conn.changeUser({ database: dbName });
  await conn.query(initSql);
  const [tables] = await conn.query('SHOW TABLES');
  const names = tables.map((r) => Object.values(r)[0]);
  console.log(`[setup-mysql] ${dbName}: ${names.length} 个对象（${names.join(', ')}）`);
  const [seed] = await conn.query('SELECT COUNT(*) AS c FROM chapters');
  console.log(`[setup-mysql] ${dbName}: 章节种子 ${seed[0].c} 条`);
}

await conn.end();
console.log('[setup-mysql] 完成。启动 MySQL 模式：DB_DRIVER=mysql npm run api:start');
