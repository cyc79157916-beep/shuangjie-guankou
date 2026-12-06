/**
 * landscape-touch.spec.ts —— 手机横屏触摸目标回归（2026-09-18）
 *
 * 812×375 横屏（max-height ≤500，触发横屏媒体查询）下断言：
 * 选项卡高 ≥56px、相邻选项卡间距 ≥12px、末拍前"继续"可点字幕条 ≥72px。
 * 单独运行：npx playwright test landscape-touch --project=mobile
 */
import { test, expect } from '@playwright/test';
import { login, skipTransition, advanceBeats } from './helpers';

test.use({ viewport: { width: 812, height: 375 }, hasTouch: true });

test('横屏：选项卡 ≥56px / 间距 ≥12px / "继续"区 ≥72px', async ({ page }) => {
  await login(page);

  // 进入第 1 章（不复用 enterChapter——它会把拍推进到末拍，"继续"态就消失了）
  await page.locator('.chapter-card').nth(0).click();
  await page
    .locator('.chapter-transition, .chapter-view__narration')
    .first()
    .waitFor({ state: 'visible', timeout: 10_000 });
  await skipTransition(page);

  // 1. 末拍前："继续"可点字幕条保底 72px（拍数少时也不变薄）
  const cont = page.locator('.chapter-view__narration--continuable').first();
  await expect(cont).toBeVisible();
  const contBox = await cont.boundingBox();
  expect(contBox).not.toBeNull();
  expect(contBox!.height, '"继续"可点字幕条高度').toBeGreaterThanOrEqual(72);

  // 推进到末拍，选项区浮现
  await advanceBeats(page);
  const cards = page.locator('button.option-card');
  await expect(cards.first()).toBeVisible();
  const count = await cards.count();
  expect(count, '选项数量').toBeGreaterThan(1);

  // 2. 每张选项卡高度 ≥ 56px
  const boxes: { x: number; y: number; width: number; height: number }[] = [];
  for (let i = 0; i < count; i++) {
    const box = await cards.nth(i).boundingBox();
    expect(box, `选项卡 ${i} 应可见`).not.toBeNull();
    expect(box!.height, `选项卡 ${i} 高度`).toBeGreaterThanOrEqual(56);
    boxes.push(box!);
  }

  // 3. 相邻选项卡间距 ≥ 12px（同一行比水平间距，不同行比垂直间距）
  const [a, b] = boxes;
  const sameRow = Math.abs(a.y - b.y) < 4;
  const gap = sameRow ? b.x - (a.x + a.width) : b.y - (a.y + a.height);
  expect(gap, '相邻选项卡间距').toBeGreaterThanOrEqual(12);

  // 4. 横屏选项横向一排：所有选项卡顶边对齐（避免竖排遮挡场景图）
  const tops = boxes.map((box) => box.y);
  const rowSpread = Math.max(...tops) - Math.min(...tops);
  expect(rowSpread, '横屏选项卡应为同一排').toBeLessThan(4);
});
