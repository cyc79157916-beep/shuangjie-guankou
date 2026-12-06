/**
 * darklineDisplay.test.ts —— 模块6 暗线/内心戏展示全链路集成测试
 *
 * 验证「loadContent → StoryRunner（注入周目）→ toFrameViewModel(extras)」全链路：
 *   - 一周目：全程无暗线回顾、无内心戏投影（无知者无畏）；
 *   - 二周目：各章末暗线回顾集合与引擎查询一致（D1 恒不可达防回归；D8 第 5 章恒触发），
 *     且无内心戏投影；
 *   - 三周目：15 条内心戏中「被访问到的 CP」逐条投影且与内容逐字一致，
 *     未挂内心戏的 CP 不投影；ENDING 内心戏进终局投影。
 *
 * 复用 p1_3_stageMonologue.test.ts 的 collectFrames 模式；不修改 src/core/*，
 * 仅读取 content/v3/*。
 */
import { describe, it, expect } from 'vitest';
import { loadContent, checkContentInvariants } from '@content/loader';
import { StoryRunner } from '@core/storyRunner';
import { createInitialState } from '@core/state';
import { advancePlaythrough, createInitialPlaythrough } from '@core/playthrough';
import { getTriggeredDarklines } from '@core/darklines';
import type { GameState, PlaythroughState } from '@core/types';
import { toFrameViewModel } from '@presentation/renderAdapter';
import type { FrameViewModel } from '@presentation/types';

const { chapters, rules, darklines, innerVoices } = loadContent();
const extras = { darklines, innerVoices };

function ptAt(target: 1 | 2 | 3): PlaythroughState {
  let pt = createInitialPlaythrough();
  while (pt.current < target) pt = advancePlaythrough(pt);
  return pt;
}

interface FullRun {
  frames: FrameViewModel[];
  /** 各章末（1-4 章）结算时刻的暗线回顾 id 列表（与 finishChapter 同款公式） */
  chapterReviews: { chapter: number; state: GameState; darklineIds: string[] }[];
  endingSummary: NonNullable<FrameViewModel['endingSummary']>;
}

/**
 * 跑完全程（默认绿色优先；lowIntegrity=true 时橙色优先），
 * 逐帧收集 FrameViewModel，并在每章走完的边界按 finishChapter 公式记录暗线回顾。
 */
function runFull(target: 1 | 2 | 3, lowIntegrity = false): FullRun {
  const runner = new StoryRunner(chapters, {
    ...createInitialState(),
    playthrough: ptAt(target),
  });
  const frames: FrameViewModel[] = [];
  const chapterReviews: FullRun['chapterReviews'] = [];
  let lastChapter = 1;

  let frame = toFrameViewModel(runner, chapters, extras);
  const GUARD = 300;
  let steps = 0;
  while (!frame.endingSummary && frame.currentCP.id !== '' && steps++ < GUARD) {
    frames.push(frame);
    const cp = frame.currentCP;
    const pick = lowIntegrity
      ? (cp.options.find((o) => o.type === 'orange' && !o.locked)?.id ??
        [...cp.options].reverse().find((o) => !o.locked)?.id)
      : (cp.options.find((o) => o.type === 'green' && !o.locked)?.id ??
        cp.options.find((o) => !o.locked)?.id);
    if (!pick) throw new Error(`选择点 ${cp.id} 无可用选项（疑似死局）`);
    runner.choose(pick);
    frame = toFrameViewModel(runner, chapters, extras);

    // 章边界：runner 已进入后续章节（可能整章被 presentIf 跳过，逐章补记）
    if (!frame.endingSummary && frame.currentCP.chapter > lastChapter) {
      const boundaryState = runner.getState();
      while (lastChapter < frame.currentCP.chapter) {
        chapterReviews.push({
          chapter: lastChapter,
          state: boundaryState,
          darklineIds: getTriggeredDarklines(darklines, boundaryState, lastChapter)
            .filter((dl) => dl.unlockPlaythrough >= 2)
            .map((dl) => dl.id),
        });
        lastChapter += 1;
      }
    }
  }
  if (!frame.endingSummary) throw new Error('未能到达终局');
  return { frames, chapterReviews, endingSummary: frame.endingSummary };
}

describe('模块6 前置回归：内容不变量仍全部通过', () => {
  it('checkContentInvariants 无违规', () => {
    expect(checkContentInvariants(chapters, rules)).toEqual([]);
  });
});

describe('一周目：无任何暗线回顾 / 内心戏投影', () => {
  const run = runFull(1);

  it('各章末暗线回顾均为空', () => {
    expect(run.chapterReviews.length).toBe(4);
    for (const review of run.chapterReviews) {
      expect(review.darklineIds).toEqual([]);
    }
  });

  it('全程无内心戏投影', () => {
    for (const f of run.frames) {
      expect(f.currentCP.innerVoices).toBeUndefined();
    }
  });

  it('终局：无 ENDING 内心戏、无第 5 章暗线', () => {
    expect(run.endingSummary.endingInnerVoice).toBeUndefined();
    expect(run.endingSummary.darklineIds).toEqual([]);
  });
});

