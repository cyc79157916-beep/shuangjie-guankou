/**
 * ruleEngine.test.ts —— RuleEngine 单元测试
 *
 * 覆盖范围：
 *   - 四类规则谓词：ruleAActive / ruleBActive / ruleCActive / ruleDActive
 *   - isOptionAvailable：alwaysAvailable 优先 / 规则 c 置灰 / 非锁定选项不误锁
 *   - getAvailableOptions：变体切换 + 锁定判定
 *   - shouldInjectNested：规则 a 嵌套注入条件
 *   - a/d 不冲突（ADR §3.0.3 闭合校验）
 */
import { describe, it, expect } from 'vitest';
import {
  ruleAActive,
  ruleBActive,
  ruleCActive,
  ruleDActive,
  isRuleActive,
  isOptionAvailable,
  getAvailableOptions,
  shouldInjectNested,
} from '@core/ruleEngine';
import { createInitialState } from '@core/state';
import type { ChoicePoint, GameState } from '@core/types';
import { loadContent } from '@content/loader';

// ============================================================================
// 加载内容数据
// ============================================================================

const { chapters } = loadContent();
const ch4 = chapters.find((c) => c.chapter === 4)!;

// ============================================================================
// 基础状态工厂
// ============================================================================

function makeState(overrides: Partial<GameState> = {}): GameState {
  return { ...createInitialState(), ...overrides };
}

function makeFlagState(flags: Partial<GameState['flags']> = {}): GameState {
  return { ...createInitialState(), flags: { ...createInitialState().flags, ...flags } };
}

// ============================================================================
// 测试
// ============================================================================

