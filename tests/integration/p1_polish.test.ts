/**
 * p1_polish.test.ts —— P1-1 / P1-2 抛光回归（集成）
 *
 * 验证「接 loader → StoryRunner → toFrameViewModel → EndingView 渲染」全链路在
 * P1 打磨后：结局总结四板块（风险曲线/因果链/法规对照/反思）数据齐备且渲染存在；
 * 酒驾即时反馈转场的触发条件（drunkDriving 标志首置位）成立。
 *
 * 不修改 src/core/* 状态机 / 结局判定逻辑；不读改 content/*.json。
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadContent, checkContentInvariants } from '@content/loader';
import { StoryRunner } from '@core/storyRunner';
import { toFrameViewModel } from '@presentation/renderAdapter';
import { EndingView } from '@presentation/EndingView';
import { isDrunkDrivingTriggered } from '@presentation/DrunkDrivingTransition';
import type { FrameViewModel } from '@presentation/types';

const { chapters, rules } = loadContent();

/** 跑通主链路到结局（同 s4_ending.test.ts 的 playThrough） */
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

describe('P1-2 结局总结四板块（数据 + 渲染）', () => {
  it('内容不变量校验仍全部通过（未破坏既有链路）', () => {
    expect(checkContentInvariants(chapters, rules)).toEqual([]);
  });

  it('赌博路径（CP4-3 选 C）：buildEndingSummary 产出风险曲线/因果链/法规对照/反思', () => {
    // CP4-1B 选 A 留下赴宴（默认绿优先会拒宴回家，酒桌链路整节不出现）
    const { frame, runner } = playThrough({ 'CP4-1B': 'A', 'CP4-3': 'C' });
    const summary = frame.endingSummary!;
    const state = runner.getState();

    expect(summary.id).toBe('E4');

    // ① 风险曲线：起点 50（v3.1 口径），长度≥2，终点等于最终廉洁值
    const track = summary.integrityTrack!;
    expect(track.length).toBeGreaterThanOrEqual(2);
    expect(track[0].integrity).toBe(50);
    expect(track[track.length - 1].integrity).toBe(state.integrity);

    // ② 因果链：CP4-3 的关键选择携带 gambling 标志
    const cp43 = summary.branchReview!.keyChoices.find((kc) => kc.cpId === 'CP4-3');
    expect(cp43).toBeDefined();
    expect(cp43!.flags).toContain('gambling');

    // 赌博违法的党纪责任适用现行《条例》第30条，旧第94条引用已纠正。
    expect(summary.branchReview!.regulationRefs).toContain('R-DS-30');
    const r94 = summary.branchReview!.regulationEntries!.find((e) => e.id === 'R-DS-30');
    expect(r94).toBeDefined();
    expect(r94!.article).toBe('第30条');
    expect(r94!.name).toContain('纪律处分条例');

    // ④ 反思文案：由数据驱动生成且非空
    expect(summary.reflection).toBeTruthy();
    expect(summary.reflection).toContain('第一次失守');
  });

  it('EndingView 渲染四板块字段存在（且默认不染色）', () => {
    const { frame } = playThrough({ 'CP4-1B': 'A', 'CP4-3': 'C' });
    const html = renderToStaticMarkup(
      React.createElement(EndingView, { summary: frame.endingSummary!, onRestart: () => {} }),
    );

    // 四板块容器
    expect(html).toContain('ending-view__risk');
    expect(html).toContain('ending-view__causality');
    expect(html).toContain('ending-view__regulation');
    expect(html).toContain('ending-view__reflection');

    // 风险曲线 SVG + 起止说明（v3.1 口径：起始 50）
    expect(html).toContain('aria-label="廉洁值风险曲线');
    expect(html).toContain('起始 50');
    // 法规对照卡片含条款条目名称
    expect(html).toContain('第30条');
    // 反思文案
    expect(html).toContain('第一次失守');
    // 重新开始按钮仍在
    expect(html).toContain('重新开始');

    // revealType=false 默认：不挂载 .reveal-type（守 default=OFF 铁律）
    expect(html).not.toContain('reveal-type');
  });

  it('全程克制路径（全绿）：仍产出风险曲线与反思，且未触发标志的选择不进因果链', () => {
    const { frame, runner } = playThrough();
    const summary = frame.endingSummary!;
    expect(summary.id).toBe('E1');
    expect(summary.integrityTrack!.length).toBeGreaterThanOrEqual(2);
    expect(summary.integrityTrack![summary.integrityTrack!.length - 1].integrity).toBe(
      runner.getState().integrity,
    );
    // 全绿路径：无 flagged 关键选择 → 因果链展示中性提示
    const flagged = summary.branchReview!.keyChoices.filter((kc) => kc.flags && kc.flags.length > 0);
    expect(flagged).toHaveLength(0);
    expect(summary.reflection).toContain('守住底线');
  });
});

describe('P1-1 酒驾即时反馈转场触发条件', () => {
  it('CP4-4 选 B：drunkDriving 标志由 false→true，触发判定成立', () => {
    const runner = new StoryRunner(chapters);
    let frame = toFrameViewModel(runner, chapters);
    const GUARD = 300;
    let steps = 0;
    let triggered = false;
    while (!frame.endingSummary && frame.currentCP.id !== '' && steps++ < GUARD) {
      const cp = frame.currentCP;
      const prevDrunk = runner.getState().flags.drunkDriving;
      let pick = cp.id === 'CP4-4' ? 'B' : undefined;
      if (!pick) {
        pick =
          cp.options.find((o) => o.id === 'A' && !o.locked)?.id ??
          cp.options.find((o) => !o.locked)?.id;
      }
      if (!pick) throw new Error(`选择点 ${cp.id} 无可用选项（疑似死局）`);
      runner.choose(pick);
      const nextDrunk = runner.getState().flags.drunkDriving;
      if (isDrunkDrivingTriggered(prevDrunk, nextDrunk)) triggered = true;
      frame = toFrameViewModel(runner, chapters);
    }
    expect(triggered).toBe(true);
    expect(runner.getState().flags.drunkDriving).toBe(true);
    expect(frame.endingSummary!.id).toBe('E6');
  });

  it('非酒驾路径（全绿）不触发酒驾转场', () => {
    const runner = new StoryRunner(chapters);
    let frame = toFrameViewModel(runner, chapters);
    const GUARD = 300;
    let steps = 0;
    let triggered = false;
    while (!frame.endingSummary && frame.currentCP.id !== '' && steps++ < GUARD) {
      const cp = frame.currentCP;
      const prevDrunk = runner.getState().flags.drunkDriving;
      const pick =
        cp.options.find((o) => o.type === 'green' && !o.locked)?.id ??
        cp.options.find((o) => !o.locked)?.id;
      if (!pick) throw new Error(`选择点 ${cp.id} 无可用选项（疑似死局）`);
      runner.choose(pick);
      const nextDrunk = runner.getState().flags.drunkDriving;
      if (isDrunkDrivingTriggered(prevDrunk, nextDrunk)) triggered = true;
      frame = toFrameViewModel(runner, chapters);
    }
    expect(triggered).toBe(false);
  });
});
