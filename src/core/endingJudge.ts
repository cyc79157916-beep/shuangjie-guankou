/**
 * endingJudge.ts —— 结局判定模块（v3.1 结局判定矩阵口径）
 *
 * ============================================================================
 * 判定规则摘要（依据 content/v3/rules/ending-matrix.json v3.1，即 v3.1 审核意见书
 * 第三节给出的 E1-E6 判定矩阵；2026-09-09 主理人裁定以此为准，替换 v1.2 §4.1 旧口径）
 * ============================================================================
 * 输入：GameState（廉洁值 integrity ∈ [0,100]，起始 50；6 关键标志位 + 派生 receivedSevere）
 * 输出：JudgeResult { endingId, reason, sideLineReview, baseTier, adjustments, repented }
 *
 * 1) 廉洁值分段（基础档）
 *      integrity ≥ 80 且无任何标志            → E1 完美
 *      50 ≤ integrity ≤ 79                   → E2 轻微
 *      30 ≤ integrity ≤ 49                   → E3 警告（仅轻微收受、无关键标志）
 *      10 ≤ integrity ≤ 29                   → E4 严重
 *      integrity < 10                        → E5 开除
 *      （E6 不经由分段产生，仅由酒驾一票否决触发）
 *
 * 2) 酒驾一票否决
 *      flags.drunkDriving === true → 直接 E6，跳过其余判定。
 *
 * 3) 标志位规则（ending-matrix.json flagRules）
 *      leak / gambling   → 封顶 E4（单独触发时结局严重度下限为 E4）
 *      lifeStyle         → 降一档（在基础档上加重一级；仅 CP4-5 单独赴约置位）
 *      collusion         → 加重一档，且不享受终局悔悟从轻
 *      defyInspect       → 加重一档，且不享受终局悔悟从轻
 *      receivedSevere    → 下限 E4（E3 行『仅轻微收受』排除收受严重）
 *      repentance        → 终局悔悟可提升一档（E5→E4），但不得抵消
 *                          leak/gambling/drunkDriving；collusion/defyInspect 置位时不可用
 *      ⚠️ repentance 缺口：当前 FlagKey 未含 repentance 且 v3.2 内容未置位，
 *         规则结构已实现（judgeEndingWithRepentance），待内容侧定义来源后接入。
 *
 * 4) 最终结局 = 基础档经标志规则调整后的结果，上限 E5（E6 仅酒驾）。
 */
import type { EndingDef, EndingId, FlagKey, GameState, SummaryData } from './types';

// ============================================================================
// 结局定义（设计 v1.2 §4）
// ============================================================================

/** 6 个结局定义（E1=最轻 → E6=最重） */
const endingFiles = import.meta.glob('../../content/v3/rules/ending-matrix.json', {
  eager: true, import: 'default',
}) as Record<string, { endingMatrix: Record<EndingId, {
  title: string; description: string; regulationRefs: string[];
}> }>;
const definitions = Object.values(endingFiles)[0].endingMatrix;
export const ENDINGS = Object.fromEntries(
  (['E1', 'E2', 'E3', 'E4', 'E5', 'E6'] as EndingId[]).map((id, index) => [id, {
    id, severity: index + 1, ...definitions[id],
  }]),
) as Record<EndingId, EndingDef>;

// ============================================================================
// 标志规则（v3.1 ending-matrix.json flagRules）
// ============================================================================

/**
 * 标志 → 结局严重度『下限』（封顶档）。
 * leak / gambling 单独触发时将结局锁定至 E4；receivedSevere（收受严重，
 * 由 receivedCount>=4 派生，不在 FlagKey 枚举中）下限 E4（E3 行『仅轻微收受』排除）。
 */
const FLAG_SEVERITY_FLOOR: Partial<Record<FlagKey | 'receivedSevere', number>> = {
  leak: 4,
  gambling: 4,
  receivedSevere: 4,
};

/** 加重一档的标志（在基础档上 +1 严重度）：lifeStyle 降一档；collusion / defyInspect 加重一档 */
const FLAG_SEVERITY_PLUS_ONE: FlagKey[] = ['lifeStyle', 'collusion', 'defyInspect'];

