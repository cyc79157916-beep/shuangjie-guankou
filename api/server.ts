/**
 * 《双节·关口》后端 API 服务入口
 * 启动: npm run api:dev（开发） / npm run api:start（生产）
 * 环境变量: PORT（默认 3001）、DB_PATH（默认 database/shuangjie.db）
 */
import { createApp } from './app.js';
import { getDb } from './database/db.js';

const PORT = Number(process.env.PORT ?? 3001);

async function main(): Promise<void> {
  // 启动时初始化数据库（建表 + 章节种子数据）；失败则进程退出（数据库为强依赖）
  await getDb();

  const app = createApp();
  const server = app.listen(PORT, () => {
    console.log(`[API] 《双节·关口》后端服务已启动: http://localhost:${PORT}`);
    console.log(`[API] 健康检查: http://localhost:${PORT}/api/health`);
  });
  // EADDRINUSE 等异步监听错误：友好输出并退出，避免 uncaught 崩溃
  server.on('error', (err) => {
    console.error(`[API] 服务监听失败（端口 ${PORT}）:`, err.message);
    process.exit(1);
  });
}

main().catch((err) => {
  console.error('[API] 启动失败（数据库初始化异常）:', err);
  process.exit(1);
});
