/**
 * innerVoiceProjection.test.ts —— 模块6 投影层单元测试（renderAdapter）
 *
 * 覆盖：
 *   1. toFrameViewModel 内心戏投影：三周目命中 CP 投影 innerVoice（与内容逐字一致）；
 *      一/二周目不投影；未命中 CP 不投影；extras 缺席时不投影（向后兼容）。
 *   2. buildEndingSummary：ENDING 内心戏（三周目）与第 5 章 darklineIds（二周目）
 *      按「本局 playthrough」投影。
 *   3. 辅助模式：state.playthrough.assistMode=true 时选项投影 showTier；
 *      OptionCard 渲染风险档文字徽章。
 *
 * 使用真实内容（loadContent）+ 真实 StoryRunner；不修改 src/core/*。
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadContent } from '@content/loader';
import { StoryRunner } from '@core/storyRunner';
import { createInitialState } from '@core/state';
import { createInitialPlaythrough, advancePlaythrough } from '@core/playthrough';
import type { GameState, PlaythroughState } from '@core/types';
import { mapOption, toFrameViewModel } from '@presentation/renderAdapter';
import { OptionCard } from '@presentation/OptionCard';

const { chapters, darklines, innerVoices } = loadContent();
const extras = { darklines, innerVoices };

function ptAt(target: 1 | 2 | 3): PlaythroughState {
  let pt = createInitialPlaythrough();
  while (pt.current < target) pt = advancePlaythrough(pt);
  return pt;
}

function makeRunner(target: 1 | 2 | 3, assistMode = false): StoryRunner {
  const state: GameState = {
    ...createInitialState(),
    playthrough: { ...ptAt(target), assistMode },
  };
  return new StoryRunner(chapters, state);
}

/** 绿色优先推进 runner 直至到达目标 CP（找不到则抛错） */
function driveTo(runner: StoryRunner, cpId: string) {
  const GUARD = 300;
  let steps = 0;
  let frame = toFrameViewModel(runner, chapters, extras);
  while (!frame.endingSummary && frame.currentCP.id !== cpId && steps++ < GUARD) {
    const pick =
      frame.currentCP.options.find((o) => o.type === 'green' && !o.locked)?.id ??
      frame.currentCP.options.find((o) => !o.locked)?.id;
    if (!pick) throw new Error(`选择点 ${frame.currentCP.id} 无可用选项`);
    runner.choose(pick);
    frame = toFrameViewModel(runner, chapters, extras);
  }
  if (frame.currentCP.id !== cpId) throw new Error(`未能到达 ${cpId}`);
  return frame;
}

describe('内心戏投影（toFrameViewModel + extras）', () => {
  it('三周目：CP1-3 投影张伟内心戏，与内容逐字一致', () => {
    const runner = makeRunner(3);
    const frame = driveTo(runner, 'CP1-3');
    const expected = innerVoices.find((iv) => iv.id === 'IV-ZW-CP1-3')!;
    const ivs = frame.currentCP.innerVoices;
    expect(ivs).toBeDefined();
    expect(ivs!.map((iv) => iv.npc)).toContain('张伟');
    const iv = ivs!.find((iv) => iv.npc === '张伟')!;
    expect(iv.sceneTitle).toBe(expected.sceneTitle);
    expect(iv.surfaceBehavior).toBe(expected.surfaceBehavior);
    expect(iv.content).toBe(expected.content);
  });

  it('三周目：CP5-5 同挂多条内心戏时全部投影（张伟 + 刘总）', () => {
    const runner = makeRunner(3);
    const frame = driveTo(runner, 'CP5-5');
    const expected = innerVoices.filter((iv) => iv.choicePoint === 'CP5-5');
    expect(expected.length).toBeGreaterThanOrEqual(2);
    const ivs = frame.currentCP.innerVoices ?? [];
    expect(ivs).toHaveLength(expected.length);
    for (const e of expected) {
      const hit = ivs.find((iv) => iv.npc === e.npc);
      expect(hit).toBeDefined();
      expect(hit!.content).toBe(e.content);
    }
  });

  it('三周目：无内心戏的 CP（如首个 CP）不投影', () => {
    const runner = makeRunner(3);
    const frame = toFrameViewModel(runner, chapters, extras);
    expect(innerVoices.some((iv) => iv.choicePoint === frame.currentCP.id)).toBe(false);
    expect(frame.currentCP.innerVoices).toBeUndefined();
  });

  it('一/二周目：同一 CP 不投影内心戏', () => {
    for (const target of [1, 2] as const) {
      const runner = makeRunner(target);
      const frame = driveTo(runner, 'CP1-3');
      expect(frame.currentCP.innerVoices).toBeUndefined();
    }
  });

  it('extras 缺席（旧调用方式）：三周目也不投影，向后兼容', () => {
    const runner = makeRunner(3);
    driveTo(runner, 'CP1-3');
    const legacy = toFrameViewModel(runner, chapters);
    expect(legacy.currentCP.innerVoices).toBeUndefined();
  });
});

