// @vitest-environment jsdom
/**
 * cross_chapter_carryover.test.ts —— 跨章状态接力一致性测试（模块3）
 *
 * 直接证明「路由模式跨章状态断裂」已修复：
 *   同一组确定性选择序列下，
 *     A. 单 StoryRunner 全程跑完 5 章（修复前的引擎口径，基准）
 *     B. 逐章拆分接力（每章新建 runner，经 runStateStore 序列化/反序列化 + buildCarriedState 重算）
 *   两条路径最终 GameState（choices/integrity/flags/relations）与结局判定必须完全一致。
 *
 * 另覆盖「章中断点续玩」：一章拆成两个会话（中途退出再回来），结果仍与全程一致。
 *
 * 选择策略与 tests/integration/s3_7_playable_link 一致：优先橙色（驱动 deepFall/规则 c/锁定），
 * 最大化跨章规则的触发面，使接力一致性具备实际区分度。
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { loadContent } from '@content/loader';
import { StoryRunner } from '@core/storyRunner';
import { judgeEnding } from '@core/endingJudge';
import { createInitialPlaythrough } from '@core/playthrough';
import { ABSENT_SENTINEL } from '@core/state';
import type { ChapterContent, GameState } from '@core/types';
import {
  buildCarriedState,
  clearRunState,
  loadRunState,
  saveRunState,
} from '../../src/utils/runStateStore';

/** 剥离缺席哨兵（两条路径都会对「整节未出现」的已过 CP 写入 ABSENT_SENTINEL，比对前剥离） */
function stripAbsent(choices: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(choices).filter(([, v]) => v !== ABSENT_SENTINEL));
}

/** 与 s3_7 一致的选择策略：优先橙色，否则第一个可用选项 */
function pickOption(runner: StoryRunner): string {
  const rv = runner.render();
  if (!rv) throw new Error('runner 已结束，无可渲染 CP');
  const target =
    rv.options.find((o) => o.option.type === 'orange' && o.available) ??
    rv.options.find((o) => o.available);
  if (!target) throw new Error(`CP ${rv.cp.id} 无可用选项（死局）`);
  return target.option.id;
}

/** 打完一章：推进到「进入下一章」或「终局」为止 */
function playChapter(runner: StoryRunner, chapterId: number): void {
  const GUARD = 100;
  let steps = 0;
  while (steps++ < GUARD) {
    if (runner.isFinished()) return;
    const cp = runner.current();
    if (!cp) return;
    if ((cp.chapter ?? 0) > chapterId) return; // 已接力进入下一章
    const result = runner.choose(pickOption(runner));
    if (!result.accepted) throw new Error(`选择被拒绝: ${result.reason}`);
  }
  throw new Error('playChapter 超出步数上限');
}

/** 单 runner 全程跑完（基准路径） */
function playFullRun(chapters: ChapterContent[]): GameState {
  const runner = new StoryRunner(chapters);
  const GUARD = 300;
  let steps = 0;
  while (!runner.isFinished() && steps++ < GUARD) {
    const result = runner.choose(pickOption(runner));
    if (!result.accepted) throw new Error(`选择被拒绝: ${result.reason}`);
  }
  if (!runner.isFinished()) throw new Error('全程路径未在步数上限内走完');
  return runner.getState();
}

/**
 * 逐章接力进入指定章节（与 useGame.initGame + ChapterPage 章末保存同口径）：
 *   buildCarriedState 重算接力状态 → 新建 runner → 打完本章 → 保存进行态
 */
function playChapterRelay(chapters: ChapterContent[], chapterId: number): GameState {
  const carried = buildCarriedState(
    chapters,
    chapterId,
    loadRunState(),
    createInitialPlaythrough(),
  );
  const runner = new StoryRunner(chapters, carried);
  playChapter(runner, chapterId);
  const nextCp = runner.current();
  saveRunState(runner.getState(), nextCp?.chapter ?? chapterId + 1, nextCp?.id ?? null);
  return runner.getState();
}

/** 断言两个最终状态等价（两条路径的 choices 均含缺席哨兵，剥离后比对） */
function expectSameFinalState(actual: GameState, expected: GameState): void {
  expect(stripAbsent(actual.choices)).toEqual(stripAbsent(expected.choices));
  expect(actual.integrity).toBe(expected.integrity);
  expect(actual.flags).toEqual(expected.flags);
  expect(actual.relations).toEqual(expected.relations);
  expect(actual.receivedCount).toBe(expected.receivedCount);
  expect(actual.deepFallCount).toBe(expected.deepFallCount);
  expect(judgeEnding(actual).endingId).toBe(judgeEnding(expected).endingId);
}

describe('跨章状态接力（模块3 断裂修复）', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('逐章拆分接力 ≡ 单 runner 全程（含经 localStorage 序列化往返）', () => {
    const { chapters } = loadContent();
    const fullState = playFullRun(chapters);

    clearRunState();
    let relayState: GameState | null = null;
    for (const ch of chapters.map((c) => c.chapter)) {
      relayState = playChapterRelay(chapters, ch);
    }

    expectSameFinalState(relayState!, fullState);
  });

  it('章中断点续玩：第三章拆成两个会话，结局仍与全程一致', () => {
    const { chapters } = loadContent();
    const fullState = playFullRun(chapters);

    clearRunState();
    // 第 1-2 章正常接力
    playChapterRelay(chapters, 1);
    playChapterRelay(chapters, 2);

    // 第 3 章上半场：只做一个选择即退出（模拟中途离开）
    {
      const carried = buildCarriedState(chapters, 3, loadRunState(), createInitialPlaythrough());
      const runner = new StoryRunner(chapters, carried);
      const result = runner.choose(pickOption(runner));
      if (!result.accepted) throw new Error(`选择被拒绝: ${result.reason}`);
      const cp = runner.current();
      saveRunState(runner.getState(), cp?.chapter ?? 3, cp?.id ?? null);
    }

    // 第 3 章下半场：回来时自动越过已做选择，从断点续玩
    const relayState = (() => {
      const s3 = playChapterRelay(chapters, 3);
      void s3;
      playChapterRelay(chapters, 4);
      return playChapterRelay(chapters, 5);
    })();

    expectSameFinalState(relayState, fullState);
  });

  it('重玩某一章：该章及之后的选择被丢弃，前章状态完整接力', () => {
    const { chapters } = loadContent();

    clearRunState();
    playChapterRelay(chapters, 1);
    const afterCh1 = loadRunState()!.state;

    playChapterRelay(chapters, 2);

    // 重玩第 2 章：应只保留第 1 章的选择（缺席哨兵剥离后比对）
    const carried = buildCarriedState(
      chapters,
      2,
      loadRunState(),
      createInitialPlaythrough(),
    );
    expect(stripAbsent(carried.choices)).toEqual(stripAbsent(afterCh1.choices));
    expect(carried.integrity).toBe(afterCh1.integrity);
    expect(carried.relations).toEqual(afterCh1.relations);
  });
});
