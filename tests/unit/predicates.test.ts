/**
 * predicates.test.ts —— 谓词引擎单元测试（S2.2）
 *
 * 覆盖：3 个谓词的边界（receivedCount 0/1、integrity 49/50/80、各 flag 置位组合），
 * PREDICATES 注册表含 3 个 id，evalPredicate 对未注册 id 抛错。
 */
import { describe, it, expect } from 'vitest';
import { createInitialState } from '@core/state';
import {
  receivedCountIsZero,
  qianfangTriggered,
  integrityGe50AndNoFlags,
  playthroughGte2,
  playthroughGte3,
  cp2_2a_choseA,
  cp4_1b_stayed,
  zhangweiPromiseMade,
  orgAttentionGte2,
  orgAttentionGte3,
  wifeSuspicionGte2,
  qianfangEntangleGte1,
  zhangweiTrustGte3,
  evalPredicate,
  PREDICATES,
} from '@core/predicates';
import type { FlagKey, GameState } from '@core/types';

// 6 个关键 FlagKey（与 predicates.ts 一致）
const KEY_FLAGS: FlagKey[] = [
  'drunkDriving',
  'gambling',
  'collusion',
  'leak',
  'lifeStyle',
  'defyInspect',
];

function makeState(patch: Partial<GameState> = {}): GameState {
  return { ...createInitialState(), ...patch };
}

