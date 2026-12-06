/**
 * state.ts —— 状态向量：初始状态、不可变 apply、派生变量结算
 *
 * 派生逻辑对应设计 §3.0.1 与 ADR §5.2。
 * 规则 b/d 的变体切换依赖 qianfangTriggered / cleanLine（由派生得出），
 * 而变体又微调廉洁值，故推导采用定点迭代（最多 4 趟即可收敛）。
 *
 * 生产级改进（spike → 生产）：
 *   1. 去除 import 中的 .ts 后缀（Vite/tsc 不需要）
 *   2. 新增 ConvergenceError（spike 风险#2：不收敛时抛错，而非静默返回）
 *   3. cleanLine 定义含 !humanDebt（spike 修复#2 防回归）
 *   4. applyChoice 不可变（返回新状态，不修改旧值）
 *
 * 迁移来源：src/spike/state.ts（S1.3）
 */
import type { ChapterContent, ChoicePoint, GameState, Option, PlaythroughState } from './types';
import { evalPredicate } from './predicates';
import { createInitialRelations, applyRelationChange } from './relations';
import { createInitialPlaythrough } from './playthrough';
import { applyLockEffect } from './locking';

// ============================================================================
// 常量
// ============================================================================

/** 初始廉洁值（v3.1 ending-matrix 口径：起始 50，全 green 上限 125 截断至 100） */
export const INITIAL_INTEGRITY = 50;

/** 廉洁值下限 */
export const INTEGRITY_MIN = 0;

/** 廉洁值上限 */
export const INTEGRITY_MAX = 100;

/** 定点迭代最大趟数（spike 验证 4 趟内收敛） */
const MAX_ITERATIONS = 4;

// ============================================================================
// 收敛错误（spike 风险#2 缓解）
// ============================================================================

/**
 * 定点迭代未在限定趟数内收敛时抛出。
 * 这意味着变体切换与派生变量之间形成了振荡，需要检查内容数据。
 */
export class ConvergenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConvergenceError';
  }
}

// ============================================================================
// 纯函数
// ============================================================================

/** 廉洁值截断到 [0, 100] */
export function clampIntegrity(v: number): number {
  return Math.max(INTEGRITY_MIN, Math.min(INTEGRITY_MAX, v));
}

/**
 * 创建初始状态。
 * @returns 廉洁值 50（INITIAL_INTEGRITY），全 false flags，全 false/0 派生变量，空 choices
 */
export function createInitialState(): GameState {
  return {
    integrity: INITIAL_INTEGRITY,
    flags: {
      drunkDriving: false,
      gambling: false,
      collusion: false,
      leak: false,
      lifeStyle: false,
      defyInspect: false,
      receivedSevere: false,
    },
    humanDebt: false,
    qianfangTriggered: false,
    deepFallCount: 0,
    receivedCount: 0,
    cleanLine: false,
    choices: {},
    // v2.0 新增（统一调 relations/playthrough 模块的初始化工件，避免漂移）
    relations: createInitialRelations(),
    playthrough: createInitialPlaythrough(),
  };
}

/**
 * 取某选择点『当前生效』的选项集（考虑规则 b/d 变体切换 + 规则 e-h『说不出口』改写）。
 *
 * 规则 e-h（v3.2 承诺升级）：不置灰，命中后改写 text/innerThought/effect。
 * 在选项集解析的最后统一应用，保证渲染（getAvailableOptions）与重算（computeRaw）
 * 走同一逻辑，锁定改写后的效果在 deriveState 重算时仍一致（铁律②）。
 *
 * @param cp 选择点
 * @param state 当前状态（用于判断规则 b/d 是否激活、规则 e-h 是否命中）
 * @returns 生效的选项列表
 */
export function getEffectiveOptions(cp: ChoicePoint, state: GameState): Option[] {
  let resolved: Option[];

  // 路径分流 branch：谓词驱动选择 variants[use]/variants[else]（S2.1）。
  // 必须最先判定，且 StoryRunner 与 computeRaw 用同一谓词，保证两处解析一致（约束 3）。
  if (cp.branch) {
    const branchTrue = evalPredicate(cp.branch.when, state);
    const key = branchTrue ? cp.branch.use : cp.branch.else;
    const variant = cp.variants?.[key];
    // use/else 缺失则回退顶层 options（防御性：不丢选项、不死局）
    resolved = variant ? variant.options : cp.options;
  } else if (cp.variants && cp.variantWhen) {
    // 规则 b/d 变体切换（沿用 spike 逻辑）
    resolved = cp.options;
    for (const vw of cp.variantWhen) {
      if (vw.rule === 'b' && state.qianfangTriggered && cp.variants[vw.use]) {
        resolved = cp.variants[vw.use].options;
        break;
      }
      if (vw.rule === 'd' && state.cleanLine && cp.variants[vw.use]) {
        resolved = cp.variants[vw.use].options;
        break;
      }
    }
  } else {
    resolved = cp.options;
  }

  // 规则 e-h『说不出口』改写（v3.2）：最后统一应用
  return resolved.map((o) => applyLockEffect(o, state));
}

