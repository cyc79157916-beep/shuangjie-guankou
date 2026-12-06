/**
 * playthrough.ts —— 周目系统（v3.2新增）
 *
 * 管理多周目：一周目/二周目/三周目/辅助模式
 * 控制暗线、内心戏、辅助模式的解锁
 */
import type { Playthrough, PlaythroughState } from './types';

// ============================================================================
// 常量
// ============================================================================

/** 周目解锁条件 */
export const PLAYTHROUGH_UNLOCK = {
  2: { darkLinesUnlocked: true },
  3: { innerVoiceUnlocked: true },
} as const;

/** 辅助模式解锁条件 */
export const ASSIST_MODE_UNLOCK = {
  failureThreshold: 2, // 失败≥2次后可选开启
} as const;

// ============================================================================
// 纯函数
// ============================================================================

/**
 * 创建初始周目状态
 */
export function createInitialPlaythrough(): PlaythroughState {
  return {
    current: 1,
    completed: [],
    darkLinesUnlocked: false,
    innerVoiceUnlocked: false,
    assistMode: false,
    assistModeUsed: false,
  };
}

/**
 * 进入下一周目
 */
export function advancePlaythrough(state: PlaythroughState): PlaythroughState {
  const next = (state.current + 1) as Playthrough;
  if (next > 3) return state; // 最多三周目

  const completed = [...state.completed, state.current];

  return {
    ...state,
    current: next,
    completed,
    darkLinesUnlocked: next >= 2,
    innerVoiceUnlocked: next >= 3,
  };
}

/**
 * 检查是否解锁暗线
 */
export function isDarkLinesUnlocked(state: PlaythroughState): boolean {
  return state.current >= 2 || state.darkLinesUnlocked;
}

/**
 * 检查是否解锁内心戏
 */
export function isInnerVoiceUnlocked(state: PlaythroughState): boolean {
  return state.current >= 3 || state.innerVoiceUnlocked;
}

/**
 * 检查是否可开启辅助模式
 */
export function canEnableAssistMode(endingHistory: string[]): boolean {
  const failures = endingHistory.filter(e => ['E4', 'E5', 'E6'].includes(e));
  return failures.length >= ASSIST_MODE_UNLOCK.failureThreshold;
}

/**
 * 开启辅助模式
 */
export function enableAssistMode(state: PlaythroughState): PlaythroughState {
  return {
    ...state,
    assistMode: true,
    assistModeUsed: true,
  };
}

/**
 * 获取周目描述
 */
export function getPlaythroughDescription(state: PlaythroughState): string {
  const descriptions = {
    1: '一周目：正常游玩，体验"温水煮青蛙"',
    2: '二周目：解锁暗线，看到组织视角，恍然大悟',
    3: '三周目：解锁NPC内心戏，理解人性，洞察围猎手段',
  };
  // 防御：脏 localStorage 数据可能给出越界周目（如 0/4），回退一周目描述
  return descriptions[state.current] ?? descriptions[1];
}

/**
 * 获取周目解锁内容
 */
export function getPlaythroughUnlocks(state: PlaythroughState): string[] {
  const unlocks: string[] = [];
  if (state.darkLinesUnlocked) unlocks.push('暗线片段');
  if (state.innerVoiceUnlocked) unlocks.push('NPC内心戏');
  if (state.assistMode) unlocks.push('辅助模式');
  return unlocks;
}
