/**
 * full-flow.spec.ts —— 全流程 e2e（模块7 验收核心）
 *
 * 真实后端 + 构建产物（生产拓扑）：登录 → 5 章绿路径通关 → 终局结局页四板块
 * → 成就页 → 统计页（部门排名接口联通）。
 */
import { test, expect } from '@playwright/test';
import { login, enterChapter, playChapter, continueToNextChapter } from './helpers';

test('登录 → 5 章绿路径通关 → 结局页 → 成就/统计', async ({ page }) => {
  // 1. 登录（真实后端写入用户）
  await login(page);

  // 2. 第 1-4 章：绿色优先通关，章末进阶段小结并继续
  await enterChapter(page, 1);
  for (let ch = 1; ch <= 4; ch++) {
    await playChapter(page, 'green');
    await expect(page.locator('.stage-summary')).toBeVisible();
    await continueToNextChapter(page);
  }

  // 3. 第 5 章：通关后进入终局结局页
  await playChapter(page, 'green');

  // 4. 终局结局页四板块（设计 §5.3）
  await expect(page.locator('.ending-view__title')).toBeVisible();
  await page.getByText('判定理由与因果回溯', { exact: true }).click();
  await expect(page.locator('.ending-view__causality')).toBeVisible(); // 因果链回溯
  await expect(page.locator('.ending-view__reflection')).toBeVisible(); // 反思与重来
  // 全绿路径不应触发关键违纪标志
  await expect(page.locator('.ending-view__causality-empty')).toBeVisible();
  await page.getByRole('tab', { name: '风险曲线' }).click();
  await expect(page.locator('.ending-view__risk')).toBeVisible();
  await page.getByRole('tab', { name: '法规对照' }).click();
  await expect(page.locator('.ending-view__regulation')).toBeVisible();
  await page.getByRole('tab', { name: '选择回顾' }).click();

  // 5. 成就页
  await page.click('button:has-text("我的成就")');
  await expect(page).toHaveURL(/#\/achievements/);

  // 6. 统计页（服务端累计统计 + 部门排名来自真实后端）
  await page.goto('/#/stats');
  await expect(page.locator('.stats-page h1')).toHaveText('我的学习统计');
  await expect(page.locator('text=服务端累计统计')).toBeVisible();
  await expect(page.locator('text=部门排名')).toBeVisible();
});
