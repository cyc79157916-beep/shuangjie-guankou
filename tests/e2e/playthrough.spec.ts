/**
 * playthrough.spec.ts —— 多周目展示 e2e（模块6 验收标准的浏览器级复核）
 *
 * 一周目：无任何暗线/内心戏；
 * 二周目：章末「本章暗线回顾」+ 关键选择暗线角标 + D8 结局判定前展示；
 * 三周目：内心戏气泡（CP1-2/CP1-3 必经锚点）。
 */
import { test, expect } from '@playwright/test';
import { login, seedPlaythrough, enterChapter, playChapter } from './helpers';

test('一周目：第 1 章全程无暗线角标、无内心戏', async ({ page }) => {
  await login(page);
  await enterChapter(page, 1);
  const info = await playChapter(page, 'green');
  expect(info.sawDarklineHint).toBe(false);
  expect(info.sawInnerVoice).toBe(false);
});

test('二周目：橙色路径出现暗线角标，第 2 章末显示「本章暗线回顾」', async ({ page }) => {
  await seedPlaythrough(page, 2);
  await login(page);

  // 第 1 章橙色路径（积累收受/关系值）
  await enterChapter(page, 1);
  await playChapter(page, 'orange');
  await page.locator('.result-actions .btn-primary').click();
  await page.waitForTimeout(200);

  // 第 2 章橙色路径：章内应出现暗线角标，章末回顾含 D2/D3
  const info = await playChapter(page, 'orange');
  expect(info.sawDarklineHint).toBe(true);
  await page.getByText(/本章暗线回顾 ·/).click();
  await expect(page.locator('.darkline-review')).toBeVisible();
  await expect(page.locator('.darkline-view').first()).toBeVisible();
});

  test('三周目：第 1 章内心戏气泡出现（王雅芝/张伟），与表面行为对比展示', async ({ page }) => {
  await seedPlaythrough(page, 3);
  await login(page);
  await enterChapter(page, 1);
  const info = await playChapter(page, 'green');
  expect(info.sawInnerVoice).toBe(true);
  // 首章必经锚点：CP1-2 王雅芝、CP1-3 张伟的内心戏（「表面上/实际上」对比结构）。
  // 气泡在游玩帧内出现（章末页面已跳转卸载），断言游玩期间捕获的 HTML 快照。
  expect(info.innerVoiceHtml).toBeDefined();
  expect(info.innerVoiceHtml).toContain('内心戏');
  expect(info.innerVoiceHtml).toContain('表面上：');
  expect(info.innerVoiceHtml).toContain('实际上：');
});

test('二周目终局：D8 暗线回顾出现在结局视图之前（结局判定前展示）', async ({ page }) => {
  await seedPlaythrough(page, 2);
  await login(page);
  await enterChapter(page, 1);
  for (let ch = 1; ch <= 4; ch++) {
    await playChapter(page, 'green');
    await page.locator('.result-actions .btn-primary').click();
    await page.waitForTimeout(200);
  }
  await playChapter(page, 'green');
  await expect(page.locator('.ending-view__title')).toBeVisible();
  const evidence = page.getByRole('dialog', { name: '结局之前 · 证据汇总' });
  await expect(evidence).toBeVisible();
  await expect(evidence.locator('.darkline-review')).toBeVisible();
  await expect(evidence).toContainText('证据');
  await evidence.getByRole('button', { name: '查看结局' }).click();
  await expect(evidence).toHaveCount(0);
  await page.getByText('暗线证据回顾', { exact: true }).click();
  await expect(page.locator('.darkline-review')).toBeVisible();
});
