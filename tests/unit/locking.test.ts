/**
 * locking.test.ts —— 规则 e-h『承诺升级』锁定单元测试（模块2 v3.2）
 *
 * 覆盖范围：
 *   - 规则 e（面子锁定）：zhangweiTrust>=2 → 含『拒绝』的 B 选项改写
 *   - 规则 f（人情锁定）：CP2-2B 选 A → 含『严词拒绝』的 A 选项改写
 *   - 规则 g（从众锁定）：收受次数 receivedCount≥2（2026-09-13 口径修正：字母≠颜色） → 含『划清界限』的 A 选项改写
 *   - 规则 h（家庭锁定）：wifeSuspicion>=3 → 含『继续隐瞒』的 C 选项改写
 *   - 不置灰（选项仍 available），仅改写 text/innerThought/effect
 *   - getEffectiveOptions 接线验证（state.ts 末端统一应用）
 */
import { describe, it, expect } from 'vitest';
import { isOptionLocked, applyLockEffect, getActiveLockRules, getLockDescription, getLockReason } from '@core/locking';
import { createInitialState, getEffectiveOptions } from '@core/state';
import type { ChoicePoint, GameState, Option } from '@core/types';
import { loadContent } from '@content/loader';

function makeState(overrides: {
  relations?: Partial<GameState['relations']>;
  choices?: Record<string, string>;
  receivedCount?: number;
}): GameState {
  const base = createInitialState();
  return {
    ...base,
    relations: { ...base.relations, ...overrides.relations },
    choices: overrides.choices ?? {},
    receivedCount: overrides.receivedCount ?? 0,
  };
}

function makeOption(overrides: Partial<Option>): Option {
  return {
    id: 'A',
    type: 'green',
    text: '严词拒绝',
    effect: { integrity: 3 },
    ...overrides,
  };
}

describe('规则 e：面子锁定（zhangweiTrust>=2）', () => {
  const opt = makeOption({ id: 'B', text: '当面拒绝', lockedBy: ['e'] });

  it('信任值不足时不改写', () => {
    const s = makeState({ relations: { zhangweiTrust: 1 } });
    expect(isOptionLocked(opt, s)).toBe(false);
    expect(applyLockEffect(opt, s).text).toBe('当面拒绝');
  });

  it('信任值≥2 时改写为『说不出口』且不置灰', () => {
    const s = makeState({ relations: { zhangweiTrust: 2 } });
    expect(isOptionLocked(opt, s)).toBe(true);
    const rewritten = applyLockEffect(opt, s);
    expect(rewritten.text).toBe('我……我再想想。');
    expect(rewritten.innerThought).toContain('说不出口');
    expect(rewritten.effect?.integrity).toBe(-1);
  });
});

describe('规则 f：人情锁定（CP2-2B 选 A）', () => {
  const opt = makeOption({ id: 'A', text: '严词拒绝', lockedBy: ['f'] });

  it('未答应张伟时不触发', () => {
    const s = makeState({ choices: {} });
    expect(isOptionLocked(opt, s)).toBe(false);
  });

  it('CP2-2B 选 A 后触发', () => {
    const s = makeState({ choices: { 'CP2-2B': 'A' } });
    const rewritten = applyLockEffect(opt, s);
    expect(rewritten.text).toBe('我……我不能说。');
    expect(rewritten.effect?.integrity).toBe(-2);
  });
});

describe('规则 g：从众锁定（receivedCount≥2，字母无关口径）', () => {
  const opt = makeOption({ id: 'A', text: '当场划清界限', lockedBy: ['g'] });

  it('收受不足 2 次时不触发', () => {
    const s = makeState({ receivedCount: 1 });
    expect(isOptionLocked(opt, s)).toBe(false);
  });

  it('收受 2 次后触发', () => {
    const s = makeState({ receivedCount: 2 });
    const rewritten = applyLockEffect(opt, s);
    expect(rewritten.text).toBe('我……我最近挺忙的。');
  });

  it('字母≠颜色：仅选 B/C 字母但未收受（如 green 拒绝）不触发', () => {
    // CP1-1.B / CP2-6.B 等均为 green/yellow 且无 received 效果，旧口径会误判
    const s = makeState({ choices: { 'CP1-1': 'B', 'CP1-2': 'C' }, receivedCount: 0 });
    expect(isOptionLocked(opt, s)).toBe(false);
  });
});

describe('规则 h：家庭锁定（wifeSuspicion>=3）', () => {
  const opt = makeOption({ id: 'C', text: '继续隐瞒', lockedBy: ['h'] });

  it('怀疑度<3 时不触发', () => {
    const s = makeState({ relations: { wifeSuspicion: 2 } });
    expect(isOptionLocked(opt, s)).toBe(false);
  });

  it('怀疑度≥3 时触发', () => {
    const s = makeState({ relations: { wifeSuspicion: 3 } });
    const rewritten = applyLockEffect(opt, s);
    expect(rewritten.text).toBe('我……我……');
    expect(rewritten.effect?.integrity).toBe(-2);
  });
});

