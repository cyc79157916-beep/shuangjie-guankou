/**
 * state.test.ts —— StateStore 单元测试
 *
 * 覆盖范围：
 *   - 初始状态（廉洁值 50 [v3.1 口径] + 全 false flags + 五项关系值 + 一周目）
 *   - applyChoice 不可变性
 *   - 廉洁值 [0,100] 截断
 *   - 派生变量：humanDebt / qianfangTriggered / deepFallCount / receivedCount / receivedSevere / cleanLine
 *   - spike 修复#2 防回归：cleanLine=true ⇒ humanDebt=false（cleanLine 定义含 !humanDebt）
 *   - spike 风险#2 缓解：deriveState 定点迭代收敛断言
 *   - 分章穷举（第1章 729 / 第2章 1458 组合，无 ConvergenceError）
 *
 * 2026-09-09 模块2：适配 v3.2 内容（36 CP；起始值 50；第1/2章 CP 结构变化）。
 */
import { describe, it, expect } from 'vitest';
import {
  createInitialState,
  clampIntegrity,
  deriveState,
  applyChoice,
  ConvergenceError,
  INITIAL_INTEGRITY,
} from '@core/state';
import { loadContent } from '@content/loader';
import { enumerateChoices } from '../helpers/stateEnumerator';
import type { ChapterContent } from '@core/types';

// ============================================================================
// 加载内容数据
// ============================================================================

const { chapters } = loadContent();
const ch1 = chapters.find((c) => c.chapter === 1)!;
const ch2 = chapters.find((c) => c.chapter === 2)!;

/**
 * 全绿选择映射（StoryRunner 实跑验证：integrity=100、cleanLine=true、E1）。
 * 供 cleanLine 相关断言复用。
 */
const ALL_GREEN_CHOICES: Record<string, string> = {
  'CP1-1': 'A', 'CP1-2': 'A', 'CP1-3': 'B', 'CP1-4': 'A', 'CP1-5': 'A',
  'CP2-1': 'A', 'CP2-2A': 'A', 'CP2-2B': 'B', 'CP2-3': 'A', 'CP2-4': 'A', 'CP2-5': 'A', 'CP2-6': 'A',
  'CP3-1': 'B', 'CP3-2': 'A', 'CP3-3': 'A', 'CP3-4': 'A', 'CP3-5': 'A',
  'CP4-1A': 'A', 'CP4-1B': 'B', 'CP4-2A': 'A', 'CP4-2B': 'B', 'CP4-3': 'A', 'CP4-4': 'A',
  'CP4-5': 'A', 'CP4-5B': 'A', 'CP4-6': 'A',
  'CP5-1': 'A', 'CP5-2': '__SKIP__', 'CP5-3': 'A', 'CP5-4B': 'A', 'CP5-5': 'A', 'CP5-6': 'A',
};

// ============================================================================
// 测试
// ============================================================================

