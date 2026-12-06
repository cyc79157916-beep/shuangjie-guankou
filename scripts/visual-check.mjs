// 一次性视觉自检脚本（2026-09-14 电影化改造）：真实通关式游玩，逐章截图验证沉浸感布局
// 用法：node scripts/visual-check.mjs
import { chromium } from '@playwright/test';
import fs from 'node:fs';

const BASE = 'http://localhost:5173';
const OUT = 'test-results/visual-check';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

await page.addInitScript(() => {
  localStorage.setItem('shuangjie_user', JSON.stringify({ id: 999, department: '自检部', name: '自检员' }));
});

await page.goto(`${BASE}/#/chapter/1`);
await page.waitForTimeout(2500);

for (let ch = 1; ch <= 5; ch++) {
  // 跳过章节入场过渡
  await page.mouse.click(640, 400);
  await page.waitForTimeout(1800);
  // 截图首拍（多拍叙事第一拍，选项未浮现）
  await page.screenshot({ path: `${OUT}/chapter-${ch}-beat1.png` });
  // 推进到末拍后再截一张（选项浮现）
  const nar = page.locator('.chapter-view__narration--continuable');
  for (let b = 0; b < 5 && (await nar.count()); b++) {
    await nar.first().click();
    await page.waitForTimeout(350);
  }
  await page.screenshot({ path: `${OUT}/chapter-${ch}.png` });
  console.log(`chapter ${ch} captured`);

  // 一路选第一个选项直到章末（自动跳 /result/N）
  for (let step = 0; step < 20; step++) {
    if (page.url().includes('/result/')) break;
    // 关掉可能弹出的覆盖层（酒驾转场 / 暗线弹层）
    const dismiss = page.locator('.drunk-driving-overlay__dismiss');
    if (await dismiss.count()) { await dismiss.first().click(); await page.waitForTimeout(600); }
    const dlClose = page.locator('.darkline-overlay__close');
    if (await dlClose.count()) { await dlClose.first().click(); await page.waitForTimeout(600); }

    // 多拍叙事：先把 narration 点击推进到末拍（选项才出现）
    const narration = page.locator('.chapter-view__narration--continuable');
    for (let b = 0; b < 5 && (await narration.count()); b++) {
      await narration.first().click();
      await page.waitForTimeout(350);
    }

    const first = page.locator('.option-card:not([data-locked="true"])').first();
    if (!(await first.count())) { await page.waitForTimeout(800); continue; }
    await first.click();
    await page.waitForTimeout(1400);
  }

  // 结果页 → 继续下一章
  if (ch < 5) {
    await page.waitForTimeout(2000);
    const next = page.locator(`button:has-text("继续第 ${ch + 1} 章")`);
    if (await next.count()) {
      await next.first().click();
      await page.waitForTimeout(2500);
    } else {
      console.log(`WARN: 未找到「继续第 ${ch + 1} 章」按钮, url=`, page.url());
      break;
    }
  }
}

await browser.close();
console.log('done ->', OUT);
