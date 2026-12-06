/**
 * noDeadEnd.test.ts —— 无死局穷举验证（集成测试）
 *
 * 验证最核心的不变量：在所有可能的玩家选择组合下，每个选择点始终有可用选项（无死局）。
 *
 * 2026-09-09 模块2：适配 v3.2 内容（36 CP）。
 *   - 穷举策略调整：v3.2 第1章(729) × 第2章(1458) = 106 万组合规模过大，
 *     改为「分章穷举 + 关键规则对穷举 + 全 5 章可达路径图遍历（exploreNoDeadEnd）」。
 *   - 规则 c 锁定点更新为 v3.2 的 CP4-1A/CP4-2A/CP4-3。
 */
import { describe, it, expect } from 'vitest';
import { enumerateChoices } from '../helpers/stateEnumerator';
import { checkContentInvariants, type InvariantChapter, type InvariantRule } from '../helpers/invariantChecker';
import { deriveState } from '@core/state';
import { getAvailableOptions, isOptionAvailable, ruleCActive } from '@core/ruleEngine';
import { loadContent, checkNarrativeInvariants } from '@content/loader';
import { exploreNoDeadEnd } from '../helpers/fullTraversal';
import type { GameState } from '@core/types';

// ============================================================================
// 加载内容数据
// ============================================================================

const { chapters, rules, darklines, innerVoices } = loadContent();
const ch1 = chapters.find((c) => c.chapter === 1)!;
const ch4 = chapters.find((c) => c.chapter === 4)!;

/** v3.2 规则 c 锁定点 */
const RULE_C_CPS = ['CP4-1A', 'CP4-2A', 'CP4-3'];

// ============================================================================
// 测试
// ============================================================================

describe('无死局穷举验证（v3.2）', () => {
  // ---- 内容不变量校验（CI 闸门） ----

  it('【B】内容不变量校验：0 处违规', () => {
    const violations = checkContentInvariants(
      chapters as InvariantChapter[],
      rules.rules as InvariantRule[],
    );
    expect(violations).toHaveLength(0);
  });

  it('【B-2】暗线/内心戏引用合法性（不变量⑦）：0 处违规', () => {
    expect(checkNarrativeInvariants(chapters, darklines, innerVoices)).toHaveLength(0);
  });

  // ---- 穷举规模确认 ----

  it('穷举规模：第1章 729 组合（6 CP × 3 选项）', () => {
    expect(enumerateChoices(ch1.choicePoints)).toHaveLength(729);
  });

  // ---- 规则 a 派生正确性 ----

  it('【C-1】规则 a 派生：humanDebt = CP1-3≠A 且 CP2-3=C（9 组合 0 错误）', () => {
    let errors = 0;
    for (const a of ['A', 'B', 'C']) {
      for (const b of ['A', 'B', 'C']) {
        const choices = { 'CP1-3': a, 'CP2-3': b };
        const s = deriveState(choices, chapters);
        const expected = a !== 'A' && b === 'C';
        if (s.humanDebt !== expected) errors++;
      }
    }
    expect(errors).toBe(0);
  });

  // ---- 规则 c 锁定正确性 ----

  it('【C-2】规则 c 锁定：CP4-1A/CP4-2A/CP4-3 的 A 选项在规则 c 激活时置灰（0 错锁）', () => {
    const combos = enumerateChoices(ch1.choicePoints);
    let lockErrors = 0;
    let wrongLockErrors = 0;
    for (const choices of combos) {
      const s = deriveState(choices, chapters);
      const cActive = ruleCActive(s);
      for (const cpId of RULE_C_CPS) {
        const cp = ch4.choicePoints.find((c) => c.id === cpId)!;
        const aOpt = cp.options.find((o) => o.id === 'A')!;
        const avail = isOptionAvailable(cp, aOpt, s).available;
        // A 可用 当且仅当 规则 c 未激活
        if (avail === cActive) lockErrors++;
        // 非锁定选项不应被锁
        for (const o of cp.options) {
          if (!(o.lockedBy ?? []).includes('c')) {
            if (!isOptionAvailable(cp, o, s).available) wrongLockErrors++;
          }
        }
      }
    }
    expect(lockErrors).toBe(0);
    expect(wrongLockErrors).toBe(0);
  });

  // ---- 无死局验证（核心） ----

  it('【D】无死局：第1章 729 状态 × 第4章 9 选择点 = 6,561 次判定，0 死局', () => {
    const combos = enumerateChoices(ch1.choicePoints);
    let deadEnds = 0;
    let cp44Locked = 0;
    for (const choices of combos) {
      const s = deriveState(choices, chapters);
      for (const cp of ch4.choicePoints) {
        const availCount = getAvailableOptions(cp, s).filter((a) => a.availability.available).length;
        if (availCount < 1) deadEnds++;
      }
      // CP4-4.A 永不锁
      const cp44 = ch4.choicePoints.find((c) => c.id === 'CP4-4')!;
      const a44 = cp44.options.find((o) => o.id === 'A')!;
      if (!isOptionAvailable(cp44, a44, s).available) cp44Locked++;
    }
    expect(deadEnds).toBe(0);   // 核心断言
    expect(cp44Locked).toBe(0); // CP4-4.A 叫代驾永不锁
  });

  // ---- a/d 一致性 ----

  it('【E】a/d 一致性：cleanLine=true 且 humanDebt=true 的反例数 = 0', () => {
    // spike 修复#2 防回归
    const combos = enumerateChoices(ch1.choicePoints);
    let conflicts = 0;
    for (const choices of combos) {
      const s = deriveState(choices, chapters);
      if (s.cleanLine && s.humanDebt) conflicts++;
    }
    expect(conflicts).toBe(0);
  });

  // ---- 规则 b 变体无死局 ----

  it('【F-1】规则 b 激活时 CP4-5 钱芳变体 ≥2 可用', () => {
    const base = deriveState({ 'CP1-1': 'A' }, chapters);
    const qfState: GameState = { ...base, qianfangTriggered: true };
    const cp45 = ch4.choicePoints.find((c) => c.id === 'CP4-5')!;
    const cnt = getAvailableOptions(cp45, qfState).filter((a) => a.availability.available).length;
    expect(cnt).toBeGreaterThanOrEqual(2);
  });

  // ---- 规则 d 变体（v3.2 已接线：CP4-1A 清廉线变体）----

  it('【F-2】规则 d 激活时 CP4-1A 清廉线变体 ≥2 可用', () => {
    const base = deriveState({ 'CP1-1': 'A' }, chapters);
    const cleanState: GameState = { ...base, cleanLine: true };
    const cp41a = ch4.choicePoints.find((c) => c.id === 'CP4-1A')!;
    expect((cp41a.variantWhen ?? []).some((vw) => vw.rule === 'd')).toBe(true);
    const cnt = getAvailableOptions(cp41a, cleanState).filter((a) => a.availability.available).length;
    expect(cnt).toBeGreaterThanOrEqual(2);
  });
});

