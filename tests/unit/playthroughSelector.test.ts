/**
 * playthroughSelector.test.ts —— PlaythroughSelector 周目状态卡（模块6 单元测试）
 *
 * 覆盖：
 *   1. 一/二/三周目：徽章 + 描述文案（来自 core/playthrough，单一事实来源）+ 解锁标签
 *   2. 辅助模式三态：不可开启（无按钮 + 引导提示）/ 可开启（按钮出现）/ 已开启（徽章）
 *
 * 组件经 playthroughStore 读 localStorage，本测试以 globalThis.localStorage 桩注入
 * 周目状态与结局历史（node 环境无真实 localStorage，storage 层 try/catch 会兜底为默认态）。
 */
import { describe, it, expect, afterEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PlaythroughSelector } from '../../src/components/PlaythroughSelector';
import { advancePlaythrough, createInitialPlaythrough } from '@core/playthrough';
import type { PlaythroughState } from '@core/types';

// ---- localStorage 桩 ------------------------------------------------------------

const originalLs = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

function stubLocalStorage(map: Record<string, string>): void {
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => (k in map ? map[k] : null),
      setItem: (k: string, v: string) => {
        map[k] = String(v);
      },
      removeItem: (k: string) => {
        delete map[k];
      },
    },
    configurable: true,
    writable: true,
  });
}

afterEach(() => {
  if (originalLs) {
    Object.defineProperty(globalThis, 'localStorage', originalLs);
  } else {
    delete (globalThis as Record<string, unknown>).localStorage;
  }
});

function ptAt(target: 1 | 2 | 3): PlaythroughState {
  let pt = createInitialPlaythrough();
  while (pt.current < target) pt = advancePlaythrough(pt);
  return pt;
}

function renderWith(map: Record<string, string>): string {
  stubLocalStorage(map);
  return renderToStaticMarkup(React.createElement(PlaythroughSelector));
}

// ---- 周目展示 -------------------------------------------------------------------

describe('PlaythroughSelector 周目展示', () => {
  it('一周目：徽章 + 描述 + 无解锁标签 + 引导提示', () => {
    const html = renderWith({});
    expect(html).toContain('第一周目');
    expect(html).toContain('一周目：正常游玩');
    expect(html).not.toContain('暗线片段');
    expect(html).not.toContain('NPC内心戏');
    expect(html).toContain('通关终局后进入下一周目');
    expect(html).not.toContain('开启辅助模式');
  });

  it('二周目：徽章 + 描述 + 「暗线片段」解锁标签', () => {
    const html = renderWith({ shuangjie_playthrough: JSON.stringify(ptAt(2)) });
    expect(html).toContain('第二周目');
    expect(html).toContain('二周目：解锁暗线');
    expect(html).toContain('暗线片段');
    expect(html).not.toContain('NPC内心戏');
  });

  it('三周目：徽章 + 描述 + 「暗线片段」「NPC内心戏」解锁标签', () => {
    const html = renderWith({ shuangjie_playthrough: JSON.stringify(ptAt(3)) });
    expect(html).toContain('第三周目');
    expect(html).toContain('三周目：解锁NPC内心戏');
    expect(html).toContain('暗线片段');
    expect(html).toContain('NPC内心戏');
    // 三周目封顶：不再显示「通关进入下一周目」引导
    expect(html).not.toContain('通关终局后进入下一周目');
  });
});

// ---- 辅助模式三态 -----------------------------------------------------------------

describe('PlaythroughSelector 辅助模式', () => {
  it('不可开启（失败不足 2 次）：无按钮', () => {
    const html = renderWith({
      shuangjie_playthrough: JSON.stringify(ptAt(2)),
      shuangjie_ending_history: JSON.stringify(['E4']),
    });
    expect(html).not.toContain('开启辅助模式');
    expect(html).not.toContain('辅助模式已开启');
  });

  it('可开启（E4/E5/E6 失败 ≥2 次）：出现开启按钮', () => {
    const html = renderWith({
      shuangjie_playthrough: JSON.stringify(ptAt(2)),
      shuangjie_ending_history: JSON.stringify(['E4', 'E6']),
    });
    expect(html).toContain('开启辅助模式');
    expect(html).not.toContain('辅助模式已开启');
  });

  it('已开启：显示状态徽章，不再出现按钮', () => {
    const html = renderWith({
      shuangjie_playthrough: JSON.stringify({ ...ptAt(2), assistMode: true, assistModeUsed: true }),
      shuangjie_ending_history: JSON.stringify(['E4', 'E6']),
    });
    expect(html).toContain('辅助模式已开启');
    expect(html).not.toContain('开启辅助模式（');
  });
});
