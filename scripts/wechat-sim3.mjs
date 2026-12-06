/**
 * wechat-sim3.mjs —— 企业微信 / QQ 浏览器 UA 对照（2026-09-20）
 * 验证拦截是否仅针对微信内置浏览器（移动办公主渠道是企业微信，价值高）。
 */
import { chromium } from 'playwright';

const BASE = 'https://shuangjie-guankou.app.workbuddy.host';
const UAS = {
  企业微信iOS:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 wxwork/4.1.20',
  企业微信Android:
    'Mozilla/5.0 (Linux; Android 13; Pixel 6 Build/TQ3A.230805.001) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/113.0.5672.77 Mobile Safari/537.36 wxwork/4.1.20',
};

const browser = await chromium.launch({ headless: true });
for (const [name, ua] of Object.entries(UAS)) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: ua, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2500);
  const title = await page.title();
  console.log(`[${name}]`, title.includes('双节') ? '✅ 正常打开' : `❌ 被拦截（${title}）`);
  await ctx.close();
}
await browser.close();
