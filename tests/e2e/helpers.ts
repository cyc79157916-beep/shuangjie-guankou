/**
 * tests/e2e/helpers.ts —— e2e 公共助手（模块7）
 *
 * 提供：真实后端登录、章节过渡跳过、整章自动游玩（绿/橙路径）、周目状态注入。
 * 选择策略与集成测试 collectFrames 一致：优先目标档位，退化为任意未锁定选项。
 */
import { expect, type Page } from '@playwright/test';

let userSeq = 0;

/** 真实后端登录（每次用唯一部门/姓名，避免测试库互相污染） */
export async function login(page: Page): Promise<void> {
  userSeq += 1;
  const suffix = `${Date.now()}-${userSeq}`;
  await page.goto('/');
  await page.fill('#department', `e2e测试部${suffix}`);
  await page.fill('#name', `测试员${userSeq}`);
  await page.click('button:has-text("开始体验")');
  await expect(page.locator('.chapter-list')).toBeVisible();
}

/** 周目状态注入（在页面加载前写入 localStorage） */
export async function seedPlaythrough(
  page: Page,
  current: 1 | 2 | 3,
  extra: Record<string, unknown> = {},
): Promise<void> {
  const completed = current === 1 ? [] : current === 2 ? [1] : [1, 2];
  await page.addInitScript(
    ([pt, history]) => {
      localStorage.setItem('shuangjie_playthrough', JSON.stringify(pt));
      if (history) localStorage.setItem('shuangjie_ending_history', JSON.stringify(history));
    },
    [
      {
        current,
        completed,
        darkLinesUnlocked: current >= 2,
        innerVoiceUnlocked: current >= 3,
        assistMode: false,
        assistModeUsed: false,
        ...extra,
      },
      (extra.endingHistory as string[] | undefined) ?? null,
    ],
  );
}

/** 章节入场过渡：点击跳过（自动完成需 2s，点击更快）；等待退场动画卸载，避免遮挡后续点击 */
export async function skipTransition(page: Page): Promise<void> {
  const t = page.locator('.chapter-transition');
  if (await t.count()) {
    await t.click();
    await t.waitFor({ state: 'detached', timeout: 4_000 }).catch(() => {});
  }
}

/** 多拍叙事推进（2026-09-14）：点击字幕条直到末拍（选项区浮现）。
 *  竞态防护：先等字幕条挂载（CP 切换间隙 DOM 未渲染），点击失败容忍重试。 */
export async function advanceBeats(page: Page): Promise<void> {
  const nar = page.locator('.chapter-view__narration').first();
  await nar.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
  const cont = page.locator('.chapter-view__narration--continuable');
  for (let i = 0; i < 8 && (await cont.count()); i++) {
    await cont.first().click({ timeout: 2_000 }).catch(() => {});
    await page.waitForTimeout(150);
  }
}

/** 选一档位优先的未锁定选项 */
async function pickOption(page: Page, tier: 'green' | 'orange') {
  const preferred = page.locator(
    `button.option-card[data-type="${tier}"]:not([aria-disabled="true"])`,
  );
  if (await preferred.count()) return preferred.first();
  const any = page.locator('button.option-card:not([aria-disabled="true"])');
  return (await any.count()) ? any.first() : null;
}

/** 处理游玩中可能出现的弹层（酒驾转场 / D6 暗线弹层 / 后果时刻收拍） */
async function dismissOverlays(page: Page): Promise<void> {
  const dd = page.locator('.drunk-driving-overlay button:has-text("继续")');
  if (await dd.count()) await dd.click();
  const dl = page.locator('.darkline-overlay button:has-text("继续")');
  if (await dl.count()) await dl.click();
  // 后果时刻（2026-09-14）：选择后收拍，点击继续才推进
  const cons = page.locator('.consequence-beat');
  if (await cons.count()) await cons.click();
}

export interface ChapterRunInfo {
  sawDarklineHint: boolean;
  sawInnerVoice: boolean;
  /** 首次出现的内心戏气泡 outerHTML（供逐字断言；章末页面跳转后气泡已卸载） */
  innerVoiceHtml?: string;
  steps: number;
}

/**
 * 游玩一整章直至章末（结果页/终局页出现）。
 * 章末结算有 1.2s 延迟（ChapterPage.FINISH_DELAY_MS），轮询等待结果页出现。
 */
export async function playChapter(
  page: Page,
  tier: 'green' | 'orange',
  maxSteps = 60,
): Promise<ChapterRunInfo> {
  const info: ChapterRunInfo = { sawDarklineHint: false, sawInnerVoice: false, steps: 0 };
  for (let i = 0; i < maxSteps; i++) {
    await skipTransition(page);
    await dismissOverlays(page); // 后果时刻/弹层优先清掉（含上一选择遗留）
    await advanceBeats(page);
    // 章末判定：阶段小结卡 / 终局结局页出现即结束
    if (await page.locator('.result-card, .ending-view__title').count()) break;
    // 仍有后果时刻残留（选择后收拍）：清掉后重新评估，勿误判为章末
    if (await page.locator('.consequence-beat').count()) continue;
    if (await page.locator('.darkline-hint').count()) info.sawDarklineHint = true;
    const iv = page.locator('.inner-voice').first();
    if (await iv.count()) {
      info.sawInnerVoice = true;
      info.innerVoiceHtml ??= await iv.evaluate((el) => el.outerHTML);
    }

    const pick = await pickOption(page, tier);
    if (!pick) break;
    try {
      // 章末结算跳转瞬间旧选项会脱离 DOM（React 卸载），属正常竞态：短超时容忍
      await pick.click({ timeout: 3_000 });
    } catch {
      // 点击竞态失败时重新循环评估页面状态
    }
    info.steps += 1;
    await dismissOverlays(page);
    await page.waitForTimeout(300);
  }
  // 等章末结算跳转完成（1.2s 延迟 + 导航）
  await expect(page.locator('.result-card, .ending-view__title').first()).toBeVisible();
  return info;
}

/** 从首页进入指定章节（首页按完成进度锁定章节） */
export async function enterChapter(page: Page, chapter: number): Promise<void> {
  await page.locator('.chapter-card').nth(chapter - 1).click();
  // 竞态防护：等过渡页或字幕条任一挂载后再跳过过渡
  await page
    .locator('.chapter-transition, .chapter-view__narration')
    .first()
    .waitFor({ state: 'visible', timeout: 10_000 });
  await skipTransition(page);
  await advanceBeats(page);
  await expect(page.locator('button.option-card').first()).toBeVisible();
}

/** 阶段小结页「继续下一章」 */
export async function continueToNextChapter(page: Page): Promise<void> {
  await page.locator('.result-actions .btn-primary').click();
  await page.waitForTimeout(200);
}