/** 置位后不得享受终局悔悟从轻的标志 */
const REPENTANCE_BLOCKING_FLAGS: FlagKey[] = ['collusion', 'defyInspect'];

// ============================================================================
// 廉洁值分段
// ============================================================================

/**
 * 按廉洁值确定结局基础档（v3.1 矩阵 integrityRange 列）。
 *
 * - E1（完美）：integrity >= 80 且无任何标志
 * - E2（轻微）：integrity 50-79
 * - E3（警告）：integrity 30-49
 * - E4（严重）：integrity 10-29
 * - E5（开除）：integrity < 10
 * - E6 不由分段产生，仅酒驾一票否决触发
 *
 * @param integrity 廉洁值（已截断到 [0, 100]）
 * @param hasAnyFlag 是否有任何关键标志（影响 E1 判定）
 */
function getIntegrityEnding(integrity: number, hasAnyFlag: boolean): EndingId {
  if (integrity >= 80 && !hasAnyFlag) return 'E1';
  if (integrity >= 50) return 'E2';
  if (integrity >= 30) return 'E3';
  if (integrity >= 10) return 'E4';
  return 'E5';
}

// ============================================================================
// 支线回顾（设计 v1.2 §5.3 支线回顾板块）
// ============================================================================

/** 支线状态：未触发 / 苗头 / 深陷 */
export type SideLineStatus = '未触发' | '苗头' | '深陷';

/** 单条支线回顾 */
export interface SideLine {
  name: string;
  status: SideLineStatus;
}

/** 支线回顾集合 */
export interface SideLineReview {
  lines: SideLine[];
}

/**
 * 由 GameState 派生五支线状态（设计 §5.3）。
 * 张伟线=人情债务；钱芳线=钱芳触发；妻子线/刘总线=收受派生；老领导线=正向提醒（恒未触发）。
 */
function computeSideLines(state: GameState): SideLineReview {
  const receivedStatus: SideLineStatus = state.flags.receivedSevere
    ? '深陷'
    : state.receivedCount > 0
      ? '苗头'
      : '未触发';
  return {
    lines: [
      { name: '张伟线', status: state.humanDebt ? '深陷' : '未触发' },
      { name: '钱芳线', status: state.qianfangTriggered ? '深陷' : '未触发' },
      { name: '妻子线', status: receivedStatus },
      { name: '刘总线', status: receivedStatus },
      { name: '老领导线', status: '未触发' },
    ],
  };
}

// ============================================================================
// 判定结果类型
// ============================================================================

/**
 * 标志规则调整（结构化判定信息）。
 * 与 reason 文本同源生成，供结果页「判定理由」板块直接消费，避免解析文本。
 */
export interface EndingAdjustment {
  /** 触发调整的标志；'multiDefyInspect' 为「多项标志 + defyInspect」组合规则（矩阵 E5 行） */
  flag: FlagKey | 'receivedSevere' | 'multiDefyInspect';
  /** 调整类型：floor=封顶档（严重度下限 E4）；plusOne=加重一档；comboE5=组合直判 E5 */
  kind: 'floor' | 'plusOne' | 'comboE5';
}

/** 结局判定结果（设计 v1.2 §4；主理人 S4 交付契约） */
export interface JudgeResult {
  /** 结局 id（E1=最轻 → E6=最重） */
  endingId: EndingId;
  /** 人类可读的判定理由（酒驾一票否决 / 标志下限 / 廉洁值分段） */
  reason: string;
  /** 五支线回顾状态 */
  sideLineReview: SideLineReview;
  /** 廉洁值分段基础档（E6 酒驾一票否决路径为 null——不经由分段产生） */
  baseTier: EndingId | null;
  /** 命中的标志规则调整（结构化，与 reason 同源） */
  adjustments: EndingAdjustment[];
  /** 终局悔悟是否生效（提升一档） */
  repented: boolean;
}

// ============================================================================
// 结局判定（核心）
// ============================================================================

