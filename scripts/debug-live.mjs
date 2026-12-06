/**
 * debug-live.mjs —— 线上云链路诊断（2026-09-20）
 * 打开线上应用执行建档，捕获浏览器 console / 网络失败 / SDK 相关请求，定位云写入断点。
 */
import { chromium } from 'playwright';

const BASE = 'https://shuangjie-guankou.app.workbuddy.host';
const stamp = Date.now();

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();

page.on('console', (msg) => {
  const text = msg.text();
  if (/cloud|warn|error|失败|降级/i.test(text)) {
    console.log(`[console.${msg.type()}]`, text.slice(0, 300));
  }
});
page.on('pageerror', (err) => console.log('[pageerror]', String(err).slice(0, 300)));
page.on('requestfailed', (req) =>
  console.log('[requestfailed]', req.url().slice(0, 140), req.failure()?.errorText),
);
page.on('response', (res) => {
  const url = res.url();
  if (url.includes('/.cloud/') || url.includes('cloud-sdk')) {
    console.log(`[${res.status()}]`, url.slice(0, 160));
  }
});

await page.goto(BASE + '/', { waitUntil: 'networkidle' });
await page.fill('#department', '诊断部');
await page.fill('#name', `诊断员${stamp}`);
await page.click('button:has-text("开始体验")');
await page.waitForTimeout(6000);

const userState = await page.evaluate(() => {
  const raw = localStorage.getItem('shuangjie_user');
  return raw ? JSON.parse(raw) : null;
});
console.log('[user]', JSON.stringify(userState));

await browser.close();
