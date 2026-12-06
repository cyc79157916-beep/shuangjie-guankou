/**
 * darklines.test.ts —— 暗线 / NPC 内心戏触发判定单元测试（模块2 v3.2）
 *
 * 覆盖范围：
 *   - evaluateDarkLineCondition：各比较运算符 + 关系值/计数键解析
 *   - getTriggeredDarklines：章节过滤 + 周目门槛 + 条件成立
 *   - D6 特殊：unlockPlaythrough=1（一周目当场触发酒驾执法记录）
 *   - getInnerVoicesForCP：三周目解锁 + 按 CP 关联
 *   - 真实内容（loadContent）完整性：8 暗线 / 15 内心戏
 */
import { describe, it, expect } from 'vitest';
import {
  evaluateDarkLineCondition,
  getTriggeredDarklines,
  getInnerVoicesForCP,
} from '@core/darklines';
import { createInitialState } from '@core/state';
import { advancePlaythrough, createInitialPlaythrough } from '@core/playthrough';
import type { GameState } from '@core/types';
import { loadContent } from '@content/loader';

const { darklines, innerVoices } = loadContent();

/** 构造带关系值/计数/周目的状态 */
function makeState(overrides: {
  relations?: Partial<GameState['relations']>;
  receivedCount?: number;
  playthroughCurrent?: 1 | 2 | 3;
}): GameState {
  const base = createInitialState();
  let playthrough = base.playthrough;
  const target = overrides.playthroughCurrent ?? 1;
  while (playthrough.current < target) {
    playthrough = advancePlaythrough(playthrough);
  }
  return {
    ...base,
    relations: { ...base.relations, ...overrides.relations },
    receivedCount: overrides.receivedCount ?? 0,
    playthrough,
  };
}

describe('evaluateDarkLineCondition', () => {
  it('receivedCount >= 2 在达到阈值时成立', () => {
    const cond = { key: 'receivedCount', op: '>=', value: 2 } as const;
    expect(evaluateDarkLineCondition(cond, makeState({ receivedCount: 1 }))).toBe(false);
    expect(evaluateDarkLineCondition(cond, makeState({ receivedCount: 2 }))).toBe(true);
  });

  it('关系值键从 state.relations 解析', () => {
    const cond = { key: 'orgAttention', op: '>=', value: 2 } as const;
    expect(evaluateDarkLineCondition(cond, makeState({ relations: { orgAttention: 1 } }))).toBe(false);
    expect(evaluateDarkLineCondition(cond, makeState({ relations: { orgAttention: 2 } }))).toBe(true);
  });

  it('未识别的条件键一律不成立（防御性）', () => {
    const cond = { key: 'notAKey', op: '>=', value: 0 } as const;
    expect(evaluateDarkLineCondition(cond, makeState({}))).toBe(false);
  });

  // ---- 模块4 覆盖率补齐：全运算符 + deepFallCount/integrity 键 ----

  it('deepFallCount 键从状态解析', () => {
    const base = makeState({});
    const cond = { key: 'deepFallCount', op: '>=', value: 2 } as const;
    expect(evaluateDarkLineCondition(cond, { ...base, deepFallCount: 1 })).toBe(false);
    expect(evaluateDarkLineCondition(cond, { ...base, deepFallCount: 2 })).toBe(true);
  });

  it('integrity 键从状态解析', () => {
    const base = makeState({});
    const cond = { key: 'integrity', op: '<=', value: 40 } as const;
    expect(evaluateDarkLineCondition(cond, { ...base, integrity: 50 })).toBe(false);
    expect(evaluateDarkLineCondition(cond, { ...base, integrity: 40 })).toBe(true);
  });

  it('数值键支持全部比较运算符（>= <= > < ==）', () => {
    const s = makeState({ receivedCount: 3 });
    expect(evaluateDarkLineCondition({ key: 'receivedCount', op: '>=', value: 3 }, s)).toBe(true);
    expect(evaluateDarkLineCondition({ key: 'receivedCount', op: '<=', value: 3 }, s)).toBe(true);
    expect(evaluateDarkLineCondition({ key: 'receivedCount', op: '>', value: 2 }, s)).toBe(true);
    expect(evaluateDarkLineCondition({ key: 'receivedCount', op: '>', value: 3 }, s)).toBe(false);
    expect(evaluateDarkLineCondition({ key: 'receivedCount', op: '<', value: 4 }, s)).toBe(true);
    expect(evaluateDarkLineCondition({ key: 'receivedCount', op: '<', value: 3 }, s)).toBe(false);
    expect(evaluateDarkLineCondition({ key: 'receivedCount', op: '==', value: 3 }, s)).toBe(true);
    expect(evaluateDarkLineCondition({ key: 'receivedCount', op: '==', value: 2 }, s)).toBe(false);
  });

  it('布尔键仅支持 == 比较，其他运算符不成立', () => {
    const base = makeState({});
    const s = { ...base, flags: { ...base.flags, drunkDriving: true } };
    expect(evaluateDarkLineCondition({ key: 'drunkDriving', op: '==', value: true }, s)).toBe(true);
    expect(evaluateDarkLineCondition({ key: 'drunkDriving', op: '==', value: false }, s)).toBe(false);
    // 布尔键用 >= 等数值运算符 → 不成立（防御性）
    expect(evaluateDarkLineCondition({ key: 'drunkDriving', op: '>=', value: 1 }, s)).toBe(false);
  });
});

