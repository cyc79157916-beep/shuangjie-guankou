import { defineConfig } from '@playwright/test';

/**
 * Playwright e2e 配置（模块7 全流程测试）
 *
 * 拓扑即生产拓扑：单 webServer = `api/server.ts`（Express 同域托管 dist + /api），
 * 启动前须先 `vite build`（npm run build）。独立测试库 database/e2e-test.db，
 * 不污染正式数据；workers=1 串行（共享同一后端库，避免互相污染）。
 */
const USE_MYSQL = process.env.E2E_DB === 'mysql';

export default defineConfig({
  testDir: 'tests/e2e',
  // 2026-09-14：多拍叙事使每 CP 增加拍推进点击，全流程耗时上升，120s → 300s
  timeout: 300_000,
  expect: { timeout: 15_000 },
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:3001' },
  projects: [
    {
      name: 'mobile',
      use: {
        viewport: { width: 375, height: 667 },
        // 微信内置浏览器 UA（移动端 H5 扫码为主要访问形态）
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.44',
        hasTouch: true,
      },
    },
    {
      name: 'desktop',
      use: { viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: 'node node_modules/tsx/dist/cli.mjs api/server.ts',
    // E2E_DB=mysql 时后端走 MySQL 测试库（shuangjie_test，需先 node scripts/setup-mysql.mjs）；
    // 默认 SQLite 独立文件库（e2e-test.db）
    env: USE_MYSQL
      ? { PORT: '3001', DB_DRIVER: 'mysql', MYSQL_DATABASE: 'shuangjie_test' }
      : { PORT: '3001', DB_PATH: './database/e2e-test.db' },
    url: 'http://localhost:3001/api/health',
    timeout: 60_000,
  },
});