/**
 * skipIf 跳过哨兵常量：因 skipIf 整点跳过的选择点，在 choices 中记录此值。
 * computeRaw 特判此值：直接 integrity += 3 并跳过选项查找（不置位任何 flag），
 * 使「跳过奖励」在下次 deriveState 重算时仍保留（铁律②）。
 */
export const SKIP_SENTINEL = '__SKIP__';

/**
 * 缺席哨兵（模块3 路由分章接力新增）：对「presentIf 为假、整节未出现」的已过 CP，
 * 在跨章接力重算时写入此标记，防止谓词因后续选择翻转而使该 CP「复活」。
 * computeRaw 在选项集中找不到此 id 即无效果跳过（if (!opt) continue），天然兼容。
 * 展示层（renderAdapter.buildEndingSummary）遍历 choices 时须跳过此标记。
 */
export const ABSENT_SENTINEL = '__ABSENT__';

// ============================================================================
// 内部：单趟结算
// ============================================================================

/**
 * 单趟结算（纯函数）。
 *
 * @param choices 已做选择记录
 * @param allChapters 全部章节内容
 * @param hint 用于变体切换的已推导标志（qianfangTriggered / cleanLine）。
 *             首趟传 null 表示不切换变体。
 * @returns 结算后的完整状态向量
 */
function computeRaw(
  choices: Record<string, string>,
  allChapters: ChapterContent[],
  hint: { qianfangTriggered: boolean; cleanLine: boolean } | null,
  playthrough?: PlaythroughState,
): GameState {
  const state = createInitialState();
  // 周目状态不可由 choices 派生（模块3 接力设计），由调用方注入并在重算全程保持；
  // 缺省为初始一周目（模块5 整体测试发现：此前重算会静默丢周目，导致暗线/内心戏门槛失效）
  if (playthrough) state.playthrough = playthrough;
  let integrity = INITIAL_INTEGRITY;
  let receivedCount = 0;
  let deepFallCount = 0;

  for (const ch of allChapters) {
    for (const cp of ch.choicePoints) {
      const optId = choices[cp.id];
      if (!optId) continue;

      // 铁律②：skipIf 跳过哨兵——整点跳过，持久 +3 奖励，不置位任何 flag。
      // 现有 120 测试只使用真实选项 id，此特判对其无影响。
      if (optId === SKIP_SENTINEL) {
        integrity += 3;
        continue;
      }

      // 构建当前 CP 的解析视图（约束③）：
      //   - integrity / receivedCount = 运行累加量（含此前所有章节，不含本 CP 自身）
      //   - flags = 运行累加的关键标志 + 由运行 receivedCount 推导的 receivedSevere
      //   - qianfangTriggered / cleanLine = 定点迭代 hint 的派生标志（供 variantWhen 一致解析）
      //   - relations / playthrough = 运行累加值（供 v2.0 新条件判定）
  const resolveView: GameState = {
        integrity,
        flags: { ...state.flags, receivedSevere: receivedCount >= 4 },
        humanDebt: false,
        qianfangTriggered: hint?.qianfangTriggered ?? false,
        deepFallCount: 0,
        receivedCount,
        cleanLine: hint?.cleanLine ?? false,
        choices: { ...choices },  // 传入已做选择，供 v2.0 条件判定
        relations: { ...state.relations },  // 运行累加的关系值
        playthrough: state.playthrough,  // 周目状态不变
      };
      const opts = getEffectiveOptions(cp, resolveView);
      const opt = opts.find((o) => o.id === optId) ?? cp.nested?.find((o) => o.id === optId);
      if (!opt) continue;

      // 应用主选项效果
      integrity += opt.effect?.integrity ?? 0;
      for (const f of opt.effect?.setFlags ?? []) {
        (state.flags as Record<string, boolean>)[f] = true;
      }
      if (opt.effect?.received) receivedCount += 1;
      // v2.0: 应用关系值变化（统一走 relations.applyRelationChange 截断 [0,10]）
      if (opt.effect?.relations) {
        for (const [key, delta] of Object.entries(opt.effect.relations)) {
          state.relations = applyRelationChange(state.relations, key as keyof typeof state.relations, delta ?? 0);
        }
      }

      // 规则 c 的 deepFall 仅统计前三章（ch.chapter <= 3）的 🟠 深陷
      if (opt.type === 'orange' && ch.chapter <= 3) deepFallCount += 1;

      // 规则 a 嵌套子选项（追加效果，不影响变体/锁定判定）
      const nestedId = choices[`${cp.id}#nested`];
      if (nestedId && cp.nested) {
        const nopt = cp.nested.find((o) => o.id === nestedId);
        if (nopt) {
          integrity += nopt.effect?.integrity ?? 0;
          for (const f of nopt.effect?.setFlags ?? []) {
            (state.flags as Record<string, boolean>)[f] = true;
          }
          if (nopt.effect?.received) receivedCount += 1;
          // v2.0: 嵌套选项也应用关系值变化
          if (nopt.effect?.relations) {
            for (const [key, delta] of Object.entries(nopt.effect.relations)) {
              state.relations = applyRelationChange(state.relations, key as keyof typeof state.relations, delta ?? 0);
            }
          }
        }
      }
    }
  }

  // 廉洁值截断
  integrity = clampIntegrity(integrity);

  // 派生：receivedSevere（收受 >= 4）
  const receivedSevere = receivedCount >= 4;
  (state.flags as Record<string, boolean>).receivedSevere = receivedSevere;

  // 派生：规则 a —— 人情债务成立 = CP1-3≠A 且 CP2-3=C
  const cp13 = choices['CP1-3'];
  const cp23 = choices['CP2-3'];
  state.humanDebt = !!cp13 && cp13 !== 'A' && cp23 === 'C';

  // 派生：规则 b —— 钱芳线触发 = CP3-3∈{B,C}
  const cp33 = choices['CP3-3'];
  state.qianfangTriggered = cp33 === 'B' || cp33 === 'C';

  state.receivedCount = receivedCount;
  state.deepFallCount = deepFallCount;

  // 派生：规则 d —— 清廉线
  // spike 修复#2：加了 !humanDebt，解决 a/d 一致性反例
  // 定义：!anyFlag && integrity >= 80 && !humanDebt
  const anyFlag = Object.values(state.flags).some(Boolean);
  state.cleanLine = !anyFlag && integrity >= 80 && !state.humanDebt;

  state.integrity = integrity;
  state.choices = { ...choices };

  return state;
}