describe('RuleEngine', () => {
  // ---- 规则 a：人情债务 ----

  describe('ruleAActive', () => {
    it('humanDebt=true 时返回 true', () => {
      expect(ruleAActive(makeState({ humanDebt: true }))).toBe(true);
    });

    it('humanDebt=false 时返回 false', () => {
      expect(ruleAActive(makeState({ humanDebt: false }))).toBe(false);
    });
  });

  // ---- 规则 b：钱芳线 ----

  describe('ruleBActive', () => {
    it('qianfangTriggered=true 时返回 true', () => {
      expect(ruleBActive(makeState({ qianfangTriggered: true }))).toBe(true);
    });

    it('qianfangTriggered=false 时返回 false', () => {
      expect(ruleBActive(makeState({ qianfangTriggered: false }))).toBe(false);
    });
  });

  // ---- 规则 c：退路焊死 ----

  describe('ruleCActive', () => {
    it('deepFallCount>=4 时返回 true', () => {
      expect(ruleCActive(makeState({ deepFallCount: 4 }))).toBe(true);
      expect(ruleCActive(makeState({ deepFallCount: 5 }))).toBe(true);
    });

    it('receivedSevere=true 时返回 true', () => {
      expect(ruleCActive(makeFlagState({ receivedSevere: true }))).toBe(true);
    });

    it('deepFallCount<4 且 receivedSevere=false 时返回 false', () => {
      expect(ruleCActive(makeState({ deepFallCount: 3 }))).toBe(false);
      expect(ruleCActive(makeState({ deepFallCount: 0 }))).toBe(false);
    });

    it('deepFallCount>=4 且 receivedSevere=true 同时满足时返回 true', () => {
      expect(ruleCActive(makeState({ deepFallCount: 4, flags: { ...createInitialState().flags, receivedSevere: true } }))).toBe(true);
    });
  });

  // ---- 规则 d：清廉线 ----

  describe('ruleDActive', () => {
    it('cleanLine=true 时返回 true', () => {
      expect(ruleDActive(makeState({ cleanLine: true }))).toBe(true);
    });

    it('cleanLine=false 时返回 false', () => {
      expect(ruleDActive(makeState({ cleanLine: false }))).toBe(false);
    });
  });

  // ---- isRuleActive 路由 ----

  describe('isRuleActive', () => {
    it('正确路由 a/b/c/d 四条规则', () => {
      const s = makeState({ humanDebt: true, qianfangTriggered: true, deepFallCount: 5, cleanLine: false });
      expect(isRuleActive('a', s)).toBe(true);
      expect(isRuleActive('b', s)).toBe(true);
      expect(isRuleActive('c', s)).toBe(true);
      expect(isRuleActive('d', s)).toBe(false);
    });
  });

  // ---- isOptionAvailable ----

  describe('isOptionAvailable', () => {
    const cp44 = ch4.choicePoints.find((c) => c.id === 'CP4-4')!;
    const cp41a = ch4.choicePoints.find((c) => c.id === 'CP4-1A')!;

    it('alwaysAvailable 选项恒可用（即使规则 c 激活）', () => {
      const aOpt = cp44.options.find((o) => o.id === 'A')!;
      expect(aOpt.alwaysAvailable).toBe(true);
      const s = makeState({ deepFallCount: 5 }); // 规则 c 激活
      expect(isOptionAvailable(cp44, aOpt, s).available).toBe(true);
    });

    it('规则 c 激活且 lockedBy 含 c → 不可用', () => {
      const aOpt = cp41a.options.find((o) => o.id === 'A')!;
      expect(aOpt.lockedBy).toContain('c');
      const s = makeState({ deepFallCount: 5 }); // 规则 c 激活
      const result = isOptionAvailable(cp41a, aOpt, s);
      expect(result.available).toBe(false);
      expect(result.lockedBy).toBe('c');
    });

    it('规则 c 未激活 → lockedBy 含 c 仍可用', () => {
      const aOpt = cp41a.options.find((o) => o.id === 'A')!;
      const s = makeState({ deepFallCount: 3 }); // 规则 c 未激活
      expect(isOptionAvailable(cp41a, aOpt, s).available).toBe(true);
    });

    it('非锁定选项不被误锁（即使规则 c 激活）', () => {
      const bOpt = cp41a.options.find((o) => o.id === 'B')!;
      expect(bOpt.lockedBy ?? []).not.toContain('c');
      const s = makeState({ deepFallCount: 5 }); // 规则 c 激活
      expect(isOptionAvailable(cp41a, bOpt, s).available).toBe(true);
    });

    it('receivedSevere=true 也触发规则 c 锁定', () => {
      const aOpt = cp41a.options.find((o) => o.id === 'A')!;
      const s = makeFlagState({ receivedSevere: true }); // 规则 c 激活
      const result = isOptionAvailable(cp41a, aOpt, s);
      expect(result.available).toBe(false);
      expect(result.lockedBy).toBe('c');
    });
  });

  // ---- getAvailableOptions ----

  describe('getAvailableOptions', () => {
    it('规则 c 未激活时 CP4-1A 有 3 个可用选项', () => {
      const cp41a = ch4.choicePoints.find((c) => c.id === 'CP4-1A')!;
      const s = makeState({ deepFallCount: 0 });
      const opts = getAvailableOptions(cp41a, s);
      expect(opts).toHaveLength(3);
      expect(opts.filter((o) => o.availability.available)).toHaveLength(3);
    });

    it('规则 c 激活时 CP4-1A 有 2 个可用选项（A 被锁）', () => {
      const cp41a = ch4.choicePoints.find((c) => c.id === 'CP4-1A')!;
      const s = makeState({ deepFallCount: 5 });
      const opts = getAvailableOptions(cp41a, s);
      expect(opts).toHaveLength(3);
      const available = opts.filter((o) => o.availability.available);
      expect(available).toHaveLength(2);
      const locked = opts.filter((o) => !o.availability.available);
      expect(locked).toHaveLength(1);
      expect(locked[0].option.id).toBe('A');
    });

    it('CP4-4 在规则 c 激活时仍有 3 个可用（A 恒可用）', () => {
      const cp44 = ch4.choicePoints.find((c) => c.id === 'CP4-4')!;
      const s = makeState({ deepFallCount: 5 });
      const opts = getAvailableOptions(cp44, s);
      expect(opts.filter((o) => o.availability.available)).toHaveLength(3);
    });

    it('规则 d 激活时切换为 clean 变体（合成 CP：v3.2 内容未使用规则 d 变体）', () => {
      const syntheticCp: ChoicePoint = {
        id: 'CPX-D',
        title: '合成',
        narration: '合成',
        options: [
          { id: 'A', type: 'green' as const, text: '基础A' },
          { id: 'B', type: 'yellow' as const, text: '基础B' },
        ],
        variantWhen: [{ rule: 'd' as const, use: 'clean' }],
        variants: {
          clean: {
            note: '清廉线变体',
            options: [
              { id: 'A', type: 'green' as const, text: '清淡收场A' },
              { id: 'B', type: 'green' as const, text: '清淡收场B' },
            ],
          },
        },
      };
      const s = makeState({ cleanLine: true });
      const opts = getAvailableOptions(syntheticCp, s);
      expect(opts).toHaveLength(2);
      expect(opts[0].option.text).toContain('清淡收场');
    });

    it('规则 b 激活时 CP4-5 切换为钱芳变体', () => {
      const cp45 = ch4.choicePoints.find((c) => c.id === 'CP4-5')!;
      const s = makeState({ qianfangTriggered: true });
      const opts = getAvailableOptions(cp45, s);
      // 钱芳变体的 C 选项有 lifeStyle 标志
      const cOpt = opts.find((o) => o.option.id === 'C')!;
      expect(cOpt.option.effect?.setFlags).toContain('lifeStyle');
    });
  });

  // ---- shouldInjectNested（v3.2 内容未使用规则 a 嵌套，改用合成 CP 验证引擎能力）----

  describe('shouldInjectNested', () => {
    const syntheticNestedCp: ChoicePoint = {
      id: 'CPX-A',
      title: '合成',
      narration: '合成',
      options: [
        { id: 'A', type: 'green' as const, text: '拒绝' },
        { id: 'B', type: 'yellow' as const, text: '犹豫' },
        { id: 'C', type: 'orange' as const, text: '答应' },
      ],
      nestedWhen: { rule: 'a' as const, after: ['B', 'C'] },
      nested: [{ id: '子A', type: 'orange' as const, text: '利益交换' }],
    };
    const plainCp: ChoicePoint = {
      id: 'CPX-B',
      title: '合成',
      narration: '合成',
      options: [
        { id: 'A', type: 'green' as const, text: 'A' },
        { id: 'B', type: 'yellow' as const, text: 'B' },
      ],
    };

    it('规则 a 激活 + 父选项在 after 列表 → true', () => {
      const s = makeState({ humanDebt: true });
      expect(shouldInjectNested(syntheticNestedCp, 'B', s)).toBe(true);
      expect(shouldInjectNested(syntheticNestedCp, 'C', s)).toBe(true);
    });

    it('规则 a 未激活 → false', () => {
      const s = makeState({ humanDebt: false });
      expect(shouldInjectNested(syntheticNestedCp, 'B', s)).toBe(false);
    });

    it('父选项不在 after 列表 → false', () => {
      const s = makeState({ humanDebt: true });
      expect(shouldInjectNested(syntheticNestedCp, 'A', s)).toBe(false);
    });

    it('无 nestedWhen 的选择点 → false', () => {
      expect(plainCp.nestedWhen).toBeUndefined();
      const s = makeState({ humanDebt: true });
      expect(shouldInjectNested(plainCp, 'B', s)).toBe(false);
    });
  });

  // ---- a/d 不冲突（ADR §3.0.3） ----

  describe('ADR §3.0.3 a/d 不冲突', () => {
    it('cleanLine=true 时 ruleAActive 返回 false（清廉线时债务不成立）', () => {
      const cleanState = makeState({ cleanLine: true, humanDebt: false });
      expect(ruleAActive(cleanState)).toBe(false);
      expect(ruleDActive(cleanState)).toBe(true);
    });

    it('cleanLine=true 时 ruleDActive 返回 true', () => {
      const cleanState = makeState({ cleanLine: true });
      expect(ruleDActive(cleanState)).toBe(true);
    });

    it('humanDebt=true 时 cleanLine 不可能为 true（定义含 !humanDebt）', () => {
      // 这是由 deriveState 的 cleanLine 定义保证的
      // 这里验证谓词层面不矛盾
      const debtState = makeState({ humanDebt: true, cleanLine: false });
      expect(ruleAActive(debtState)).toBe(true);
      expect(ruleDActive(debtState)).toBe(false);
    });
  });

  // ---- 穷举验证：规则 c 锁定正确性 ----

  describe('穷举验证', () => {
    it('规则 c 激活时 CP4-1A/CP4-2A/CP4-3 的 A 选项被锁定', () => {
      const s = makeState({ deepFallCount: 5 }); // 规则 c 激活
      for (const cpId of ['CP4-1A', 'CP4-2A', 'CP4-3']) {
        const cp = ch4.choicePoints.find((c) => c.id === cpId)!;
        const aOpt = cp.options.find((o) => o.id === 'A')!;
        const result = isOptionAvailable(cp, aOpt, s);
        expect(result.available).toBe(false);
        expect(result.lockedBy).toBe('c');
      }
    });

    it('规则 c 激活时非锁定选项不被误锁', () => {
      const s = makeState({ deepFallCount: 5 });
      for (const cp of ch4.choicePoints) {
        for (const opt of cp.options) {
          if (!(opt.lockedBy ?? []).includes('c') && !opt.alwaysAvailable) {
            const result = isOptionAvailable(cp, opt, s);
            expect(result.available).toBe(true);
          }
        }
      }
    });
  });
});
