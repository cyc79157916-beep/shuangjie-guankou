#!/usr/bin/env node
/**
 * perf-baseline.mjs —— 首屏性能基线测量（模块7）
 *
 * 自动拉起生产形态服务（tsx api/server.ts，同域托管 dist + /api），
 * 用 Chromium 分别在桌面 / 移动（375×667 + Fast 3G 节流 + 微信 UA）下测量：
 *   - DOMContentLoaded / load 耗时
 *   - 首屏总传输量（KB）
 *   - 首章场景图（首图）加载完成时刻
 *
 * 用法：node scripts/perf-baseline.mjs   （需先 npm run build）
 * 结果打印到 stdout（供测试报告引用）。
 */
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = 3210;
const BASE = `http://127.0.0.1:${PORT}`;

const server = spawn(
  process.execPath,
  ['node_modules/tsx/dist/cli.mjs', 'api/server.ts'],
  { env: { ...process.env, PORT: String(PORT), DB_PATH: './database/perf-test.db' }, stdio: 'ignore' },
);

async function waitForServer(timeoutMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch { /* 未就绪 */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('服务启动超时');
}

async function measure(label, mobile) {
  const browser = await chromium.launch();
  const context = await browser.newContext(
    mobile
      ? {
          viewport: { width: 375, height: 667 },
          userAgent:
            'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.44',
        }
      : { viewport: { width: 1280, height: 800 } },
  );
  const page = await context.newPage();

  // Fast 3G 节流（移动场景弱网基线）
  if (mobile) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 300,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
  }

  let transferred = 0;
  let firstImageDone = 0;
  const t0 = Date.now();
  page.on('response', async (res) => {
    try {
      const body = await res.body();
      transferred += body.length;
      if (res.url().includes('office-ch1-image2.webp') && !firstImageDone) {
        firstImageDone = Date.now() - t0;
      }
    } catch { /* 忽略流式中断 */ }
  });

  await page.goto(`${BASE}/`, { waitUntil: 'load' });
  const timing = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    return { dcl: nav.domContentLoadedEventEnd, load: nav.loadEventEnd };
  });

  await browser.close();
  return {
    label,
    dcl: Math.round(timing.dcl),
    load: Math.round(timing.load),
    firstImage: firstImageDone,
    transferredKB: Math.round(transferred / 1024),
  };
}

try {
  await waitForServer();
  const results = [];
  results.push(await measure('桌面 1280×800', false));
  results.push(await measure('移动 375×667 + Fast3G + 微信UA', true));

  console.log('\n| 场景 | DOMContentLoaded | load | 首章场景图就绪 | 首屏传输量 |');
  console.log('|---|---|---|---|---|');
  for (const r of results) {
    console.log(`| ${r.label} | ${r.dcl}ms | ${r.load}ms | ${r.firstImage}ms | ${r.transferredKB}KB |`);
  }
} finally {
  server.kill();
}
