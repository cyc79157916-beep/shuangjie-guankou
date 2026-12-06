import { test, expect } from '@playwright/test';
import { login, skipTransition, advanceBeats } from './helpers';

for (const forced of [false, true]) {
  test(`${forced ? '模拟' : '原生'}横屏：新文字平滑上移，控制栏随滚动保持可用`, async ({ page }, testInfo) => {
    await page.setViewportSize(forced ? { width: 375, height: 812 } : { width: 812, height: 375 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await login(page);
    if (forced) await page.getByRole('button', { name: '切换横屏', exact: true }).click();
    await page.locator('.chapter-card').first().click();
    await skipTransition(page);
    const text = page.locator('.chapter-view__text');
    await expect(text).toBeVisible();
    let animatedFrames = 0;
    for (let step = 0; step < 8 && await page.locator('.chapter-view__narration--continuable').count(); step++) {
      // 逐帧检查实际滚动位置，确保新文字平滑出现，而非仅调用了 smooth。
      const positions = await page.evaluate(async () => {
        const element = document.querySelector('.chapter-view__text') as HTMLElement;
        const button = document.querySelector('.chapter-view__narration--continuable') as HTMLElement;
        const samples = [element.scrollTop];
        button.click();
        for (let frame = 0; frame < 35; frame++) {
          await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
          samples.push(element.scrollTop);
        }
        return samples;
      });
      const start = positions[0];
      const end = positions[positions.length - 1];
      animatedFrames += new Set(positions.filter((position) => position > start && position < end)).size;
    }
    await expect(page.locator('button.option-card').first()).toBeVisible();
    const bounds = await text.evaluate((element) => {
      const last = element.lastElementChild as HTMLElement;
      return { scroll: element.scrollTop, height: element.clientHeight,
        lastTop: last.offsetTop - element.scrollTop, lastBottom: last.offsetTop + last.offsetHeight - element.scrollTop };
    });
    expect(bounds.scroll).toBeGreaterThan(0);
    expect(bounds.lastTop).toBeGreaterThanOrEqual(-1);
    expect(bounds.lastBottom).toBeLessThanOrEqual(bounds.height + 1);
    expect(animatedFrames, '滚动须有中间位置，不能被尺寸监听打断成瞬间跳转').toBeGreaterThan(0);
    await page.screenshot({ path: testInfo.outputPath('landscape.png') });
    await page.evaluate(() => {
      if (document.documentElement.classList.contains('force-landscape')) document.getElementById('root')!.scrollTop = 500;
      else window.scrollTo(0, 500);
    });
    const home = page.getByRole('button', { name: '回到主界面' });
    await expect(home).toBeInViewport();
    await home.click();
    await expect(page.locator('.chapter-list')).toBeVisible();
  });
}

test('游玩中来回切方向及返回首页后，第一章已选进度仍保留', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await login(page);
  await page.locator('.chapter-card').first().click();
  await skipTransition(page);
  await advanceBeats(page);
  await page.locator('button.option-card').first().click();
  await expect(page.locator('.consequence-beat')).toBeVisible();
  await page.getByRole('button', { name: '切换横屏', exact: true }).click();
  await expect(page.locator('html')).toHaveClass(/force-landscape/);
  await page.getByRole('button', { name: '切换竖屏', exact: true }).click();
  await expect(page.locator('html')).not.toHaveClass(/force-landscape/);
  const saved = await page.evaluate(() => localStorage.getItem('shuangjie_run_state'));
  await page.getByRole('button', { name: '回到主界面' }).click();
  await page.locator('.chapter-card').first().click();
  await skipTransition(page);
  await expect(page.locator('.chapter-view__title')).toHaveText('妻子的电话');
  expect(await page.evaluate(() => localStorage.getItem('shuangjie_run_state'))).toEqual(saved);
});

test('全屏按钮进入及退出全屏，浏览器拒绝时显示提示', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: '全屏显示', exact: true }).click();
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await page.getByRole('button', { name: '退出全屏', exact: true }).click();
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false);
  await page.evaluate(() => {
    document.documentElement.requestFullscreen = () => Promise.reject(new Error('disabled'));
  });
  await page.getByRole('button', { name: '全屏显示', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('全屏切换未成功');
});

test('切换用户后，上一位用户的分数与章节解锁立即清空', async ({ page }) => {
  await login(page);
  await page.evaluate(() => localStorage.setItem('shuangjie_scores', JSON.stringify([
    { chapterId: 5, score: 20, completedAt: new Date().toISOString() },
  ])));
  await page.reload();
  await expect(page.locator('.experience-aux')).toContainText('得分 20');
  await page.getByRole('button', { name: '切换用户', exact: true }).click();
  await page.fill('#department', '换号回归' + Date.now());
  await page.fill('#name', '新用户');
  await page.getByRole('button', { name: '开始体验', exact: true }).click();
  await expect(page.locator('.experience-aux')).toContainText('得分 0');
  await expect(page.locator('.chapter-card').nth(1)).toHaveAttribute('aria-disabled', 'true');
  expect(await page.evaluate(() => localStorage.getItem('shuangjie_run_state'))).toBeNull();
});
