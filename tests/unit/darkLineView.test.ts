/**
 * darkLineView.test.ts —— DarkLineView 暗线片段展示组件（模块6 单元测试）
 *
 * 覆盖：
 *   1. 四种视角标签映射（组织/妻子/钱芳/张伟）+ data-perspective 透出
 *   2. 标题/场景/正文渲染（正文与传入内容一字不改）
 *   3. 可访问性结构（role="note" + aria-label="暗线片段"）
 *   4. 默认不染色：无 reveal-type / 无语义色 class
 *
 * 不读 content/*.json（组件为纯展示，内容字段以夹具传入）。
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DarkLineView } from '../../src/components/DarkLineView';
import type { DarkLine } from '@core/types';

function render(perspective: DarkLine['perspective']): string {
  return renderToStaticMarkup(
    React.createElement(DarkLineView, {
      darkline: {
        title: '酒驾执法记录',
        perspective,
        scene: '交警执法记录仪',
        content: '【暗线·测试】\n第二行内容',
      },
    }),
  );
}

describe('DarkLineView 视角标签映射', () => {
  it.each([
    ['organization', '组织视角'],
    ['wife', '妻子视角'],
    ['qianfang', '钱芳视角'],
    ['zhangwei', '张伟视角'],
  ] as const)('%s → %s', (perspective, label) => {
    const html = render(perspective);
    expect(html).toContain(label);
    expect(html).toContain(`data-perspective="${perspective}"`);
  });
});

describe('DarkLineView 内容与可访问性', () => {
  const html = render('organization');

  it('渲染标题 / 场景 / 正文（逐字一致）', () => {
    expect(html).toContain('酒驾执法记录');
    expect(html).toContain('交警执法记录仪');
    expect(html).toContain('【暗线·测试】');
    expect(html).toContain('第二行内容');
  });

  it('可访问性：role=note + aria-label', () => {
    expect(html).toContain('role="note"');
    expect(html).toContain('aria-label="暗线片段"');
  });

  it('默认不染色（无 reveal-type / 无语义色 class）', () => {
    expect(html).not.toContain('reveal-type');
    expect(html).not.toContain('is-negative');
    expect(html).not.toContain('is-positive');
  });
});
