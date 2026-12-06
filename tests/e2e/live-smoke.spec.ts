/**
 * live-smoke.spec.ts —— 线上云环境端到端冒烟（2026-09-20 云环境接入验收）
 *
 * 验收链：线上域名加载 → 部门+姓名建档（players 表）→ 第 1 章自动通关
 *         （run_chapters 挂 runs 流水）→ 云库读回核验（由验收人在 MCP 侧查询确认）。
 * 数据落真实云库，部门名固定「线上验收部」，玩家名含时间戳避免唯一键冲突。
 */
import { expect, test } from '@playwright/test';
import { enterChapter, playChapter } from './helpers';

const stamp = Date.now();
const DEPARTMENT = '线上验收部';
const NAME = `验收员${stamp}`;

test('线上冒烟：建档 + 第一章通关（云流水写入）', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/双节/);

  // 建档：部门+姓名 → 云端 find_or_create_player
  await page.fill('#department', DEPARTMENT);
  await page.fill('#name', NAME);
  await page.click('button:has-text("开始体验")');
  await expect(page.locator('.chapter-list')).toBeVisible();

  // 进入第 1 章并自动通关（绿档路径），章末结算会触发 record_chapter（start_run 建局）
  await enterChapter(page, 1);
  await playChapter(page, 'green');

  // 章末结果页可见即通关完成（服务端同步为 fire-and-forget，不阻塞页面）
  await expect(page.locator('.result-card')).toBeVisible();
  // 暴露给 MCP 侧核验的标记（部门/姓名口径与云库 players 表一致）
  console.log(`[live-smoke] player=${DEPARTMENT}/${NAME}`);
});
