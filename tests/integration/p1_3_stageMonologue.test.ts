/**
 * p1_3_stageMonologue.test.ts —— P1-3 阶段内心独白接入（集成）
 *
 * 验证「接 loader → StoryRunner → toFrameViewModel → ChapterView 渲染」全链路在
 * P1-3 接入后：阶段独白按当前廉洁值投影对应档位，文案与 content 一字不改一致；
 * 其余 CP 不渲染独白；ChapterView 渲染出中性独白块；revealType=false 默认不染色。
 *
 * 2026-09-09 模块2：适配 v3.2 内容。
 *   ⚠️ v3.2 剧本重构后仅 CP5-1 携带 stageMonologue（v1.2 四锚点 CP2-1/CP2-6/CP3-4
 *   未随重构迁移），属内容缺口，待剧本侧补齐后恢复四锚点用例。
 *
 * 不修改 src/core/* 状态机 / 结局判定逻辑；仅读取 content/v3/chapters/*.json。
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadContent, checkContentInvariants } from '@content/loader';
import { StoryRunner } from '@core/storyRunner';
import { toFrameViewModel } from '@presentation/renderAdapter';
import { ChapterView } from '@presentation/ChapterView';
import type { FrameViewModel } from '@presentation/types';

const { chapters, rules } = loadContent();

/**
 * 跑通主链路，按 overrides 选选项（无 override 取首个可用），收集每步 FrameViewModel。
 * v3.2：默认「绿色优先」（全 A ≠ 清廉）；lowIntegrity=true 时默认「橙色优先」（压低廉洁值）。
 */
function collectFrames(
  overrides: Record<string, string> = {},
  lowIntegrity = false,
): FrameViewModel[] {
  const runner = new StoryRunner(chapters);
  let frame = toFrameViewModel(runner, chapters);
  const frames: FrameViewModel[] = [];
  const GUARD = 300;
  let steps = 0;
  while (!frame.endingSummary && frame.currentCP.id !== '' && steps++ < GUARD) {
    frames.push(frame);
    const cp = frame.currentCP;
    let pick = overrides[cp.id]
      ? cp.options.find((o) => o.id === overrides[cp.id] && !o.locked)?.id
      : undefined;
    if (!pick) {
      pick = lowIntegrity
        ? (cp.options.find((o) => o.type === 'orange' && !o.locked)?.id ??
          [...cp.options].reverse().find((o) => !o.locked)?.id)
        : (cp.options.find((o) => o.type === 'green' && !o.locked)?.id ??
          cp.options.find((o) => !o.locked)?.id);
    }
    if (!pick) throw new Error(`选择点 ${cp.id} 无可用选项（疑似死局）`);
    runner.choose(pick);
    frame = toFrameViewModel(runner, chapters);
  }
  return frames;
}

// v3.2 唯一锚点 CP5-1 的 verbatim clean 文案（与 content 一致）
const CLEAN_TEXT = {
  'CP5-1': '双节过完了，组织给了提醒，不是处分，是拉我一把。剩下的账，我得自己算清、理正。',
};

describe('P1-3 内容不变量与全章无死局（回归）', () => {
  it('内容不变量校验仍全部通过（新增 stageMonologue 字段未破坏既有链路）', () => {
    expect(checkContentInvariants(chapters, rules)).toEqual([]);
  });
});

describe('P1-3 锚点按廉洁值投影独白（全绿 → clean）', () => {
  const frames = collectFrames();
  const byId = new Map(frames.map((f) => [f.currentCP.id, f.currentCP]));

  it('CP5-1 投影为 clean 档且文案与 content 一致', () => {
    const cp = byId.get('CP5-1')!;
    expect(cp).toBeDefined();
    expect(cp.stageMonologue).toBeDefined();
    expect(cp.stageMonologue!.tier).toBe('clean');
    expect(cp.stageMonologue!.text).toBe(CLEAN_TEXT['CP5-1']);
  });

  it('无 stageMonologue 的 CP（如 CP2-1）不投影独白', () => {
    const cp21 = byId.get('CP2-1');
    expect(cp21).toBeDefined();
    expect(cp21!.stageMonologue).toBeUndefined();
  });
});

describe('P1-3 真实路径下独白随廉洁值变化（橙色优先 → CP5-1 非 clean）', () => {
  const frames = collectFrames({}, true);
  const cp51 = frames.find((f) => f.currentCP.id === 'CP5-1')!.currentCP;

  it('全妥协路径下 CP5-1 独白档位非 clean（证明投影随廉洁值变化）', () => {
    expect(cp51.stageMonologue).toBeDefined();
    expect(cp51.stageMonologue!.tier).not.toBe('clean');
  });
});

describe('P1-3 ChapterView 渲染中性独白块（revealType=false 默认不染色）', () => {
  const frames = collectFrames();
  const cp51 = frames.find((f) => f.currentCP.id === 'CP5-1')!.currentCP;

  it('渲染含 stage-monologue 容器 + 文案 + 中性标签，且无档位染色', () => {
    // 2026-09-14 多拍叙事：独白/选项在末拍才渲染；此处用单拍 narration 直接进入末拍
    const singleBeat = { ...cp51, narration: '单拍叙事。', detail: undefined };
    const html = renderToStaticMarkup(
      React.createElement(ChapterView, { cp: singleBeat, onChoose: () => {} }),
    );
    expect(html).toContain('stage-monologue');
    expect(html).toContain('内心独白'); // 中性标签
    // 渲染层对引号做 HTML 转义（&quot;），故比对转义后文本
    expect(html).toContain(CLEAN_TEXT['CP5-1'].replace(/"/g, '&quot;'));
    // 默认不染色：不挂载 .reveal-type，独白块不按三档语义色着色（无 data-type 染色 / 无 reveal-type）
    expect(html).not.toContain('reveal-type');
    // 独白文案不含结局代号（不剧透）
    expect(html).not.toContain('E1');
    expect(html).not.toContain('E6');
  });
});
