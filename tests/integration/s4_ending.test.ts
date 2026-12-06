/**
 * s4_ending.test.ts —— S4 结局判定 + EndingView 区分版着色 端到端冒烟（集成）
 *
 * 验证「接 loader → StoryRunner → toFrameViewModel → judgeEnding → EndingView 渲染」全链路：
 *   1. 主链路跑到 CP5-6 之后产出自顶向下 endingSummary，且 endingSummary.id === judgeEnding(state).endingId；
 *   2. 关键选择回顾 keyChoices 携带 type（三档），供 .reveal-type 区分着色消费；
 *   3. EndingView 默认不挂 .reveal-type（守美术圣经 §1.4 + 文策渊裁定 default=OFF），
 *      仅 revealType=true 时挂 .reveal-type 并按 data-type 着色；
 *   4. 酒驾一票否决 / 赌博 / 清廉三条路径分别落 E6 / E5 / E1。
 *
 * 不修改 src/core/* 状态机逻辑；仅驱动既有引擎 + 新增的 endingJudge 投影。
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadContent, checkContentInvariants } from '@content/loader';
import { StoryRunner } from '@core/storyRunner';
import { judgeEnding } from '@core/endingJudge';
import { toFrameViewModel } from '@presentation/renderAdapter';
import { EndingView } from '@presentation/EndingView';
import type { FrameViewModel } from '@presentation/types';

const { chapters, rules } = loadContent();

/**
 * 跑通主链路到结局。
 * @param overrides 指定某些 CP 选特定选项（如 { 'CP4-4': 'B' } 触发酒驾）
 * @returns 最终 FrameViewModel 与 runner
 */
function playThrough(overrides: Record<string, string> = {}): {
  frame: FrameViewModel;
  runner: StoryRunner;
} {
  const runner = new StoryRunner(chapters);
  let frame = toFrameViewModel(runner, chapters);
  const GUARD = 300;
  let steps = 0;

  while (!frame.endingSummary && frame.currentCP.id !== '' && steps++ < GUARD) {
    const cp = frame.currentCP;
    let pick = overrides[cp.id]
      ? cp.options.find((o) => o.id === overrides[cp.id] && !o.locked)?.id
      : undefined;
    if (!pick) {
      // v3.2：默认走「绿色优先」（全 A ≠ 清廉，如 CP4-2B.A 是软弱妥协）
      pick =
        cp.options.find((o) => o.type === 'green' && !o.locked)?.id ??
        cp.options.find((o) => !o.locked)?.id;
    }
    if (!pick) throw new Error(`选择点 ${cp.id} 无可用选项（疑似死局）`);

    runner.choose(pick);
    frame = toFrameViewModel(runner, chapters);
  }

  return { frame, runner };
}

describe('S4 结局判定 + EndingView 端到端冒烟', () => {
  it('内容不变量校验仍全部通过（未破坏既有链路）', () => {
    const violations = checkContentInvariants(chapters, rules);
    expect(violations, `内容不变量校验应全部通过：\n${violations.join('\n')}`).toEqual([]);
  });

  it('清廉路径：全程绿 → 主链路跑到结局，落 E1（平安）', () => {
    const { frame, runner } = playThrough();

    expect(frame.endingSummary, '剧情走完应产出 endingSummary').toBeDefined();
    expect(frame.endingSummary!.id).toBe('E1');

    // 与 judgeEnding 引擎判定一致
    const verdict = judgeEnding(runner.getState());
    expect(verdict.endingId).toBe('E1');
    expect(frame.endingSummary!.id).toBe(verdict.endingId);
    expect(frame.endingSummary!.title).toBeTruthy();
    expect(frame.endingSummary!.body).toBeTruthy();
  });

  it('结局回顾 keyChoices 携带三档 type（供 .reveal-type 消费）', () => {
    const { frame } = playThrough();
    const kcs = frame.endingSummary!.branchReview!.keyChoices;
    expect(kcs.length).toBeGreaterThan(0);
    for (const kc of kcs) {
      expect(['green', 'yellow', 'orange']).toContain(kc.type);
    }
    // 支线回顾 5 条
    expect(frame.endingSummary!.branchReview!.sideLines).toHaveLength(5);
  });

  it('酒驾一票否决：CP4-4 选 B → 强制 E6', () => {
    // CP4-1B 选 A 留下赴宴（默认绿优先会拒宴回家，酒桌链路整节不出现）
    const { frame, runner } = playThrough({ 'CP4-1B': 'A', 'CP4-4': 'B' });
    expect(frame.endingSummary!.id).toBe('E6');
    expect(judgeEnding(runner.getState()).endingId).toBe('E6');
  });

  it('赌博路径：CP4-3 选 C → 落 E4（v3.1 矩阵：gambling 封顶 E4）', () => {
    const { frame, runner } = playThrough({ 'CP4-1B': 'A', 'CP4-3': 'C' });
    expect(frame.endingSummary!.id).toBe('E4');
    expect(judgeEnding(runner.getState()).endingId).toBe('E4');
  });

  it('EndingView 默认不挂 .reveal-type（守 default=OFF 铁律）', () => {
    const { frame } = playThrough();
    const summary = frame.endingSummary!;
    const html = renderToStaticMarkup(React.createElement(EndingView, { summary, onRestart: () => {} }));

    expect(html).toContain(summary.title);
    expect(html).toContain('ending-view__choice');
    // 选项始终携带 data-type（开关能力已接通）……
    expect(html).toContain('data-type');
    // ……但默认不挂载 .reveal-type 类（不染色）
    expect(html).not.toContain('reveal-type');
  });

  it('EndingView revealType=true 时挂 .reveal-type 并按 data-type 着色', () => {
    const { frame } = playThrough();
    const summary = frame.endingSummary!;
    const html = renderToStaticMarkup(
      React.createElement(EndingView, { summary, onRestart: () => {}, revealType: true }),
    );

    expect(html).toContain('ending-view reveal-type');
    expect(html).toContain('data-type');
  });
});