describe('锁定统计与描述', () => {
  it('getActiveLockRules / getLockDescription 反映激活规则', () => {
    const s = makeState({
      relations: { zhangweiTrust: 3, wifeSuspicion: 4 },
    });
    const active = getActiveLockRules(s).map((r) => r.id);
    expect(active).toContain('e');
    expect(active).toContain('h');
    expect(active).not.toContain('f');

    const descs = getLockDescription(s);
    // 2026-09-14：章末回顾改为纯叙事句，不出现规则名
    expect(descs.some((d) => d.includes('帮过张伟'))).toBe(true);
    expect(descs.some((d) => d.includes('妻子'))).toBe(true);
    expect(descs.every((d) => !d.includes('锁定'))).toBe(true);
  });
});

describe('真实内容接线（v3.2：CP4-2A.A lockedBy [c, f]）', () => {
  const { chapters } = loadContent();
  const cp42a = chapters.find((c) => c.chapter === 4)!.choicePoints.find((c) => c.id === 'CP4-2A')!;

  it('规则 f 条件成立（CP2-2B 选 A）→ CP4-2A.A 改写为『说不出口』', () => {
    const s = makeState({ choices: { 'CP2-2B': 'A' } });
    const opts = getEffectiveOptions(cp42a, s);
    const a = opts.find((o) => o.id === 'A')!;
    expect(a.text).toBe('我……我不能说。');
    expect(a.innerThought).toContain('说不出口');
    expect(a.effect?.integrity).toBe(-2);
    // 不置灰：选项仍可用（规则 c 未激活时）
    expect(s.deepFallCount).toBe(0);
  });

  it('规则 f 条件不成立 → CP4-2A.A 保持原文与效果', () => {
    const s = makeState({ choices: {} });
    const opts = getEffectiveOptions(cp42a, s);
    const a = opts.find((o) => o.id === 'A')!;
    expect(a.text).toContain('评标标准还没定');
    expect(a.effect?.integrity).toBe(3);
  });
});

describe('getEffectiveOptions 接线（state.ts 末端统一应用 e-h）', () => {
  it('命中规则 f 的选项经 getEffectiveOptions 输出已被改写', () => {
    const cp: ChoicePoint = {
      id: 'CPX-1',
      title: '测试',
      narration: '测试',
      options: [makeOption({ id: 'A', text: '严词拒绝', lockedBy: ['f'] }), makeOption({ id: 'B', text: '答应' })],
    };
    const s = makeState({ choices: { 'CP2-2B': 'A' } });
    const opts = getEffectiveOptions(cp, s);
    expect(opts[0].text).toBe('我……我不能说。');
    // 未命中的选项不受影响
    expect(opts[1].text).toBe('答应');
  });

  it('规则 c 不受 e-h 改写影响（lockedBy c 在 LOCK_RULES 中不存在，跳过）', () => {
    const cp: ChoicePoint = {
      id: 'CPX-2',
      title: '测试',
      narration: '测试',
      options: [makeOption({ id: 'A', text: '抽身离开', lockedBy: ['c'] })],
    };
    const s = makeState({});
    const opts = getEffectiveOptions(cp, s);
    expect(opts[0].text).toBe('抽身离开');
  });
});

// ---- 模块4 覆盖率补齐：getLockReason / getLockDescription ----

describe('getLockReason（锁定原因展示）', () => {
  it('无 lockedBy → null', () => {
    expect(getLockReason(makeOption({}), makeState({}))).toBeNull();
  });

  it('规则命中 → 返回规则名', () => {
    const opt = makeOption({ lockedBy: ['e'] });
    expect(getLockReason(opt, makeState({ relations: { zhangweiTrust: 2 } }))).toBe('面子锁定');
  });

  it('规则未命中 → null', () => {
    const opt = makeOption({ lockedBy: ['e'] });
    expect(getLockReason(opt, makeState({ relations: { zhangweiTrust: 1 } }))).toBeNull();
  });

  it('多规则命中时返回最后一个生效规则（与 applyLockEffect 改写口径一致）', () => {
    const opt = makeOption({ lockedBy: ['e', 'h'] });
    const s = makeState({ relations: { zhangweiTrust: 2, wifeSuspicion: 3 } });
    // applyLockEffect 依次改写、最后一个生效（h）
    expect(applyLockEffect(opt, s).text).toBe('我……我……');
    expect(getLockReason(opt, s)).toBe('家庭锁定');
  });
});

describe('getLockDescription（章末承诺升级回顾）', () => {
  it('无激活规则 → 空数组', () => {
    expect(getLockDescription(makeState({}))).toEqual([]);
  });

  it('e/f/g/h 全部激活 → 返回四条对应文案', () => {
    const s = makeState({
      relations: { zhangweiTrust: 2, wifeSuspicion: 3 }, // e + h
      choices: { 'CP2-2B': 'A' }, // f
      receivedCount: 2, // g（口径修正后：收受≥2 而非 B/C 字母≥2）
    });
    const descs = getLockDescription(s);
    expect(descs).toHaveLength(4);
    // 纯叙事句：e→张伟的忙 / f→答应过的事 / g→随大流 / h→妻子的眼神
    expect(descs[0]).toContain('帮过张伟');
    expect(descs[1]).toContain('答应过张伟');
    expect(descs[2]).toContain('随了大流');
    expect(descs[3]).toContain('妻子');
  });
});
