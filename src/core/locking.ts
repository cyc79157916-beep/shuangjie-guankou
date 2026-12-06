/**
 * locking.ts —— 锁定机制（v3.2新增）
 *
 * 实现"承诺升级"锁定机制：
 * 前面怎么选，后面就只能顺着走
 * 锁定表现：不是灰色置灰，而是"说不出口"
 *
 * 模块2 修正（2026-09-09）：规则命中的定位方式由「文本匹配」改为「声明式 lockedBy」——
 * 内容层在哪个选项上声明 lockedBy:[e-h]，命中条件成立时该选项即被改写。
 * 原文本匹配（如须包含『严词拒绝』）过于脆弱，与 v3.2 实际文案脱节导致规则永不触发。
 */
import type { GameState, Option } from './types';

// ============================================================================
// 锁定规则定义
// ============================================================================

export interface LockRule {
  id: string;
  name: string;
  condition: (state: GameState) => boolean;
  effect: (option: Option, state: GameState) => Option;
}

/**
 * 锁定规则表
 */
export const LOCK_RULES: Record<string, LockRule> = {
  // 规则e：面子锁定（第一章给过张伟面子）
  e: {
    id: 'e',
    name: '面子锁定',
    condition: (state) => state.relations.zhangweiTrust >= 2,
    effect: (option, _state) => ({
      ...option,
      text: '我……我再想想。',
      innerThought: '你想拒绝，但想到之前帮过他，话到嘴边说不出口。',
      effect: { ...option.effect, integrity: -1 }, // 实际效果降低
    }),
  },

  // 规则f：人情锁定（第二章答应张伟吃饭）
  f: {
    id: 'f',
    name: '人情锁定',
    condition: (state) => state.choices['CP2-2B'] === 'A',
    effect: (option, _state) => ({
      ...option,
      text: '我……我不能说。',
      innerThought: '你想拒绝，但想到之前答应过他，话到嘴边说不出口。',
      effect: { ...option.effect, integrity: -2 }, // 实际效果降低
    }),
  },

  // 规则g：从众锁定（从众/收受行为累计≥2次）
  g: {
    id: 'g',
    name: '从众锁定',
    condition: (state) => {
      // 口径修正（2026-09-13）：选项字母≠颜色（见 achievements.ts B7 注释：
      // 大量 B 是 green 拒绝、C 常是 orange 深陷），按字母统计 B/C 与『从众』语义矛盾。
      // 改为与字母无关的派生计数：receivedCount（收受礼品/礼金次数，由 effect.received
      // 在 deriveState 重算中派生）≥2 视为『一直从众/收受』，阈值与 rules.json
      // 规则 g 的 followCount>=2 一致。内容侧只需声明 lockedBy:['g']。
      return state.receivedCount >= 2;
    },
    effect: (option, _state) => ({
      ...option,
      text: '我……我最近挺忙的。',
      innerThought: '你想划清界限，但想到之前一直从众，话到嘴边说不出口。',
      effect: { ...option.effect, integrity: -1 }, // 实际效果降低
    }),
  },

  // 规则h：家庭锁定（妻子怀疑度≥3）
  h: {
    id: 'h',
    name: '家庭锁定',
    condition: (state) => state.relations.wifeSuspicion >= 3,
    effect: (option, _state) => ({
      ...option,
      text: '我……我……',
      innerThought: '你想隐瞒，但看着妻子的眼睛，你发现再也骗不下去了。',
      effect: { ...option.effect, integrity: -2 }, // 实际效果降低
    }),
  },
};

// ============================================================================
// 锁定判定
// ============================================================================

/**
 * 检查选项是否被锁定
 */
export function isOptionLocked(option: Option, state: GameState): boolean {
  if (!option.lockedBy) return false;

  return option.lockedBy.some(ruleId => {
    const rule = LOCK_RULES[ruleId];
    return rule && rule.condition(state);
  });
}

/**
 * 应用锁定效果（"说不出口"表现）
 */
export function applyLockEffect(option: Option, state: GameState): Option {
  if (!option.lockedBy) return option;

  let result = option;
  for (const ruleId of option.lockedBy) {
    const rule = LOCK_RULES[ruleId];
    if (rule && rule.condition(state)) {
      result = rule.effect(result, state);
    }
  }

  return result;
}

/**
 * 获取锁定原因（用于显示）
 *
 * 与 applyLockEffect 同口径：命中规则按声明顺序依次改写、最后一个生效，
 * 故原因展示也返回最后一个命中的规则名（多规则命中时不与改写结果脱节）。
 */
export function getLockReason(option: Option, state: GameState): string | null {
  if (!option.lockedBy) return null;

  let reason: string | null = null;
  for (const ruleId of option.lockedBy) {
    const rule = LOCK_RULES[ruleId];
    if (rule && rule.condition(state)) {
      reason = rule.name;
    }
  }

  return reason;
}

// ============================================================================
// 锁定统计
// ============================================================================

/**
 * 统计当前激活的锁定规则
 */
export function getActiveLockRules(state: GameState): LockRule[] {
  return Object.values(LOCK_RULES).filter(rule => rule.condition(state));
}

/**
 * 获取锁定描述（用于章末回顾）
 */
export function getLockDescription(state: GameState): string[] {
  const activeRules = getActiveLockRules(state);
  return activeRules.map(rule => {
    // 2026-09-14 体验打磨：章末回顾改为纯叙事句，不出现「XX锁定」规则名（避免元信息出戏）。
    // 文案口径待党建工作部审定。
    switch (rule.id) {
      case 'e':
        return '你之前帮过张伟的忙。如今再面对他，拒绝的话到了嘴边，又咽了回去。';
      case 'f':
        return '你答应过张伟的事还欠着。如今想反悔，话却怎么也说不出口。';
      case 'g':
        return '你之前一次次随了大流。如今想划清界限，才发现已经开不了口。';
      case 'h':
        return '妻子的眼神已经不一样了。隐瞒的话，你再也说不出口。';
      default:
        return rule.name;
    }
  });
}