describe('终局投影（buildEndingSummary 经 toFrameViewModel）', () => {
  function runFull(target: 1 | 2 | 3) {
    const runner = makeRunner(target);
    const GUARD = 300;
    let steps = 0;
    let frame = toFrameViewModel(runner, chapters, extras);
    while (!frame.endingSummary && steps++ < GUARD) {
      const pick =
        frame.currentCP.options.find((o) => o.type === 'green' && !o.locked)?.id ??
        frame.currentCP.options.find((o) => !o.locked)?.id;
      if (!pick) throw new Error(`选择点 ${frame.currentCP.id} 无可用选项`);
      runner.choose(pick);
      frame = toFrameViewModel(runner, chapters, extras);
    }
    if (!frame.endingSummary) throw new Error('未能到达终局');
    return frame.endingSummary;
  }

  it('三周目：携带 ENDING 内心戏（陈组长）且与内容逐字一致', () => {
    const summary = runFull(3);
    const expected = innerVoices.find((iv) => iv.choicePoint === 'ENDING')!;
    expect(summary.endingInnerVoice).toBeDefined();
    expect(summary.endingInnerVoice!.npc).toBe('陈组长');
    expect(summary.endingInnerVoice!.content).toBe(expected.content);
  });

  it('二周目：darklineIds 含 D8（第 5 章恒触发）且无 ENDING 内心戏', () => {
    const summary = runFull(2);
    expect(summary.darklineIds).toContain('D8');
    expect(summary.darklineIds).not.toContain('D1'); // D1 恒不可达防回归
    expect(summary.endingInnerVoice).toBeUndefined();
  });

  it('一周目：无 ENDING 内心戏、darklineIds 为空', () => {
    const summary = runFull(1);
    expect(summary.endingInnerVoice).toBeUndefined();
    expect(summary.darklineIds).toEqual([]);
  });
});

describe('辅助模式风险标注（showTier）', () => {
  const renderOption = {
    option: { id: 'o1', type: 'orange' as const, text: '测试选项' },
    available: true,
  };

  it('mapOption 第二参为 true 时投影 showTier，缺席/ false 时不投影', () => {
    expect(mapOption(renderOption, true).showTier).toBe(true);
    expect(mapOption(renderOption, false).showTier).toBeUndefined();
    expect(mapOption(renderOption).showTier).toBeUndefined();
  });

  it('assistMode 开启时 toFrameViewModel 的选项携带 showTier', () => {
    const runner = makeRunner(1, true);
    const frame = toFrameViewModel(runner, chapters, extras);
    expect(frame.currentCP.options.length).toBeGreaterThan(0);
    for (const o of frame.currentCP.options) {
      expect(o.showTier).toBe(true);
    }
  });

  it('OptionCard 渲染风险档文字徽章（不染色，仅文字）', () => {
    const html = renderToStaticMarkup(
      React.createElement(OptionCard, {
        id: 'o1',
        type: 'orange',
        text: '测试选项',
        locked: false,
        alwaysAvailable: false,
        showTier: true,
        onSelect: () => {},
      }),
    );
    expect(html).toContain('option-card__tier-badge');
    expect(html).toContain('风险：高危');
  });
});
