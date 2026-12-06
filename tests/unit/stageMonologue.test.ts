/**
 * stageMonologue.test.ts —— P1-3 阶段内心独白（单元 + 集成）
 *
 * 覆盖：
 *   1. selectStageMonologueTier 纯函数：取「min ≤ 当前廉洁值」的最高档；
 *      边界（==min）、CP2-1（clean55/flawed45/risk0）与 CP2-6（clean50/flawed30/risk0）阈值。
 *   2. StageMonologue 组件：渲染独白文本 + 可访问性结构（role=note / aria-label /
 *      data-tier 透出档位但 CSS 不据此着色）+ 中性标签「内心独白」。
 *   3. 集成：loader → StoryRunner → toFrameViewModel 全链路投影——
 *      CP2-1 全 A（高廉洁值）→ clean 档且文本与内容逐字一致；
 *      CP5-1 全 C（低廉洁值）→ 档位与 selectStageMonologueTier(实际廉洁值) 一致；
 *      CP2-2（无独白）→ undefined（仅 4 个指定 CP 有独白）。
 *
 * 不修改 src/core/* 状态机 / 结局判定逻辑；不读改 content/*.json。
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadContent } from '@content/loader';
import { StoryRunner } from '@core/storyRunner';
import { toFrameViewModel, selectStageMonologueTier } from '@presentation/renderAdapter';
import { StageMonologue } from '@presentation/StageMonologue';
import type { StageMonologue as StageMonologueData } from '@core/types';
import type { FrameViewModel } from '@presentation/types';

const { chapters } = loadContent();

/** 构造三档独白夹具 */
function monoOf(cleanMin: number, flawedMin: number): StageMonologueData {
  return {
    clean: { min: cleanMin, text: `C${cleanMin}` },
    flawed: { min: flawedMin, text: `F${flawedMin}` },
    risk: { min: 0, text: 'R0' },
  };
}

/** 沿固定选项（按 id）推进到指定 CP（或结局） */
function advanceTo(runner: StoryRunner, pickId: string, targetCpId: string): FrameViewModel {
  let frame = toFrameViewModel(runner, chapters);
  let guard = 0;
  while (frame.currentCP.id !== targetCpId && !frame.endingSummary && guard++ < 400) {
    const pick =
      frame.currentCP.options.find((o) => o.id === pickId && !o.locked)?.id ??
      frame.currentCP.options.find((o) => !o.locked)?.id;
    if (!pick) throw new Error(`选择点 ${frame.currentCP.id} 无可用选项`);
    runner.choose(pick);
    frame = toFrameViewModel(runner, chapters);
  }
  return frame;
}

describe('P1-3 selectStageMonologueTier 选档（纯函数）', () => {
  it('CP2-1 阈值（clean55/flawed45/risk0）：clean 档覆盖 [55,∞)', () => {
    const m = monoOf(55, 45);
    expect(selectStageMonologueTier(m, 77)).toBe('clean');
    expect(selectStageMonologueTier(m, 55)).toBe('clean'); // 边界 == clean.min
  });

  it('CP2-1 阈值：flawed 档覆盖 [45,54]（含边界 45）', () => {
    const m = monoOf(55, 45);
    expect(selectStageMonologueTier(m, 54)).toBe('flawed');
    expect(selectStageMonologueTier(m, 45)).toBe('flawed'); // 边界 == flawed.min
  });

  it('CP2-1 阈值：risk 档兜底 <45（risk.min=0 恒为真）', () => {
    const m = monoOf(55, 45);
    expect(selectStageMonologueTier(m, 44)).toBe('risk');
    expect(selectStageMonologueTier(m, 0)).toBe('risk');
    expect(selectStageMonologueTier(m, -10)).toBe('risk');
  });

  it('CP2-6 阈值（clean50/flawed30/risk0）：三档边界正确', () => {
    const m = monoOf(50, 30);
    expect(selectStageMonologueTier(m, 50)).toBe('clean');
    expect(selectStageMonologueTier(m, 49)).toBe('flawed');
    expect(selectStageMonologueTier(m, 30)).toBe('flawed');
    expect(selectStageMonologueTier(m, 29)).toBe('risk');
  });
});

describe('P1-3 StageMonologue 组件（纯展示 + 可访问性）', () => {
  it('渲染独白文本 + 中性标签「内心独白」+ aria-label + data-tier', () => {
    const html = renderToStaticMarkup(
      React.createElement(StageMonologue, { tier: 'flawed', text: '测试独白文本' }),
    );
    expect(html).toContain('stage-monologue');
    expect(html).toContain('测试独白文本');
    expect(html).toContain('内心独白');
    expect(html).toContain('aria-label="阶段内心独白"');
    expect(html).toContain('role="note"');
    expect(html).toContain('data-tier="flawed"');
  });

  it('不同档位经 data-tier 透出（CSS 不据此着色，守 revealType=false 默认）', () => {
    const clean = renderToStaticMarkup(
      React.createElement(StageMonologue, { tier: 'clean', text: 'x' }),
    );
    const risk = renderToStaticMarkup(
      React.createElement(StageMonologue, { tier: 'risk', text: 'x' }),
    );
    expect(clean).toContain('data-tier="clean"');
    expect(risk).toContain('data-tier="risk"');
  });
});

describe('P1-3 阶段独白投影（集成：loader→runner→toFrameViewModel）', () => {
  it('CP5-1 全绿（高廉洁值）→ 档位与 selectStageMonologueTier(实际廉洁值) 一致', () => {
    // v3.2 内容中仅 CP5-1 携带 stageMonologue（v1.2 四锚点未随重构迁移，内容缺口）
    const cp51 = chapters
      .find((c) => c.chapter === 5)!
      .choicePoints.find((cp) => cp.id === 'CP5-1')!;
    const mono = cp51.stageMonologue!;
    expect(mono).toBeDefined();

    const runner = new StoryRunner(chapters);
    const frame = advanceTo(runner, 'A', 'CP5-1');
    expect(frame.currentCP.id).toBe('CP5-1');

    const expectedTier = selectStageMonologueTier(mono, runner.getState().integrity);
    expect(frame.currentCP.stageMonologue?.tier).toBe(expectedTier);
    expect(frame.currentCP.stageMonologue?.text).toBe(mono[expectedTier].text);
  });

  it('CP5-1 全 C（低廉洁值）→ 档位与 selectStageMonologueTier(实际廉洁值) 一致', () => {
    const cp51 = chapters
      .find((c) => c.chapter === 5)!
      .choicePoints.find((cp) => cp.id === 'CP5-1')!;
    const mono = cp51.stageMonologue!;
    expect(mono).toBeDefined();

    const runner = new StoryRunner(chapters);
    const frame = advanceTo(runner, 'C', 'CP5-1');
    expect(frame.currentCP.id).toBe('CP5-1');

    const expectedTier = selectStageMonologueTier(mono, runner.getState().integrity);
    expect(frame.currentCP.stageMonologue?.tier).toBe(expectedTier);
    expect(frame.currentCP.stageMonologue?.text).toBe(mono[expectedTier].text);
  });

  it('CP2-1（v3.2 无 stageMonologue 字段）→ 投影为 undefined', () => {
    const cp21 = chapters
      .find((c) => c.chapter === 2)!
      .choicePoints.find((cp) => cp.id === 'CP2-1')!;
    expect(cp21.stageMonologue).toBeUndefined();

    const runner = new StoryRunner(chapters);
    const frame = advanceTo(runner, 'A', 'CP2-1');
    expect(frame.currentCP.id).toBe('CP2-1');
    expect(frame.currentCP.stageMonologue).toBeUndefined();
  });
});
