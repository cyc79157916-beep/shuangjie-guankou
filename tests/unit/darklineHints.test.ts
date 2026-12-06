/**
 * darklineHints.test.ts —— 模块6 二周目「关键选择时暗线提示」角标（单元 + 集成）
 *
 * 剧本/设计依据：《周目系统与成就系统-修订版》§1.2「关键选择时显示暗线提示」。
 * 展示规则（确定性、零新增文案，角标透出已审定的暗线标题）：
 *   - 仅二周目及以上（unlockPlaythrough>=2 的暗线条目；一周目无知者无畏无提示）；
 *   - 仅当前章暗线、且触发条件在「该选择点时刻」已成立；
 *   - 排除 D6（unlockPlaythrough=1，当场已完整展示）与 D8（always 恒真，定于结局判定前展示）。
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadContent } from '@content/loader';
import { StoryRunner } from '@core/storyRunner';
import { createInitialState } from '@core/state';
import { advancePlaythrough, createInitialPlaythrough } from '@core/playthrough';
import { getTriggeredDarklines } from '@core/darklines';
import type { PlaythroughState } from '@core/types';
import { toFrameViewModel } from '@presentation/renderAdapter';
import { ChapterView } from '@presentation/ChapterView';
import type { FrameViewModel } from '@presentation/types';

const { chapters, darklines, innerVoices } = loadContent();
const extras = { darklines, innerVoices };

function ptAt(target: 1 | 2 | 3): PlaythroughState {
  let pt = createInitialPlaythrough();
  while (pt.current < target) pt = advancePlaythrough(pt);
  return pt;
}

/** 橙色优先（堕落路径，最快抬高 relations/计数）跑完全程，收集全部帧 */
function collectFrames(target: 1 | 2 | 3): FrameViewModel[] {
  const runner = new StoryRunner(chapters, {
    ...createInitialState(),
    playthrough: ptAt(target),
  });
  const frames: FrameViewModel[] = [];
  let frame = toFrameViewModel(runner, chapters, extras);
  const GUARD = 300;
  let steps = 0;
  while (!frame.endingSummary && frame.currentCP.id !== '' && steps++ < GUARD) {
    frames.push(frame);
    const cp = frame.currentCP;
    const pick =
      cp.options.find((o) => o.type === 'orange' && !o.locked)?.id ??
      cp.options.find((o) => o.type === 'yellow' && !o.locked)?.id ??
      [...cp.options].reverse().find((o) => !o.locked)?.id;
    if (!pick) throw new Error(`选择点 ${cp.id} 无可用选项`);
    runner.choose(pick);
    frame = toFrameViewModel(runner, chapters, extras);
  }
  return frames;
}

/** 帧对应的角标期望集（与投影同一规则独立复算）：本章 + pt>=2 条目 + 条件成立 + 非 always */
function expectedHints(target: 1 | 2 | 3): Map<string, string[]> {
  // 重跑一遍并在每帧独立复算（不读帧内投影，避免同义反复）
  const runner = new StoryRunner(chapters, {
    ...createInitialState(),
    playthrough: ptAt(target),
  });
  const map = new Map<string, string[]>();
  let frame = toFrameViewModel(runner, chapters, extras);
  const GUARD = 300;
  let steps = 0;
  while (!frame.endingSummary && frame.currentCP.id !== '' && steps < GUARD) {
    const state = runner.getState();
    const ids = getTriggeredDarklines(darklines, state, frame.currentCP.chapter)
      .filter((dl) => dl.unlockPlaythrough >= 2 && dl.condition.key !== 'always')
      .map((dl) => dl.id);
    map.set(`${steps}:${frame.currentCP.id}`, ids);
    steps += 1;
    const cp = frame.currentCP;
    const pick =
      cp.options.find((o) => o.type === 'orange' && !o.locked)?.id ??
      cp.options.find((o) => o.type === 'yellow' && !o.locked)?.id ??
      [...cp.options].reverse().find((o) => !o.locked)?.id;
    runner.choose(pick!);
    frame = toFrameViewModel(runner, chapters, extras);
  }
  return map;
}

describe('暗线提示角标：周目门槛', () => {
  it('一周目：堕落路径全程无任何角标（无知者无畏）', () => {
    for (const f of collectFrames(1)) {
      expect(f.currentCP.darklineHints).toBeUndefined();
    }
  });

  it('二周目：extras 缺席（旧调用）不投影，向后兼容', () => {
    const runner = new StoryRunner(chapters, {
      ...createInitialState(),
      playthrough: ptAt(2),
    });
    const legacy = toFrameViewModel(runner, chapters);
    expect(legacy.currentCP.darklineHints).toBeUndefined();
  });
});

describe('暗线提示角标：规则一致性（二周目堕落路径逐帧复核）', () => {
  it('每帧角标集与「本章 + pt>=2 + 条件成立 + 非 always」独立复算一致，且确有角标出现', () => {
    const frames = collectFrames(2);
    const expected = expectedHints(2);
    let appeared = 0;
    frames.forEach((f, i) => {
      const want = expected.get(`${i}:${f.currentCP.id}`) ?? [];
      const got = (f.currentCP.darklineHints ?? []).map((h) => h.id);
      expect(got).toEqual(want);
      if (got.length > 0) appeared += 1;
      // 角标永不包含 D6/D8
      expect(got).not.toContain('D6');
      expect(got).not.toContain('D8');
    });
    // 堕落路径下，中后段章节的关键选择必须真实出现角标（D2/D3/D4/D5/D7 之一）
    expect(appeared).toBeGreaterThanOrEqual(1);
    const allIds = frames.flatMap((f) => (f.currentCP.darklineHints ?? []).map((h) => h.id));
    console.log('  二周目堕落路径角标命中:', [...new Set(allIds)].join(', '));
  });

  it('角标透出的是审定标题（与内容层 title 逐字一致）', () => {
    const frames = collectFrames(2);
    const withHints = frames.find((f) => (f.currentCP.darklineHints ?? []).length > 0);
    expect(withHints).toBeDefined();
    for (const h of withHints!.currentCP.darklineHints!) {
      const dl = darklines.find((d) => d.id === h.id)!;
      expect(h.title).toBe(dl.title);
    }
  });
});

describe('暗线提示角标：ChapterView 渲染', () => {
  it('渲染中性角标（role=note + 「暗线 · 标题」），默认不染色', () => {
    const frames = collectFrames(2);
    const withHints = frames.find((f) => (f.currentCP.darklineHints ?? []).length > 0)!;
    // 2026-09-14 多拍叙事：暗线角标/选项在末拍才渲染；此处用单拍 narration 直接进入末拍
    const singleBeat = { ...withHints.currentCP, narration: '单拍叙事。', detail: undefined };
    const html = renderToStaticMarkup(
      React.createElement(ChapterView, { cp: singleBeat, onChoose: () => {} }),
    );
    expect(html).toContain('darkline-hint');
    expect(html).toContain('aria-label="暗线提示"');
    expect(html).toContain(`暗线 · ${withHints.currentCP.darklineHints![0].title}`);
    expect(html).not.toContain('reveal-type');
  });
});
