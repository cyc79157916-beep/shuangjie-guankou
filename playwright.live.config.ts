/**
 * playwright.live.config.ts —— 线上环境冒烟配置（2026-09-20 云环境接入验收）
 *
 * 与主配置（playwright.config.ts）的差异：
 *   - baseURL 指向 WorkBuddy 线上应用域名（真实云环境：云 SDK + 云数据库）；
 *   - 无 webServer：不启动本地 Express 后端（线上走云函数，不走 /api）；
 *   - 独立测试库概念不适用——数据写入真实云库 players/runs/run_chapters，
 *     用固定「线上验收部」部门名，验收后由主任确认是否清理。
 */
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: 'live-smoke.spec.ts',
  timeout: 120_000,
  workers: 1,
  use: {
    baseURL: 'https://shuangjie-guankou.app.workbuddy.host',
    headless: true,
    locale: 'zh-CN',
  },
});
