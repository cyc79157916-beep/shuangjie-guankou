/**
 * assist-and-errors.spec.ts —— 辅助模式与容错 e2e（模块7）
 *
 * 辅助模式：E4/E5/E6 失败 ≥2 次解锁 → 首页开启 → 选项风险徽章；
 * 容错：后端不可用时登录明确报错（登录强依赖语义）；非法章节路由进错误页。
 */
import { test, expect } from '@playwright/test';
import { login, seedPlaythrough, enterChapter } from './helpers';

test('辅助模式：解锁后首页可开启，选项显示风险徽章', async ({ page }) => {
  await seedPlaythrough(page, 2, { endingHistory: ['E4', 'E6'] });
  await login(page);

  await page.getByRole('button', { name: '周目与辅助' }).click();
  const btn = page.locator('button:has-text("开启辅助模式")');
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(page.locator('text=辅助模式已开启')).toBeVisible();
  await page.getByRole('button', { name: '关闭', exact: true }).click();

  // 进入章节：选项卡显示「风险：」文字徽章
  await enterChapter(page, 1);
  await expect(page.locator('.option-card__tier-badge').first()).toBeVisible();
  await expect(page.locator('text=风险：').first()).toBeVisible();
});

test('后端不可用：登录明确报错，不进入游戏', async ({ page }) => {
  // 拦截全部 /api 请求模拟后端宕机
  await page.route('**/api/**', (route) => route.abort());
  await page.goto('/');
  await page.fill('#department', '容错测试部');
  await page.fill('#name', '测试员');
  await page.click('button:has-text("开始体验")');
  await expect(page.locator('.form-error')).toHaveText('无法连接服务，请稍后重试');
  // 仍停留在登录页
  await expect(page.locator('.login-form')).toBeVisible();
});

test('非法章节路由：进入错误页而非白屏', async ({ page }) => {
  await login(page);
  await page.goto('/#/chapter/99');
  await expect(page.locator('.error-page__title')).toHaveText('章节加载失败');
  await page.click('button:has-text("返回首页")');
  await expect(page.locator('.chapter-list')).toBeVisible();
});