describe('谓词引擎（S2.2）', () => {
  // ---- receivedCountIsZero ----

  it('receivedCountIsZero：receivedCount=0 为 true', () => {
    expect(receivedCountIsZero(makeState({ receivedCount: 0 }))).toBe(true);
  });

  it('receivedCountIsZero：receivedCount=1 为 false', () => {
    expect(receivedCountIsZero(makeState({ receivedCount: 1 }))).toBe(false);
  });

  it('receivedCountIsZero：receivedCount=4（receivedSevere）为 false', () => {
    expect(
      receivedCountIsZero(makeState({ receivedCount: 4, flags: { ...createInitialState().flags, receivedSevere: true } })),
    ).toBe(false);
  });

  // ---- qianfangTriggered ----

  it('qianfangTriggered：true / false', () => {
    expect(qianfangTriggered(makeState({ qianfangTriggered: true }))).toBe(true);
    expect(qianfangTriggered(makeState({ qianfangTriggered: false }))).toBe(false);
  });

  // ---- integrityGe50AndNoFlags ----

  it('integrityGe50AndNoFlags：integrity=49 且无标志 → false（边界 <50）', () => {
    expect(integrityGe50AndNoFlags(makeState({ integrity: 49 }))).toBe(false);
  });

  it('integrityGe50AndNoFlags：integrity=50 且无标志 → true（边界 >=50）', () => {
    expect(integrityGe50AndNoFlags(makeState({ integrity: 50 }))).toBe(true);
  });

  it('integrityGe50AndNoFlags：integrity=80 且无标志 → true', () => {
    expect(integrityGe50AndNoFlags(makeState({ integrity: 80 }))).toBe(true);
  });

  it('integrityGe50AndNoFlags：integrity=50 但 receivedSevere=true → false（保守口径含收受严重）', () => {
    const s = makeState({
      integrity: 50,
      flags: { ...createInitialState().flags, receivedSevere: true },
    });
    expect(integrityGe50AndNoFlags(s)).toBe(false);
  });

  it('integrityGe50AndNoFlags：6 个关键 flag 逐个置位 → 均 false', () => {
    for (const f of KEY_FLAGS) {
      const s = makeState({ integrity: 80, flags: { ...createInitialState().flags, [f]: true } });
      expect(integrityGe50AndNoFlags(s)).toBe(false);
    }
  });

  it('integrityGe50AndNoFlags：integrity<50 且有标志 → false', () => {
    const s = makeState({
      integrity: 30,
      flags: { ...createInitialState().flags, gambling: true },
    });
    expect(integrityGe50AndNoFlags(s)).toBe(false);
  });

  // ---- PREDICATES 注册表 ----

  it('PREDICATES 注册表含全部谓词 id', () => {
    expect(Object.keys(PREDICATES).sort()).toEqual([
      'cp2_2a_choseA',
      'cp4_1a_choseA',
      'cp4_1b_stayed',
      'cp4_2a_choseA',
      'integrityBelow50OrHasFlags',
      'integrityGe50AndNoFlags',
      'orgAttentionGte2',
      'orgAttentionGte3',
      'playthroughGte2',
      'playthroughGte3',
      'qianfangEntangleGte1',
      'qianfangTriggered',
      'receivedCountGte1',
      'receivedCountIsZero',
      'wifeSuspicionGte2',
      'zhangweiPromiseMade',
      'zhangweiTrustGte3',
    ]);
  });

  // ---- evalPredicate ----

  it('evalPredicate：注册的 id 正确求值', () => {
    expect(evalPredicate('receivedCountIsZero', makeState({ receivedCount: 0 }))).toBe(true);
    expect(evalPredicate('qianfangTriggered', makeState({ qianfangTriggered: true }))).toBe(true);
    expect(evalPredicate('integrityGe50AndNoFlags', makeState({ integrity: 80 }))).toBe(true);
  });

  it('evalPredicate：未注册 id 抛 Error("未注册谓词: " + id)', () => {
    expect(() => evalPredicate('notRegistered', makeState())).toThrowError('未注册谓词: notRegistered');
  });

  // ---- 关系值谓词（v3.2 注册、内容层暂未引用，模块4 覆盖率补齐：直接调用边界） ----

  it('orgAttentionGte3：边界 2/3', () => {
    const base = createInitialState();
    expect(orgAttentionGte3(makeState({ relations: { ...base.relations, orgAttention: 2 } }))).toBe(false);
    expect(orgAttentionGte3(makeState({ relations: { ...base.relations, orgAttention: 3 } }))).toBe(true);
  });

  it('wifeSuspicionGte2：边界 1/2', () => {
    const base = createInitialState();
    expect(wifeSuspicionGte2(makeState({ relations: { ...base.relations, wifeSuspicion: 1 } }))).toBe(false);
    expect(wifeSuspicionGte2(makeState({ relations: { ...base.relations, wifeSuspicion: 2 } }))).toBe(true);
  });

  it('qianfangEntangleGte1：边界 0/1', () => {
    const base = createInitialState();
    expect(qianfangEntangleGte1(makeState({ relations: { ...base.relations, qianfangEntangle: 0 } }))).toBe(false);
    expect(qianfangEntangleGte1(makeState({ relations: { ...base.relations, qianfangEntangle: 1 } }))).toBe(true);
  });

  it('zhangweiTrustGte3：边界 2/3', () => {
    const base = createInitialState();
    expect(zhangweiTrustGte3(makeState({ relations: { ...base.relations, zhangweiTrust: 2 } }))).toBe(false);
    expect(zhangweiTrustGte3(makeState({ relations: { ...base.relations, zhangweiTrust: 3 } }))).toBe(true);
  });

  it('playthroughGte2：周目边界 1/2', () => {
    const base = createInitialState();
    expect(playthroughGte2(makeState())).toBe(false);
    expect(playthroughGte2(makeState({ playthrough: { ...base.playthrough, current: 2 as const } }))).toBe(true);
  });

  it('playthroughGte3：周目边界 2/3', () => {
    const base = createInitialState();
    const pt2 = { ...base.playthrough, current: 2 as const };
    const pt3 = { ...base.playthrough, current: 3 as const };
    expect(playthroughGte3(makeState({ playthrough: pt2 }))).toBe(false);
    expect(playthroughGte3(makeState({ playthrough: pt3 }))).toBe(true);
  });

  it('cp2_2a_choseA：选 A / 未选', () => {
    expect(cp2_2a_choseA(makeState({ choices: { 'CP2-2A': 'A' } }))).toBe(true);
    expect(cp2_2a_choseA(makeState({ choices: { 'CP2-2A': 'B' } }))).toBe(false);
    expect(cp2_2a_choseA(makeState({ choices: {} }))).toBe(false);
  });

  it('cp4_1b_stayed：选 B（拒宴回家）为 false，其余为 true', () => {
    expect(cp4_1b_stayed(makeState({ choices: { 'CP4-1B': 'B' } }))).toBe(false);
    expect(cp4_1b_stayed(makeState({ choices: { 'CP4-1B': 'A' } }))).toBe(true);
    expect(cp4_1b_stayed(makeState({ choices: {} }))).toBe(true);
  });

  it('zhangweiPromiseMade：CP2-3 或 CP2-2B 选 C 即成立', () => {
    expect(zhangweiPromiseMade(makeState({ choices: { 'CP2-3': 'C' } }))).toBe(true);
    expect(zhangweiPromiseMade(makeState({ choices: { 'CP2-2B': 'C' } }))).toBe(true);
    expect(zhangweiPromiseMade(makeState({ choices: { 'CP2-3': 'A', 'CP2-2B': 'A' } }))).toBe(false);
    expect(zhangweiPromiseMade(makeState({ choices: {} }))).toBe(false);
  });

  it('orgAttentionGte2：边界 1/2', () => {
    const base = createInitialState();
    expect(orgAttentionGte2(makeState({ relations: { ...base.relations, orgAttention: 1 } }))).toBe(false);
    expect(orgAttentionGte2(makeState({ relations: { ...base.relations, orgAttention: 2 } }))).toBe(true);
  });
});
