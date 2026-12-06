/**
 * ruleEngine.ts —— §3.0 四类锁定/解锁规则的纯函数判定
 *
 * 设计 §3.0.2 / ADR §4。所有谓词无副作用、无顺序依赖。
 *
 * 迁移来源：src/spike/ruleEngine.ts（S1.4）
 * 改进：去除 import 中的 .ts 后缀
 */
import type { Availability, ChoicePoint, GameState, Option } from './types';
import { getEffectiveOptions } from './state';

// ============================================================================
// ① 四类规则的纯函数谓词（对应 rules.json 的 when）
// ============================================================================

/**
 * 规则 a：人情债务成立。
 * 激活条件：CP1-3≠A 且 CP2-3=C（已在 deriveState 中推导为 state.humanDebt）。
 * 效果：解锁 CP4-1 的嵌套子选项（利益交换）。
 */
export function ruleAActive(s: GameState): boolean {
  return s.humanDebt;
}

/**
 * 规则 b：钱芳线触发。
 * 激活条件：CP3-3∈{B,C}（已在 deriveState 中推导为 state.qianfangTriggered）。
 * 效果：CP4-5 / CP5-4 切换钱芳专属情境变体。
 */
export function ruleBActive(s: GameState): boolean {
  return s.qianfangTriggered;
}

/**
 * 规则 c：退路焊死。
 * 激活条件：前三章 🟠 深陷累计 >= 4 或 收受严重标志（receivedSevere）。
 * 效果：锁定 CP4-1/4-2/4-3 的 A（抽身）选项。
 * 注意：这是唯一实际置灰选项的规则。
 */
export function ruleCActive(s: GameState): boolean {
  return s.deepFallCount >= 4 || s.flags.receivedSevere;
}

/**
 * 规则 d：清廉线差异。
 * 激活条件：无 7 位关键标志 且 廉洁值 >= 80 且 无人情债务。
 * 效果：围猎方退散、trap 淡化、CP4-1.C 改为清淡收场。
 */
export function ruleDActive(s: GameState): boolean {
  return s.cleanLine;
}

/**
 * 按规则 id 查询是否激活。
 * @param id 规则 id（a/b/c/d）
 * @param s 当前状态
 */
export function isRuleActive(id: 'a' | 'b' | 'c' | 'd', s: GameState): boolean {
  switch (id) {
    case 'a': return ruleAActive(s);
    case 'b': return ruleBActive(s);
    case 'c': return ruleCActive(s);
    case 'd': return ruleDActive(s);
  }
}

// ============================================================================
// ② 运行时可用性判定
// ============================================================================

/**
 * 判定单个选项是否可用。
 *
 * 优先级：
 *   1. alwaysAvailable → 恒可用（最高优先级，如 CP4-4.A 叫代驾）
 *   2. lockedBy 含 'c' 且规则 c 激活 → 不可用
 *   3. 其他情况 → 可用
 *
 * ADR §4：仅规则 c 实际置灰（锁定抽身类 A）；a=unlock 嵌套、b/d=variant，均不置灰。
 *
 * @param _cp 选择点（当前未使用，保留接口兼容）
 * @param opt 待判定的选项
 * @param s 当前状态
 * @returns 可用性判定结果
 */
export function isOptionAvailable(_cp: ChoicePoint, opt: Option, s: GameState): Availability {
  // alwaysAvailable 优先级最高
  if (opt.alwaysAvailable) return { available: true };

  // 检查 lockedBy 中的每条规则
  for (const r of opt.lockedBy ?? []) {
    // 只有规则 c 是『锁定』型；a/b/d 不在此置灰
    if (r === 'c' && ruleCActive(s)) {
      return { available: false, lockedBy: 'c' };
    }
  }

  return { available: true };
}

/**
 * 取某选择点『当前可用选项列表』（含变体切换 + 锁定判定）。
 *
 * 先通过 getEffectiveOptions 获取当前生效的选项集（考虑规则 b/d 变体切换），
 * 再对每个选项调用 isOptionAvailable 判定可用性。
 *
 * @param cp 选择点
 * @param s 当前状态
 * @returns 选项 + 可用性判定的数组，供渲染与无死局校验使用
 */
export function getAvailableOptions(
  cp: ChoicePoint,
  s: GameState,
): Array<{ option: Option; availability: Availability }> {
  const opts = getEffectiveOptions(cp, s);
  return opts.map((option) => ({
    option,
    availability: isOptionAvailable(cp, option, s),
  }));
}

// ============================================================================
// ③ 规则 a 嵌套注入判定
// ============================================================================

/**
 * 规则 a 嵌套注入判定：若人情债务成立，且父选项在 after 列表中，
 * 则注入 nested 子选项。
 *
 * @param cp 选择点
 * @param parentOptId 父选项 id（玩家刚选的选项）
 * @param s 当前状态
 * @returns 是否应注入嵌套子选项
 */
export function shouldInjectNested(
  cp: ChoicePoint,
  parentOptId: string,
  s: GameState,
): boolean {
  if (!cp.nestedWhen || cp.nestedWhen.rule !== 'a') return false;
  if (!ruleAActive(s)) return false;
  return cp.nestedWhen.after.includes(parentOptId);
}