/** 结局 id → 严重程度数值（用于比较） */
function severityValue(id: EndingId): number {
  return ENDINGS[id].severity;
}

/** 严重程度数值 → 结局 id（截断到 [1,6]） */
function endingFromSeverity(sev: number): EndingId {
  const clamped = Math.max(1, Math.min(6, Math.round(sev)));
  return `E${clamped}` as EndingId;
}

/** 是否有任何关键标志（影响 E1 判定） */
function hasAnyFlagSet(state: GameState): boolean {
  return (
    state.flags.drunkDriving ||
    state.flags.gambling ||
    state.flags.collusion ||
    state.flags.leak ||
    state.flags.lifeStyle ||
    state.flags.defyInspect ||
    state.flags.receivedSevere
  );
}

/**
 * 构建判定理由文本。
 *
 * 仅供非酒驾路径调用：酒驾一票否决在 judgeEndingWithRepentance 首步拦截并
 * 生成专属理由（E6 不经由廉洁值分段产生，不伪造『基础档 E6』文本）。
 */
function buildReason(
  state: GameState,
  endingId: EndingId,
  baseTierId: EndingId,
  adjustments: string[],
  repented: boolean,
): string {
  const parts = [
    `廉洁值 ${state.integrity} 基础档为 ${baseTierId}（${ENDINGS[baseTierId].title}）`,
  ];
  if (adjustments.length > 0) {
    parts.push(`标志规则调整：${adjustments.join('；')}`);
  }
  if (repented) {
    parts.push('终局悔悟，提升一档');
  }
  parts.push(`最终判定 → ${endingId}（${ENDINGS[endingId].title}）。`);
  return parts.join('；');
}

/**
 * 判定最终结局（含终局悔悟参数）。
 *
 * 判定顺序（v3.1 结局判定矩阵）：
 *   1. 酒驾一票否决：drunkDriving === true → 强制 E6
 *   2. 廉洁值基础档：E1 ≥80 无标志 / E2 50-79 / E3 30-49 / E4 10-29 / E5 <10
 *   3. 标志规则：leak/gambling/receivedSevere 封顶 E4；lifeStyle/collusion/defyInspect 各加重一档；
 *      多项标志 + defyInspect → E5
 *   4. 终局悔悟（repentance=true 时）：提升一档，但不得抵消 leak/gambling 的 E4 下限，
 *      collusion/defyInspect 置位时不可用（drunkDriving 已在第 1 步拦截）
 *   5. 严重度上限 E5（E6 仅由酒驾产生）
 *
 * ⚠️ repentance 内容缺口：当前 FlagKey 未含 repentance 且 v3.2 内容未置位，
 *    judgeEnding 恒以 repentance=false 调用；待内容侧定义悔悟来源后接入。
 *
 * @param state 当前游戏状态
 * @param repentance 终局悔悟是否成立（当前无内容来源，恒 false）
 * @returns 判定结果 { endingId, reason, sideLineReview }
 */