describe('getTriggeredDarklines（真实内容）', () => {
  it('内容完整：8 条暗线', () => {
    expect(darklines).toHaveLength(8);
  });

  it('一周目默认不触发二周目暗线（D1 收受≥2）', () => {
    const state = makeState({ receivedCount: 3, playthroughCurrent: 1 });
    const triggered = getTriggeredDarklines(darklines, state, 2);
    expect(triggered.find((d) => d.id === 'D1')).toBeUndefined();
  });

  it('二周目且条件成立时触发对应章节暗线（D1 归属第2章：收受行为首现在第二章）', () => {
    const state = makeState({ receivedCount: 3, playthroughCurrent: 2 });
    const triggered = getTriggeredDarklines(darklines, state, 2);
    expect(triggered.find((d) => d.id === 'D1')).toBeDefined();
  });

  it('章节过滤：第2章暗线不会在第1章触发', () => {
    const state = makeState({ receivedCount: 3, playthroughCurrent: 2 });
    const triggered = getTriggeredDarklines(darklines, state, 1);
    expect(triggered.find((d) => d.id === 'D1')).toBeUndefined();
  });

  it('条件不成立时不触发（二周目但收受不足）', () => {
    const state = makeState({ receivedCount: 0, playthroughCurrent: 2 });
    const triggered = getTriggeredDarklines(darklines, state, 2);
    expect(triggered.find((d) => d.id === 'D1')).toBeUndefined();
  });

  it('D6 酒驾执法记录 unlockPlaythrough=1（v3.2 一周目当场触发）', () => {
    const d6 = darklines.find((d) => d.id === 'D6');
    expect(d6).toBeDefined();
    expect(d6!.unlockPlaythrough).toBe(1);
  });
});

describe('getInnerVoicesForCP（真实内容）', () => {
  it('内容完整：15 条内心戏', () => {
    expect(innerVoices).toHaveLength(15);
  });

  it('三周目解锁：CP1-3 张伟内心戏', () => {
    const p3 = makeState({ playthroughCurrent: 3 });
    const result = getInnerVoicesForCP(innerVoices, 'CP1-3', p3);
    expect(result).toHaveLength(1);
    expect(result[0].npc).toBe('张伟');
  });

  it('二周目不解锁内心戏', () => {
    const p2 = makeState({ playthroughCurrent: 2 });
    expect(getInnerVoicesForCP(innerVoices, 'CP1-3', p2)).toHaveLength(0);
  });

  it('无关联 CP 时返回空', () => {
    const p3 = makeState({ playthroughCurrent: 3 });
    expect(getInnerVoicesForCP(innerVoices, 'CP9-9', p3)).toHaveLength(0);
  });
});

describe('周目推进（playthrough 纯函数）', () => {
  it('初始为一周目，推进后解锁暗线', () => {
    const p1 = createInitialPlaythrough();
    expect(p1.current).toBe(1);
    expect(p1.darkLinesUnlocked).toBe(false);

    const p2 = advancePlaythrough(p1);
    expect(p2.current).toBe(2);
    expect(p2.darkLinesUnlocked).toBe(true);
    expect(p2.innerVoiceUnlocked).toBe(false);
    expect(p2.completed).toEqual([1]);
  });

  it('三周目解锁内心戏，四周目封顶', () => {
    const p3 = advancePlaythrough(advancePlaythrough(createInitialPlaythrough()));
    expect(p3.current).toBe(3);
    expect(p3.innerVoiceUnlocked).toBe(true);

    const p4 = advancePlaythrough(p3);
    expect(p4.current).toBe(3); // 封顶
  });
});
