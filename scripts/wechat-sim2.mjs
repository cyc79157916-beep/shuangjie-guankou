/**
 * wechat-sim2.mjs —— 抓取微信形态下的拦截页内容（2026-09-20）
 */
import { chromium } from 'playwright';

const BASE = 'https://shuangjie-guankou.app.workbuddy.host';

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.44',
  hasTouch: true,
  locale: 'zh-CN',
});
const page = await ctx.newPage();
await page.goto(BASE + '/', { waitUntil: 'networkidle' });
console.log('[title]', await page.title());
console.log('[body]', (await page.locator('body').innerText()).slice(0, 400));
console.log('[html-head]', (await page.content()).slice(0, 600));
await page.screenshot({ path: 'test-results/wechat-block.png' });

// 对照：普通手机 UA 是否正常
const ctx2 = await browser.newContext({
  viewport: { width: 390, height: 844 },
  userAgent:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  hasTouch: true,
});
const page2 = await ctx2.newPage();
await page2.goto(BASE + '/', { waitUntil: 'networkidle' });
console.log('[title-normal-ua]', await page2.title());
await browser.close();
