/**
 * darklines.ts —— 暗线 / NPC 内心戏触发判定（模块2 v3.2 新增）
 *
 * 纯函数模块，引擎层「可查询」能力：
 *   - 暗线（darklines.json，8 条）：按 condition 阈值 + unlockPlaythrough 周目门槛触发；
 *     通常在一章结束后由表现层查询展示（UI 组件属模块6，本模块不含渲染）。
 *   - 内心戏（innerVoice.json，15 条）：三周目解锁，按 choicePoint id 关联。
 *
 * 本模块不读不写状态，不做持久化；周目推进见 playthrough.ts，
 * 周目状态持久化见 utils/storage.ts。
 */
import type {
  DarkLine,
  DarkLineCondition,
  GameState,
  InnerVoice,
  RelationKey,
} from './types';

// ============================================================================
// 条件求值
// ============================================================================

/** 暗线条件键 → 状态取值（关系值键从 state.relations 取，其余取 GameState 顶层数值字段） */
const RELATION_CONDITION_KEYS = new Set<string>([
  'zhangweiTrust',
  'wifeSuspicion',
  'wifeExpectation',
  'qianfangEntangle',
  'orgAttention',
]);

/** 可引用的标志位键（6 关键标志 + 派生 receivedSevere），布尔比较 */
const FLAG_CONDITION_KEYS = new Set<string>([
  'drunkDriving',
  'gambling',
  'collusion',
  'leak',
  'lifeStyle',
  'defyInspect',
  'receivedSevere',
]);

/**
 * 解析暗线条件键对应的当前值。
 * 特殊键 'always' 恒 true（如 D8 结局判定前恒触发）。
 * 未识别的键返回 null（调用方视为条件不成立；合法性由 checkNarrativeInvariants 保证）。
 */
function resolveConditionValue(key: string, state: GameState): number | boolean | null {
  if (key === 'always') return true;
  if (RELATION_CONDITION_KEYS.has(key)) {
    return state.relations[key as RelationKey];
  }
  if (FLAG_CONDITION_KEYS.has(key)) {
    return (state.flags as Record<string, boolean>)[key];
  }
  switch (key) {
    case 'receivedCount':
      return state.receivedCount;
    case 'deepFallCount':
      return state.deepFallCount;
    case 'integrity':
      return state.integrity;
    default:
      return null;
  }
}

/**
 * 求值单条暗线触发条件。
 */
export function evaluateDarkLineCondition(
  condition: DarkLineCondition,
  state: GameState,
): boolean {
  const actual = resolveConditionValue(condition.key, state);
  if (actual === null) return false;
  const expected = condition.value;
  // 布尔键（标志位 / always）：仅支持 == 比较，且期望值必须是布尔字面量。
  // 不用 Boolean(expected) 强转：Boolean('false')===true，字符串/数字期望值会被误判为真。
  if (typeof actual === 'boolean') {
    if (condition.op !== '==') return false;
    if (typeof expected !== 'boolean') {
      console.warn(
        `[darklines] 布尔条件键 "${condition.key}" 的期望值应为布尔字面量，收到：${JSON.stringify(expected)}，条件视为不成立`,
      );
      return false;
    }
    return actual === expected;
  }
  switch (condition.op) {
    case '>=':
      return actual >= Number(expected);
    case '<=':
      return actual <= Number(expected);
    case '>':
      return actual > Number(expected);
    case '<':
      return actual < Number(expected);
    case '==':
      return actual === Number(expected);
    default:
      return false;
  }
}

// ============================================================================
// 暗线触发查询
// ============================================================================

/**
 * 取某章结束后应触发的暗线列表。
 *
 * 触发规则：
 *   1. 暗线所属章节 === chapter
 *   2. 当前周目 >= 暗线 unlockPlaythrough（D6 酒驾执法记录为 1，即一周目当场触发；
 *      其余默认 2，二周目解锁）
 *   3. condition 条件成立
 *
 * @param darklines 全部暗线片段（loadContent().darklines）
 * @param state 当前游戏状态（含周目）
 * @param chapter 刚结束的章节号（1-5）
 * @returns 按声明顺序排列的触发暗线列表
 */
export function getTriggeredDarklines(
  darklines: DarkLine[],
  state: GameState,
  chapter: number,
): DarkLine[] {
  return darklines.filter(
    (dl) =>
      dl.chapter === chapter &&
      state.playthrough.current >= dl.unlockPlaythrough &&
      evaluateDarkLineCondition(dl.condition, state),
  );
}

// ============================================================================
// NPC 内心戏查询
// ============================================================================

/**
 * 取某选择点关联的 NPC 内心戏（三周目解锁）。
 *
 * @param innerVoices 全部内心戏（loadContent().innerVoices）
 * @param choicePointId 选择点 id（如 'CP1-3'）
 * @param state 当前游戏状态（含周目）
 * @returns 命中的内心戏列表（通常 0-1 条）
 */
export function getInnerVoicesForCP(
  innerVoices: InnerVoice[],
  choicePointId: string,
  state: GameState,
): InnerVoice[] {
  return innerVoices.filter(
    (iv) =>
      iv.choicePoint === choicePointId &&
      state.playthrough.current >= iv.unlockPlaythrough,
  );
}