// ============================================================================
// 定点迭代推导（核心）
// ============================================================================

/**
 * 定点迭代推导：首趟不切换变体，其后用已推导标志切换 b/d 变体并复算，直至稳定。
 *
 * spike 风险#2 缓解：若 MAX_ITERATIONS 趟后仍未收敛（integrity/cleanLine 仍在变化），
 * 抛出 ConvergenceError，而非静默返回可能不一致的结果。
 *
 * @param choices 已做选择记录
 * @param allChapters 全部章节内容
 * @returns 收敛后的完整状态向量
 * @throws {ConvergenceError} 当定点迭代未在 MAX_ITERATIONS 趟内收敛
 */
export function deriveState(
  choices: Record<string, string>,
  allChapters: ChapterContent[],
  playthrough?: PlaythroughState,
): GameState {
  let state = computeRaw(choices, allChapters, null, playthrough);

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const next = computeRaw(choices, allChapters, {
      qianfangTriggered: state.qianfangTriggered,
      cleanLine: state.cleanLine,
    }, playthrough);

    // 收敛判定：integrity 和 cleanLine 不再变化
    if (next.integrity === state.integrity && next.cleanLine === state.cleanLine) {
      return next;
    }

    state = next;
  }

  // spike 风险#2：不收敛时抛错，而非静默返回
  throw new ConvergenceError(
    `deriveState 未在 ${MAX_ITERATIONS} 趟内收敛：integrity=${state.integrity}, cleanLine=${state.cleanLine}`,
  );
}

// ============================================================================
// 不可变 apply
// ============================================================================

/**
 * 不可变 apply：记录一次选择并返回新状态（重新结算派生）。
 *
 * 不修改 prev，返回全新状态对象。
 *
 * @param prev 前一状态（不会被修改）
 * @param cp 当前选择点
 * @param optId 选择的选项 id
 * @param allChapters 全部章节内容
 * @returns 新状态（包含新选择 + 重新推导的派生变量）
 */
export function applyChoice(
  prev: GameState,
  cp: ChoicePoint,
  optId: string,
  allChapters: ChapterContent[],
): GameState {
  const choices = { ...prev.choices, [cp.id]: optId };
  return deriveState(choices, allChapters, prev.playthrough);
}