export function judgeEndingWithRepentance(state: GameState, repentance: boolean): JudgeResult {
  // —— 1. 酒驾一票否决（专属理由，不伪造分段基础档）——
  if (state.flags.drunkDriving) {
    return {
      endingId: 'E6',
      reason: `酒驾一票否决，直接判定 E6（${ENDINGS.E6.title}）：drunkDriving 标志触发，廉洁值分段与标志规则均跳过。`,
      sideLineReview: computeSideLines(state),
      baseTier: null,
      adjustments: [],
      repented: false,
    };
  }

  // —— 2. 廉洁值基础档 ——
  const hasAnyFlag = hasAnyFlagSet(state);
  const baseTierId = getIntegrityEnding(state.integrity, hasAnyFlag);
  let sev = severityValue(baseTierId);
  const adjustments: string[] = [];
  const adjustmentEntries: EndingAdjustment[] = [];

  // —— 3. 标志规则 ——
  // 3a. 封顶档（leak/gambling/receivedSevere → 严重度下限 E4）
  for (const [fk, floor] of Object.entries(FLAG_SEVERITY_FLOOR)) {
    if ((state.flags as Record<string, boolean>)[fk] && sev < floor) {
      sev = floor;
      adjustments.push(`${fk} 触发，封顶 E${floor}`);
      adjustmentEntries.push({ flag: fk as FlagKey | 'receivedSevere', kind: 'floor' });
    }
  }
  // 3b. 加重一档（lifeStyle 降一档；collusion/defyInspect 加重一档）
  for (const fk of FLAG_SEVERITY_PLUS_ONE) {
    if (state.flags[fk]) {
      sev += 1;
      adjustments.push(`${fk} 触发，加重一档`);
      adjustmentEntries.push({ flag: fk, kind: 'plusOne' });
    }
  }
  // 3c. 多项标志 + defyInspect → E5（矩阵 E5 行）
  const flagCount =
    (['drunkDriving', 'gambling', 'collusion', 'leak', 'lifeStyle', 'defyInspect'] as FlagKey[])
      .filter((fk) => state.flags[fk]).length + (state.flags.receivedSevere ? 1 : 0);
  if (flagCount >= 2 && state.flags.defyInspect && sev < 5) {
    sev = 5;
    adjustments.push('多项标志 + defyInspect（对抗审查），判定 E5');
    adjustmentEntries.push({ flag: 'multiDefyInspect', kind: 'comboE5' });
  }

  // —— 4. 终局悔悟：提升一档（不得抵消 leak/gambling 下限；collusion/defyInspect 置位时不可用）——
  let repented = false;
  if (repentance && sev > 1) {
    const blocked = REPENTANCE_BLOCKING_FLAGS.some((fk) => state.flags[fk]);
    if (!blocked) {
      const hardFloor = state.flags.leak || state.flags.gambling ? 4 : 1;
      const newSev = Math.max(sev - 1, hardFloor);
      repented = newSev < sev;
      sev = newSev;
    }
  }

  // —— 5. 上限 E5（E6 仅酒驾一票否决）——
  sev = Math.min(sev, 5);
  const finalEnding = endingFromSeverity(sev);

  return {
    endingId: finalEnding,
    reason: buildReason(state, finalEnding, baseTierId, adjustments, repented),
    sideLineReview: computeSideLines(state),
    baseTier: baseTierId,
    adjustments: adjustmentEntries,
    repented,
  };
}

/**
 * 判定最终结局（标准入口，等价于 judgeEndingWithRepentance(state, false)）。
 *
 * @param state 当前游戏状态
 * @returns 判定结果 { endingId, reason, sideLineReview }
 */
export function judgeEnding(state: GameState): JudgeResult {
  return judgeEndingWithRepentance(state, false);
}

// ============================================================================
// 警示总结数据生成（保留：结局判定 + 复盘数据，供调用方按需使用）
// ============================================================================

/**
 * 生成警示总结数据（设计 §5.3）。
 *
 * 在结局判定后调用，汇总玩家全程选择与最终状态，供警示总结界面展示。
 *
 * @param state 最终游戏状态
 * @param regulationRefs 涉及的法规引用列表（从选择点中收集，可空）
 * @returns 警示总结数据
 */
export function buildSummary(state: GameState, regulationRefs: string[] = []): SummaryData {
  const result = judgeEnding(state);
  const ending = ENDINGS[result.endingId];

  const triggeredFlags: FlagKey[] = [];
  const flagKeys: FlagKey[] = [
    'drunkDriving',
    'gambling',
    'collusion',
    'leak',
    'lifeStyle',
    'defyInspect',
  ];
  for (const fk of flagKeys) {
    if (state.flags[fk]) triggeredFlags.push(fk);
  }

  // 法规引用去重
  const uniqueRegRefs = [...new Set(regulationRefs)].sort();

  return {
    finalIntegrity: state.integrity,
    ending,
    triggeredFlags,
    receivedCount: state.receivedCount,
    deepFallCount: state.deepFallCount,
    humanDebt: state.humanDebt,
    qianfangTriggered: state.qianfangTriggered,
    cleanLine: state.cleanLine,
    choices: { ...state.choices },
    regulationRefs: uniqueRegRefs,
  };
}