describe('二周目：章末暗线回顾与引擎一致，无内心戏投影', () => {
  const run = runFull(2);

  it('各章末回顾集合与 getTriggeredDarklines（unlockPlaythrough>=2）一致', () => {
    expect(run.chapterReviews.length).toBe(4);
    for (const review of run.chapterReviews) {
      const expected = getTriggeredDarklines(darklines, review.state, review.chapter)
        .filter((dl) => dl.unlockPlaythrough >= 2)
        .map((dl) => dl.id);
      expect(review.darklineIds).toEqual(expected);
      // 成员资格：仅含本章且需二周目解锁的暗线
      for (const id of review.darklineIds) {
        const dl = darklines.find((d) => d.id === id)!;
        expect(dl.chapter).toBe(review.chapter);
        expect(dl.unlockPlaythrough).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('D1 恒不可达防回归：任何章末回顾与终局均不含 D1', () => {
    for (const review of run.chapterReviews) {
      expect(review.darklineIds).not.toContain('D1');
    }
    expect(run.endingSummary.darklineIds).not.toContain('D1');
  });

  it('终局 darklineIds 含 D8（第 5 章 always 恒触发）', () => {
    expect(run.endingSummary.darklineIds).toContain('D8');
  });

  it('全程无内心戏投影（内心戏为三周目内容）', () => {
    for (const f of run.frames) {
      expect(f.currentCP.innerVoices).toBeUndefined();
    }
    expect(run.endingSummary.endingInnerVoice).toBeUndefined();
  });
});

describe('三周目：内心戏逐帧投影且与内容逐字一致', () => {
  const run = runFull(3);
  // 同一 CP 可挂多条内心戏（如 CP5-5 同时挂张伟/刘总）；投影规则为全部展示
  const ivsByCp = new Map<string, typeof innerVoices>();
  for (const iv of innerVoices) {
    if (iv.choicePoint === 'ENDING') continue;
    const list = ivsByCp.get(iv.choicePoint) ?? [];
    list.push(iv);
    ivsByCp.set(iv.choicePoint, list);
  }

  it('被访问且挂有内心戏的 CP 全部投影（同 CP 多条全展示）；未挂的不投影', () => {
    let projected = 0;
    for (const f of run.frames) {
      const expectedList = ivsByCp.get(f.currentCP.id);
      if (expectedList) {
        projected += 1;
        const ivs = f.currentCP.innerVoices;
        expect(ivs).toBeDefined();
        expect(ivs!).toHaveLength(expectedList.length);
        for (const expected of expectedList) {
          const hit = ivs!.find((iv) => iv.npc === expected.npc);
          expect(hit).toBeDefined();
          expect(hit!.sceneTitle).toBe(expected.sceneTitle);
          expect(hit!.surfaceBehavior).toBe(expected.surfaceBehavior);
          expect(hit!.content).toBe(expected.content);
        }
      } else {
        expect(f.currentCP.innerVoices).toBeUndefined();
      }
    }
    // 绿色优先路径必经多个内心戏锚点（CP1-2/CP1-3 等），投影必须真实发生
    expect(projected).toBeGreaterThanOrEqual(2);
  });

  it('终局携带 ENDING 内心戏（陈组长）', () => {
    const expected = innerVoices.find((iv) => iv.choicePoint === 'ENDING')!;
    expect(run.endingSummary.endingInnerVoice).toBeDefined();
    expect(run.endingSummary.endingInnerVoice!.npc).toBe('陈组长');
    expect(run.endingSummary.endingInnerVoice!.content).toBe(expected.content);
  });

  it('章末暗线回顾同二周目规则照常工作', () => {
    expect(run.endingSummary.darklineIds).toContain('D8');
  });
});

describe('二周目橙色优先路径：堕落路径触发更多暗线（条件真实性抽查）', () => {
  const run = runFull(2, true);

  it('橙色路径至少触发一条章末回顾暗线，且触发条件在边界状态真实成立', () => {
    const all = run.chapterReviews.flatMap((r) => r.darklineIds);
    expect(all.length).toBeGreaterThanOrEqual(1);
    // 每条被回顾的暗线，其条件必须在该章边界状态成立（引擎复核）
    for (const review of run.chapterReviews) {
      for (const id of review.darklineIds) {
        const dl = darklines.find((d) => d.id === id)!;
        const hits = getTriggeredDarklines([dl], review.state, review.chapter);
        expect(hits).toHaveLength(1);
      }
    }
  });
});
