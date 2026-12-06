/**
 * innerVoiceView.test.ts —— InnerVoiceView NPC 内心戏气泡组件（模块6 单元测试）
 *
 * 覆盖：
 *   1. 表面行为 vs 真实想法的对比渲染（「表面上：」「实际上：」标签 + 逐字文案）
 *   2. NPC 名 / 场景标题渲染
 *   3. 可访问性结构（role="note" + aria-label 含 NPC 名）
 *   4. 默认不染色
 *
 * 不读 content/*.json（组件为纯展示，投影数据以夹具传入）。
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { InnerVoiceView } from '../../src/components/InnerVoiceView';

const html = renderToStaticMarkup(
  React.createElement(InnerVoiceView, {
    innerVoice: {
      npc: '张伟',
      sceneTitle: '张伟的『请教』',
      surfaceBehavior: '『就是看看，不用改。』',
      content: '【张伟内心】：人情这东西，比合同还管用。',
    },
  }),
);

describe('InnerVoiceView 内心戏气泡', () => {
  it('渲染 NPC 名与场景标题', () => {
    expect(html).toContain('张伟');
    expect(html).toContain('内心戏');
    expect(html).toContain('张伟的『请教』');
  });

  it('渲染表面/实际对比（逐字一致）', () => {
    expect(html).toContain('表面上：');
    expect(html).toContain('实际上：');
    expect(html).toContain('『就是看看，不用改。』');
    expect(html).toContain('【张伟内心】：人情这东西，比合同还管用。');
  });

  it('可访问性：role=note + aria-label 含 NPC 名', () => {
    expect(html).toContain('role="note"');
    expect(html).toContain('aria-label="张伟的内心戏"');
  });

  it('默认不染色（无 reveal-type / 无语义色 class）', () => {
    expect(html).not.toContain('reveal-type');
    expect(html).not.toContain('is-negative');
    expect(html).not.toContain('is-positive');
  });
});
