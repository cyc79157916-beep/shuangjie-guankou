/**
 * chapterView.test.ts —— CP 内多拍叙事（2026-09-14 沉浸感改造）
 *
 * 背景：试玩反馈"一个场景没说几句话就反复切换场景，有抽离感"。
 * 裁定：narration 按段落 + detail 逐拍推进（点击/回车/空格继续），
 * 末拍后独白/内心戏/暗线角标/选项才淡入。
 *
 * 覆盖：
 *   1. 多拍 CP 首拍：只渲染第一段 + 继续提示，选项与独白不渲染；
 *   2. 点击推进到末拍：全部段落 + detail 渲染，选项区出现；
 *   3. 单拍 CP（无 detail 单段）：选项直接渲染，无继续提示（与旧行为一致）；
 *   4. 键盘推进（Enter）与点击等效。
 *
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { ChapterView } from '@presentation/ChapterView';
import type { CurrentCP } from '@presentation/types';

// React 18 act 环境标记
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

function makeCP(overrides: Partial<CurrentCP> = {}): CurrentCP {
  return {
    id: 'CP1-1',
    chapter: 1,
    title: '测试选择点',
    narration: '第一段叙事。\n第二段叙事。\n第三段叙事。',
    detail: '补充细节段。',
    isNestedStep: false,
    options: [
      { id: 'A', type: 'green', text: '选项甲', locked: false, alwaysAvailable: false },
      { id: 'B', type: 'yellow', text: '选项乙', locked: false, alwaysAvailable: false },
    ],
    ...overrides,
  };
}

let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function render(cp: CurrentCP) {
  act(() => {
    root.render(React.createElement(ChapterView, { cp, onChoose: () => {} }));
  });
}

function clickNarration() {
  const el = container.querySelector('.chapter-view__narration') as HTMLElement;
  act(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

describe('多拍叙事', () => {
  it('首拍：仅渲染第一段 + 继续提示，选项与独白区不渲染', () => {
    render(makeCP({ stageMonologue: { tier: 'clean', text: '独白' } }));
    const text = container.textContent ?? '';
    expect(text).toContain('第一段叙事。');
    expect(text).not.toContain('第二段叙事。');
    expect(text).not.toContain('补充细节段。');
    expect(text).toContain('继续');
    expect(container.querySelector('.chapter-view__options')).toBeNull();
    expect(container.querySelector('.stage-monologue')).toBeNull();
  });

  it('点击推进三拍后：全部段落 + detail + 选项区渲染，继续提示消失', () => {
    render(makeCP());
    clickNarration();
    clickNarration();
    // 已到末拍（4 拍中的第 3 拍后还有 detail 一拍）
    expect(container.textContent).toContain('第三段叙事。');
    expect(container.querySelector('.chapter-view__options')).toBeNull();
    clickNarration();
    expect(container.textContent).toContain('补充细节段。');
    expect(container.querySelector('.chapter-view__options')).not.toBeNull();
    expect(container.textContent).toContain('选项甲');
    expect(container.textContent).not.toContain('继续');
  });

  it('末拍后再点击不越界（拍数稳定）', () => {
    render(makeCP());
    for (let i = 0; i < 6; i++) clickNarration();
    expect(container.querySelector('.chapter-view__options')).not.toBeNull();
  });

  it('单拍 CP：选项直接渲染，无继续提示', () => {
    render(makeCP({ narration: '只有一段。', detail: undefined }));
    expect(container.textContent).toContain('只有一段。');
    expect(container.textContent).not.toContain('继续');
    expect(container.querySelector('.chapter-view__options')).not.toBeNull();
  });

  it('Enter 键推进与点击等效', () => {
    render(makeCP());
    const el = container.querySelector('.chapter-view__narration') as HTMLElement;
    act(() => {
      el.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
      );
    });
    expect(container.textContent).toContain('第二段叙事。');
  });

  it('切换 CP 后拍数重置回首拍', () => {
    render(makeCP());
    clickNarration();
    clickNarration();
    clickNarration();
    expect(container.querySelector('.chapter-view__options')).not.toBeNull();
    render(makeCP({ id: 'CP1-2', narration: '新的一段。\n新的二段。' }));
    expect(container.textContent).toContain('新的一段。');
    expect(container.textContent).not.toContain('新的二段。');
    expect(container.querySelector('.chapter-view__options')).toBeNull();
  });
});
