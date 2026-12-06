/**
 * predicates.ts —— 谓词引擎（S2.2）
 *
 * 纯函数谓词注册表。内容层（skipIf / presentIf / branch.when）只写谓词 id 字符串，
 * 绝不写任意表达式，保证可测、可审计、可送审（ADR §6 中性事项 + 设计 §6.1 AI 边界）。
 *
 * 注册的 3 个谓词对应 Sprint 2 三类新机制：
 *   - receivedCountIsZero      → CP5-2 skipIf（无收受则跳过 +3）
 *   - qianfangTriggered        → CP5-4 presentIf（钱芳线触发才出现）
 *   - integrityGe50AndNoFlags   → CP5-1 branch（≥50 且无关键标志 → 廉洁提醒 pathA）
 *
 * 新增谓词必须在此注册并单测（设计 §6.1：AI 不生成判定逻辑，判定由人工预设）。
 */
import type { FlagKey, GameState } from './types';

// ============================================================================
// 关键标志位集合（types.FlagKey 枚举的 6 项）
// ============================================================================

/**
 * 6 个关键标志位（types.ts FlagKey 枚举）。
 * receivedSevere 由 receivedCount>=4 派生，单独处理（见 integrityGe50AndNoFlags）。
 */
const KEY_FLAGS: FlagKey[] = [
  'drunkDriving',
  'gambling',
  'collusion',
  'leak',
  'lifeStyle',
  'defyInspect',
];

// ============================================================================
// 谓词实现
// ============================================================================

/**
 * 收受次数是否为 0。
 * CP5-2 skipIf：此前无任何收受 → 整点跳过，廉洁值 +3（奖励一贯清廉）。
 */
export function receivedCountIsZero(s: GameState): boolean {
  return s.receivedCount === 0;
}

/**
 * 钱芳线是否触发（CP3-3 ∈ {B, C}）。
 * CP5-4 presentIf：仅钱芳线触发时整节出现；否则不出现，章节以 CP5-5 收束。
 */
export function qianfangTriggered(s: GameState): boolean {
  return s.qianfangTriggered === true;
}

/**
 * 廉洁值 ≥ 50 且关键标志位均未置位（含收受严重标志 receivedSevere）。
 *
 * 采用保守口径（设计 §6.1 + §3.1.2 关键标志位系统将"收受严重"列为关键标志之一）：
 * 廉洁值 ≥ 50，且 6 个关键 FlagKey 全 false，且 receivedSevere 为 false。
 * 该谓词决定 CP5-1 的分流：真 → pathA（工作群廉洁提醒），假 → pathB（纪检组约谈）。
 */
export function integrityGe50AndNoFlags(s: GameState): boolean {
  const anyKeyFlag = KEY_FLAGS.some((f) => s.flags[f]);
  return s.integrity >= 50 && !anyKeyFlag && !s.flags.receivedSevere;
}

/**
 * integrityGe50AndNoFlags 的反谓词（2026-09-14 体验优化）。
 * 用于 CP5-3/CP5-4B 的 presentIf：高廉洁无标志玩家不出现「被调查」桥段
 * （老领导提醒"走得近"、纪检谈话"多次接触"对该玩家内容矛盾），
 * 用 presentIf（缺席哨兵，无 +3）而非 skipIf（+3 会扰动结局分档）。
 */
export function integrityBelow50OrHasFlags(s: GameState): boolean {
  return !integrityGe50AndNoFlags(s);
}

// ============================================================================
// v2.0 新增谓词
// ============================================================================

/** 周目 ≥ 2（二周目解锁暗线） */
export function playthroughGte2(s: GameState): boolean {
  return s.playthrough.current >= 2;
}

/** 周目 ≥ 3（三周目解锁NPC内心戏） */
export function playthroughGte3(s: GameState): boolean {
  return s.playthrough.current >= 3;
}

/** CP2-2A 选择了 A（拒绝） */
export function cp2_2a_choseA(s: GameState): boolean {
  return s.choices['CP2-2A'] === 'A';
}

/** CP4-1A 选择了 A（觉得不妥） */
export function cp4_1a_choseA(s: GameState): boolean {
  return s.choices['CP4-1A'] === 'A';
}

/** CP4-2A 选择了 A（拒绝透露） */
export function cp4_2a_choseA(s: GameState): boolean {
  return s.choices['CP4-2A'] === 'A';
}

/**
 * CP4-1B 选择了留下（未拒宴）。
 * 用于 CP4-2A/CP4-2B/CP4-3/CP4-4/CP4-5B 的 presentIf（2026-09-24 拒宴链路修复）：
 * CP4-1B 选 B『真不了，我家里还有事』的玩家已离场回家，酒桌/牌局/酒驾/妻子质问
 * 「天天这么晚回来」等桥段对该玩家内容矛盾，整节不出现（缺席哨兵，无 ±分，
 * 拒宴本身的 +2 已在 CP4-1B 结算，不用 skipIf 避免 +3 扰动结局分档）。
 */
export function cp4_1b_stayed(s: GameState): boolean {
  return s.choices['CP4-1B'] !== 'B';
}

/** 收受次数 ≥ 1（妻子线触发条件） */
export function receivedCountGte1(s: GameState): boolean {
  return s.receivedCount >= 1;
}

/** 张伟承诺已建立 */
export function zhangweiPromiseMade(s: GameState): boolean {
  return s.choices['CP2-3'] === 'C' || s.choices['CP2-2B'] === 'C';
}

/** 组织关注度 ≥ 2 */
export function orgAttentionGte2(s: GameState): boolean {
  return s.relations.orgAttention >= 2;
}

/** 组织关注度 ≥ 3 */
export function orgAttentionGte3(s: GameState): boolean {
  return s.relations.orgAttention >= 3;
}

/** 妻子怀疑度 ≥ 2 */
export function wifeSuspicionGte2(s: GameState): boolean {
  return s.relations.wifeSuspicion >= 2;
}

/** 钱芳纠缠度 ≥ 1 */
export function qianfangEntangleGte1(s: GameState): boolean {
  return s.relations.qianfangEntangle >= 1;
}

/** 张伟信任值 ≥ 3 */
export function zhangweiTrustGte3(s: GameState): boolean {
  return s.relations.zhangweiTrust >= 3;
}

// ============================================================================
// 注册表
// ============================================================================

/** 谓词 id → 纯函数 的注册表。内容层只能引用这里注册过的 id。 */
export const PREDICATES: Record<string, (s: GameState) => boolean> = {
  receivedCountIsZero,
  qianfangTriggered,
  integrityGe50AndNoFlags,
  integrityBelow50OrHasFlags,
  // v2.0
  playthroughGte2,
  playthroughGte3,
  cp2_2a_choseA,
  cp4_1a_choseA,
  cp4_2a_choseA,
  cp4_1b_stayed,
  receivedCountGte1,
  zhangweiPromiseMade,
  orgAttentionGte2,
  orgAttentionGte3,
  wifeSuspicionGte2,
  qianfangEntangleGte1,
  zhangweiTrustGte3,
};

// ============================================================================
// 求值入口
// ============================================================================

/**
 * 求谓词值。
 * @param id 谓词 id（内容层书写的字符串）
 * @param s 当前状态
 * @returns 谓词真假
 * @throws 当 id 未注册时抛出 Error('未注册谓词: ' + id)
 */
export function evalPredicate(id: string, s: GameState): boolean {
  const fn = PREDICATES[id];
  if (!fn) {
    throw new Error('未注册谓词: ' + id);
  }
  return fn(s);
}