// ============================================================================
// 全5章可达路径无死局穷举遍历
// ============================================================================

describe('全5章无死局穷举遍历（v3.2）', () => {
  const stats = exploreNoDeadEnd(chapters);

  it('遍历可达全5章，覆盖全部 36 个顶层 CP', () => {
    const totalCps = chapters.reduce((acc, c) => acc + c.choicePoints.length, 0);
    expect(totalCps).toBe(36); // v3.2：6+7+6+9+8 = 36 个顶层 CP
    expect(stats.visitedStates).toBeGreaterThan(0);
    expect(stats.terminalStates).toBeGreaterThan(0);
  });

  it('核心断言：0 死局（所有呈现 CP 可用选项 ≥ 1）', () => {
    expect(stats.deadEnds).toBe(0);
  });

  it('CP5-1 branch 两路径均命中（pathA 廉洁提醒 / pathB 纪检约谈）', () => {
    expect(stats.coverage.cp5_1_branch.pathA).toBe(true);
    expect(stats.coverage.cp5_1_branch.pathB).toBe(true);
    expect(stats.branchPathA).toBeGreaterThan(0);
    expect(stats.branchPathB).toBeGreaterThan(0);
  });

  it('CP5-2 skipIf 两路径均命中（跳过+3 / 正常呈现）', () => {
    expect(stats.coverage.cp5_2_skip.skip).toBe(true);
    expect(stats.coverage.cp5_2_skip.present).toBe(true);
    expect(stats.skipIfSkips).toBeGreaterThan(0);
  });

  it('CP5-4 presentIf 两路径均命中（钱芳线触发出现 / 未触发不出现）', () => {
    expect(stats.coverage.cp5_4_present.present).toBe(true);
    expect(stats.coverage.cp5_4_present.absent).toBe(true);
    expect(stats.presentIfPresent).toBeGreaterThan(0);
    expect(stats.presentIfAbsent).toBeGreaterThan(0);
  });

  it('闭环 spike 风险#1：presentIf 此前未建模，现已纳入遍历且零死局', () => {
    expect(stats.deadEnds).toBe(0);
    expect(stats.presentIfAbsent).toBeGreaterThan(0);
  });
});