describe('StateStore', () => {
  // ---- 初始状态 ----

  it('createInitialState 返回廉洁值 50（v3.1 口径）+ 全 false flags', () => {
    const s = createInitialState();
    expect(s.integrity).toBe(50);
    expect(s.flags.drunkDriving).toBe(false);
    expect(s.flags.gambling).toBe(false);
    expect(s.flags.collusion).toBe(false);
    expect(s.flags.leak).toBe(false);
    expect(s.flags.lifeStyle).toBe(false);
    expect(s.flags.defyInspect).toBe(false);
    expect(s.flags.receivedSevere).toBe(false);
    expect(s.humanDebt).toBe(false);
    expect(s.qianfangTriggered).toBe(false);
    expect(s.deepFallCount).toBe(0);
    expect(s.receivedCount).toBe(0);
    expect(s.cleanLine).toBe(false);
    expect(s.choices).toEqual({});
  });

  it('INITIAL_INTEGRITY 常量为 50（v3.1 ending-matrix 口径）', () => {
    expect(INITIAL_INTEGRITY).toBe(50);
  });

  it('createInitialState 含五项关系值（含 wifeExpectation）与一周目状态', () => {
    const s = createInitialState();
    expect(s.relations).toEqual({
      zhangweiTrust: 0,
      wifeSuspicion: 0,
      wifeExpectation: 0,
      qianfangEntangle: 0,
      orgAttention: 0,
    });
    expect(s.playthrough.current).toBe(1);
    expect(s.playthrough.darkLinesUnlocked).toBe(false);
    expect(s.playthrough.innerVoiceUnlocked).toBe(false);
  });

  // ---- 廉洁值截断 ----

  it('clampIntegrity 截断到 [0, 100]', () => {
    expect(clampIntegrity(-5)).toBe(0);
    expect(clampIntegrity(150)).toBe(100);
    expect(clampIntegrity(50)).toBe(50);
    expect(clampIntegrity(0)).toBe(0);
    expect(clampIntegrity(100)).toBe(100);
  });

  // ---- applyChoice 不可变性 ----

  it('applyChoice 返回新状态，不修改原状态', () => {
    const s1 = createInitialState();
    const cp = ch1.choicePoints[0]; // CP1-1
    const s2 = applyChoice(s1, cp, 'B', chapters);

    // 新状态是不同对象
    expect(s1).not.toBe(s2);
    // 原状态的 choices 仍为空
    expect(s1.choices).toEqual({});
    // 新状态包含新选择
    expect(s2.choices['CP1-1']).toBe('B');
    // 原状态的 integrity 未变
    expect(s1.integrity).toBe(50);
    // 新状态的 integrity 已更新（CP1-1.B = +1 → 51）
    expect(s2.integrity).toBe(51);
  });

  it('applyChoice 不修改原状态的 flags', () => {
    const s1 = createInitialState();
    const cp = ch1.choicePoints[0];
    const s2 = applyChoice(s1, cp, 'C', chapters);

    // 原状态 flags 仍全 false
    expect(s1.flags.drunkDriving).toBe(false);
    // 新状态 flags 也应无变化（CP1-1 不设标志）
    expect(s2.flags.drunkDriving).toBe(false);
  });

  // ---- 派生变量：关系值（v2.0/v3.2）----

  it('关系值随选项 effect.relations 累加并截断 [0,10]', () => {
    // CP1-3.C: zhangweiTrust +3；CP2-2A.B: zhangweiTrust +1
    const s = deriveState({ 'CP1-3': 'C', 'CP2-2A': 'B' }, chapters);
    expect(s.relations.zhangweiTrust).toBe(4);
    // CP1-2.B: wifeExpectation +1（v3.2：前两次记期待度而非怀疑度）
    const s2 = deriveState({ 'CP1-2': 'B' }, chapters);
    expect(s2.relations.wifeExpectation).toBe(1);
    expect(s2.relations.wifeSuspicion).toBe(0);
  });

  // ---- 派生变量：humanDebt ----

  it('humanDebt = CP1-3≠A 且 CP2-3=C（债务成立）', () => {
    const debtState = deriveState({ 'CP1-3': 'B', 'CP2-3': 'C' }, chapters);
    expect(debtState.humanDebt).toBe(true);
  });

  it('humanDebt = CP1-3=A 时债务不成立（即使 CP2-3=C）', () => {
    const noDebtState = deriveState({ 'CP1-3': 'A', 'CP2-3': 'C' }, chapters);
    expect(noDebtState.humanDebt).toBe(false);
  });

  it('humanDebt = CP2-3≠C 时债务不成立（即使 CP1-3≠A）', () => {
    const noDebtState = deriveState({ 'CP1-3': 'B', 'CP2-3': 'B' }, chapters);
    expect(noDebtState.humanDebt).toBe(false);
  });

  // ---- 派生变量：qianfangTriggered ----

  it('qianfangTriggered = CP3-3∈{B,C}', () => {
    expect(deriveState({ 'CP3-3': 'B' }, chapters).qianfangTriggered).toBe(true);
    expect(deriveState({ 'CP3-3': 'C' }, chapters).qianfangTriggered).toBe(true);
    expect(deriveState({ 'CP3-3': 'A' }, chapters).qianfangTriggered).toBe(false);
  });

  // ---- 派生变量：deepFallCount ----

  it('deepFallCount 统计前三章 🟠(orange) 选项数', () => {
    // v3 第1章 orange：CP1-2.C / CP1-3.C
    const s = deriveState({ 'CP1-2': 'C', 'CP1-3': 'C' }, chapters);
    expect(s.deepFallCount).toBe(2);
  });

  it('deepFallCount 不统计第4章的 orange 选项', () => {
    // CP4-3.C 是 orange，但 chapter=4 > 3，不计入 deepFallCount
    const s = deriveState({ 'CP1-1': 'A', 'CP4-3': 'C' }, chapters);
    expect(s.deepFallCount).toBe(0);
  });

  it('deepFallCount 混合统计（green/yellow 不计）', () => {
    const s = deriveState({
      'CP1-1': 'A',  // green
      'CP1-2': 'B',  // yellow
      'CP1-3': 'C',  // orange → +1
      'CP1-4': 'A',  // green
      'CP2-1': 'C',  // orange → +1
    }, chapters);
    expect(s.deepFallCount).toBe(2);
  });

  // ---- 派生变量：receivedCount / receivedSevere ----

  it('receivedCount 累计收受选项次数（v3：CP2-1/CP2-4 等携带 received）', () => {
    const s = deriveState({ 'CP2-1': 'B', 'CP2-4': 'B' }, chapters);
    expect(s.receivedCount).toBe(2);
    expect(s.flags.receivedSevere).toBe(false); // < 4
  });

  it('receivedSevere 在 receivedCount >= 4 时为 true', () => {
    const s = deriveState({
      'CP2-1': 'C',  // received
      'CP2-4': 'C',  // received
      'CP3-1': 'C',  // received
      'CP5-2': 'C',  // received
    }, chapters);
    expect(s.receivedCount).toBe(4);
    expect(s.flags.receivedSevere).toBe(true);
  });

  // ---- 派生变量：cleanLine ----

  it('cleanLine = 全绿路径（无标志 + 廉洁值≥80 + !humanDebt）', () => {
    const s = deriveState(ALL_GREEN_CHOICES, chapters);
    expect(s.integrity).toBeGreaterThanOrEqual(80);
    expect(s.humanDebt).toBe(false);
    expect(s.cleanLine).toBe(true);
  });

  it('cleanLine = 有标志时不成立', () => {
    // 全绿基底 + CP4-3.C 设 gambling 标志
    const s = deriveState({ ...ALL_GREEN_CHOICES, 'CP4-3': 'C' }, chapters);
    expect(s.flags.gambling).toBe(true);
    expect(s.cleanLine).toBe(false);
  });

  it('cleanLine = 廉洁值<80 时不成立', () => {
    // CP1-2.B = -1 → 49 < 80
    const s = deriveState({ 'CP1-2': 'B' }, chapters);
    expect(s.integrity).toBeLessThan(80);
    expect(s.cleanLine).toBe(false);
  });

  // ---- spike 修复#2 防回归：cleanLine 与 humanDebt 不共存 ----

  it('spike修复#2 防回归：cleanLine=true 时 humanDebt 必为 false', () => {
    // 穷举第1/2章全部组合（729 × 1458 过大，分章穷举即可覆盖 humanDebt 依赖的 CP1-3/CP2-3）
    const combos = [
      ...enumerateChoices(ch1.choicePoints),
      ...enumerateChoices(ch2.choicePoints),
    ];
    for (const choices of combos) {
      const s = deriveState(choices, chapters);
      if (s.cleanLine) {
        // spike 修复#2 核心：cleanLine 含 !humanDebt，故 humanDebt 必为 false
        expect(s.humanDebt).toBe(false);
      }
    }
  });

  // ---- spike 风险#2 缓解：收敛断言 ----

  it('spike风险#2 缓解：deriveState 正常情况 4 趟内收敛', () => {
    // 触发 humanDebt 的选择
    const choices = { 'CP1-3': 'B', 'CP2-3': 'C' };
    expect(() => deriveState(choices, chapters)).not.toThrow();
  });

  it('spike风险#2 缓解：全绿路径 4 趟内收敛', () => {
    expect(() => deriveState(ALL_GREEN_CHOICES, chapters)).not.toThrow();
  });

  it('spike风险#2 缓解：ConvergenceError 是 Error 子类', () => {
    const err = new ConvergenceError('test');
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('ConvergenceError');
  });

  // ---- 分章穷举验证（v3.2：第1章 729 / 第2章 1458 组合） ----

  it('第1章全部 729 组合正常结算（无 ConvergenceError）', () => {
    const combos = enumerateChoices(ch1.choicePoints);
    expect(combos).toHaveLength(729);
    for (const choices of combos) {
      expect(() => deriveState(choices, chapters)).not.toThrow();
    }
  });

  it('第2章全部 1458 组合正常结算（无 ConvergenceError）', () => {
    const combos = enumerateChoices(ch2.choicePoints);
    expect(combos).toHaveLength(1458);
    for (const choices of combos) {
      expect(() => deriveState(choices, chapters)).not.toThrow();
    }
  });
});

