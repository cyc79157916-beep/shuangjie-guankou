/**
 * wechat-sim.mjs —— 微信内置浏览器环境模拟验证（2026-09-20）
 * 用 MicroMessenger UA + 触屏 + 竖屏加载线上应用，验证微信形态下
 * 页面渲染 / 建档 / 进入章节是否可用（真机走查前的自动化预检）。
 */
import { chromium } from 'playwright';

const BASE = 'https://shuangjie-guankou.app.workbuddy.host';
const stamp = Date.now();

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.44',
  hasTouch: true,
  locale: 'zh-CN',
});
const page = await ctx.newPage();
page.on('pageerror', (err) => console.log('[pageerror]', String(err).slice(0, 200)));

await page.goto(BASE + '/', { waitUntil: 'networkidle' });
console.log('[title]', await page.title());

// 建档
await page.fill('#department', '微信验收部');
await page.fill('#name', `微信员${stamp}`);
await page.click('button:has-text("开始体验")');
await page.waitForSelector('.chapter-list', { timeout: 15_000 });
console.log('[login] chapter-list 可见 ✅');

// 横屏切换按钮应存在（微信内手动横屏入口）
const orientBtn = await page.locator('button:has-text("切换横屏")').count();
console.log('[orientation-btn]', orientBtn > 0 ? '存在 ✅' : '缺失 ❌');

// 进入第一章，确认章节内容渲染
await page.locator('.chapter-card').first().click();
await page.locator('.chapter-transition, .chapter-view__narration').first().waitFor({ timeout: 15_000 });
const transition = await page.locator('.chapter-transition').count();
if (transition) {
  await page.locator('.chapter-transition').click();
  await page.locator('.chapter-transition').waitFor({ state: 'detached', timeout: 5_000 }).catch(() => {});
}
await page.locator('.chapter-view__narration').first().waitFor({ timeout: 10_000 });
console.log('[chapter1] 叙事渲染 ✅');

await browser.close();
console.log('[done] 微信形态模拟通过');
