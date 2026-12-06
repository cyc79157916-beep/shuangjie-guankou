/**
 * Express 应用工厂：装配中间件与路由。
 * 与 server.ts 分离，便于测试时直接挂载。
 */
import express, { type Express } from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { usersRouter } from './routes/users.js';
import { chaptersRouter } from './routes/chapters.js';
import { statsRouter } from './routes/stats.js';
import { achievementsRouter } from './routes/achievements.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

/** 前端构建产物目录（模块7：同域单服务托管；不存在时仅提供 /api） */
const DIST_DIR = fileURLToPath(new URL('../dist', import.meta.url));

export function createApp(): Express {
  const app = express();

  app.use(express.json());

  // CORS：生产同域托管无需放开（前端经同域 /api 访问，开发态走 Vite proxy）；
  // 仅显式 ALLOW_CORS=1（跨端联调调试）时放开
  if (process.env.ALLOW_CORS === '1') {
    app.use((req, res, next) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') {
        res.sendStatus(204);
        return;
      }
      next();
    });
  }

  // 健康检查
  app.get('/api/health', (_req, res) => {
    res.json({ success: true, data: { status: 'ok' } });
  });

  app.use('/api/users', usersRouter);
  app.use('/api/chapters', chaptersRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api/achievements', achievementsRouter);

  // 模块7：同域托管前端构建产物（/api 路由优先；HashRouter 无需 SPA fallback，
  // express.static 自动服务 / 下的 index.html）
  if (existsSync(path.join(DIST_DIR, 'index.html'))) {
    app.use(express.static(DIST_DIR));
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
