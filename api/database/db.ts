/**
 * 数据库连接模块（模块7+：双驱动适配器）
 *
 * 驱动选择：DB_DRIVER 环境变量
 *   - sqlite（默认）：Node 内置 node:sqlite（零原生依赖，生产默认），执行 database/init.sql
 *   - mysql：mysql2/promise 连接池（本地完整测试/需要集中数据库的部署），执行 database/init.mysql.sql
 *
 * 两个驱动统一收敛到 DbAdapter 异步接口；方言差异在本层收口：
 *   - INSERT OR IGNORE → INSERT IGNORE（MySQL）
 *   - ON CONFLICT(列) DO UPDATE → ON DUPLICATE KEY UPDATE（MySQL）
 *   - lastInsertRowid → insertId（统一 run() 返回）
 *   - MySQL 聚合 DECIMAL → decimalNumbers:true 以 number 返回（与 SQLite 行为对齐）
 */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Pool } from 'mysql2/promise';

/** 统一数据访问接口（路由层只依赖它，不感知驱动） */
export interface DbAdapter {
  /** 查询多行（SELECT）；单行取返回数组的 [0] */
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  /** 写入（INSERT/UPDATE/DELETE）；返回自增 id 与影响行数 */
  run(sql: string, params?: unknown[]): Promise<{ insertId: number; changes: number }>;
  close(): Promise<void>;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** 项目根目录（相对路径环境变量以此为锚，不依赖进程 cwd） */
const PROJECT_ROOT = path.resolve(__dirname, '../..');
/** 数据库脚本目录：项目根目录 database/ */
const DB_DIR = path.join(PROJECT_ROOT, 'database');
const INIT_SQL_PATH = path.join(DB_DIR, 'init.sql');
const INIT_MYSQL_SQL_PATH = path.join(DB_DIR, 'init.mysql.sql');

/** SQLite 库文件路径：惰性读取，支持 DB_PATH 环境变量覆盖（如测试）；相对路径锚定项目根目录 */
function resolveDbPath(): string {
  const envPath = process.env.DB_PATH;
  if (!envPath) return path.join(DB_DIR, 'shuangjie.db');
  return path.isAbsolute(envPath) ? envPath : path.resolve(PROJECT_ROOT, envPath);
}

/** 当前驱动（默认 sqlite） */
function resolveDriver(): 'sqlite' | 'mysql' {
  return process.env.DB_DRIVER === 'mysql' ? 'mysql' : 'sqlite';
}

// ============================================================================
// SQLite 适配器（同步引擎 + 异步接口）
// ============================================================================

class SqliteAdapter implements DbAdapter {
  private constructor(private readonly db: DatabaseSync) {}

  static create(): SqliteAdapter {
    const dbPath = resolveDbPath();
    mkdirSync(path.dirname(dbPath), { recursive: true });
    const db = new DatabaseSync(dbPath);
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec(readFileSync(INIT_SQL_PATH, 'utf-8'));
    return new SqliteAdapter(db);
  }

  async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    return this.db.prepare(sql).all(...params) as T[];
  }

  async run(sql: string, params: unknown[] = []): Promise<{ insertId: number; changes: number }> {
    const result = this.db.prepare(sql).run(...params);
    return { insertId: Number(result.lastInsertRowid), changes: result.changes };
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

// ============================================================================
// MySQL 适配器（mysql2/promise 连接池）
// ============================================================================

class MysqlAdapter implements DbAdapter {
  private constructor(private readonly pool: Pool) {}

  static async create(): Promise<MysqlAdapter> {
    // 惰性加载：仅 MySQL 模式引入驱动（SQLite 部署零新增依赖开销）
    const mysql = await import('mysql2/promise');
    const connConfig = {
      host: process.env.MYSQL_HOST ?? '127.0.0.1',
      port: Number(process.env.MYSQL_PORT ?? 3306),
      user: process.env.MYSQL_USER ?? 'root',
      password: process.env.MYSQL_PASSWORD ?? '',
      database: process.env.MYSQL_DATABASE ?? 'shuangjie',
      charset: 'utf8mb4',
    };
    // 初始化脚本（多条语句）走一次性独立连接执行；业务连接池不开 multipleStatements（收窄注入面）
    const initConn = await mysql.createConnection({ ...connConfig, multipleStatements: true });
    try {
      await initConn.query(readFileSync(INIT_MYSQL_SQL_PATH, 'utf-8'));
    } finally {
      await initConn.end();
    }
    const pool = mysql.createPool({
      ...connConfig,
      waitForConnections: true,
      connectionLimit: 10,
      // DECIMAL/AVG 以 number 返回（与 SQLite 一致，避免统计接口拿到 string）
      decimalNumbers: true,
    });
    return new MysqlAdapter(pool);
  }

  /** 方言收口：SQLite → MySQL（INSERT OR IGNORE / ON CONFLICT upsert） */
  private translate(sql: string): string {
    return sql
      .replace(/INSERT\s+OR\s+IGNORE/gi, 'INSERT IGNORE')
      .replace(/ON\s+CONFLICT\s*\([^)]*\)\s*DO\s+UPDATE/gi, 'ON DUPLICATE KEY UPDATE');
  }

  async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    const [rows] = await this.pool.query(this.translate(sql), params);
    return rows as T[];
  }

  async run(sql: string, params: unknown[] = []): Promise<{ insertId: number; changes: number }> {
    const [result] = await this.pool.query(this.translate(sql), params);
    const header = result as { insertId?: number; affectedRows?: number };
    return { insertId: Number(header.insertId ?? 0), changes: Number(header.affectedRows ?? 0) };
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

// ============================================================================
// 单例
// ============================================================================

let initPromise: Promise<DbAdapter> | null = null;

/**
 * 获取数据库适配器单例（异步）。
 * 首次调用按 DB_DRIVER 创建连接并执行初始化脚本（幂等）；初始化失败直接抛错（由调用方决定进程去留）。
 * 缓存 Promise 单例：并发首次调用共享同一次初始化，避免 MySQL 分支 await 挂起时重复建池。
 */
export function getDb(): Promise<DbAdapter> {
  initPromise ??=
    resolveDriver() === 'mysql'
      ? MysqlAdapter.create()
      : Promise.resolve(SqliteAdapter.create());
  return initPromise;
}

/** 关闭数据库连接（主要用于测试）；同时清掉缓存的初始化 Promise */
export async function closeDb(): Promise<void> {
  const current = initPromise;
  initPromise = null;
  if (!current) return;
  const adapter = await current.catch(() => null); // 初始化失败时无可关闭连接
  if (adapter) await adapter.close();
}