// ---- 模块4 覆盖率补齐：deriveState 嵌套子选项效果回放 + 变体缺失回退 ----

describe('deriveState 合成场景（覆盖率补齐）', () => {
  const syntheticChapters: ChapterContent[] = [
    {
      version: 'test',
      chapter: 4,
      title: '合成章',
      choicePoints: [
        {
          id: 'CP4-X',
          title: '合成选择点',
          narration: '合成',
          options: [
            { id: 'A', type: 'green', text: '拒绝', effect: { integrity: 5 } },
            { id: 'B', type: 'yellow', text: '犹豫' },
          ],
          nested: [
            {
              id: '子A',
              type: 'orange',
              text: '利益交换',
              effect: {
                integrity: -5,
                setFlags: ['gambling'],
                received: true,
                relations: { orgAttention: 2 },
              },
            },
          ],
        },
        {
          id: 'CP4-B',
          title: 'branch 变体缺失回退',
          narration: '合成',
          // branch 指向的 variants 键不存在 → 回退顶层 options（防御性：不丢选项、不死局）
          branch: { when: 'receivedCountIsZero', use: 'missingKey', else: 'alsoMissing' },
          options: [
            { id: 'A', type: 'green', text: '回退选项A' },
            { id: 'B', type: 'yellow', text: '回退选项B' },
          ],
        },
      ],
    },
  ];

  it('嵌套子选项（CP#nested）效果在 deriveState 重放中正确应用', () => {
    const state = deriveState(
      { 'CP4-X': 'A', 'CP4-X#nested': '子A' },
      syntheticChapters,
    );
    // 主选项 +5，嵌套子选项 -5 → 净 0（起始 50）
    expect(state.integrity).toBe(50);
    expect(state.flags.gambling).toBe(true);
    expect(state.receivedCount).toBe(1);
    expect(state.relations.orgAttention).toBe(2);
  });

  it('branch 指向的 variants 键缺失 → 回退顶层 options（不丢选项）', () => {
    // deriveState 内部经 getEffectiveOptions 解析选项；缺失变体键时应回退顶层 options
    const state = deriveState({ 'CP4-B': 'A' }, syntheticChapters);
    expect(state.choices['CP4-B']).toBe('A');
  });
});
