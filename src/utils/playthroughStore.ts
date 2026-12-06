/**
 * playthroughStore.ts —— 周目状态挂载点（模块2 v3.2 新增）
 *
 * 职责：一局（一周目）结束后，由结果页/章节流程调用 completeCurrentPlaythrough，
 * 完成「记录结局 → 推进周目 → 暂存 localStorage」。
 *
 * 边界：
 *   - 引擎纯函数在 src/core/playthrough.ts（advancePlaythrough 等），本模块只做接线。
 *   - 正式存档系统（src/persistence/）属后续模块，这里仅 localStorage 暂存。
 */
import type { EndingId, PlaythroughState } from '../core/types';
import {
  advancePlaythrough,
  canEnableAssistMode,
  createInitialPlaythrough,
} from '../core/playthrough';
import { storage } from './storage';
import { isRecord, isEnding } from './storedData';

/** 读取当前周目状态（无存档时返回初始一周目） */
export function loadPlaythroughState(): PlaythroughState {
  const state = storage.getPlaythrough<unknown>(null);
  const fallback = createInitialPlaythrough();
  if (!isRecord(state) || ![1, 2, 3].includes(state.current)) return fallback;
  return {
    current: state.current,
    completed: Array.isArray(state.completed) ? state.completed.filter(n => [1, 2, 3].includes(n)) : [],
    darkLinesUnlocked: state.darkLinesUnlocked === true,
    innerVoiceUnlocked: state.innerVoiceUnlocked === true,
    assistMode: state.assistMode === true,
    assistModeUsed: state.assistModeUsed === true,
  };
}

/** 保存周目状态 */
export function savePlaythroughState(state: PlaythroughState): void {
  storage.setPlaythrough(state);
}

/**
 * 完成当前周目（一局打到结局后调用）：
 *   1. 记录结局到历史（供辅助模式解锁判定 canEnableAssistMode）
 *   2. 推进周目（1→2 解锁暗线，2→3 解锁内心戏，封顶三周目）
 *   3. 暂存 localStorage
 *
 * @param endingId 本局结局
 * @returns 推进后的周目状态
 */
export function completeCurrentPlaythrough(endingId: EndingId): PlaythroughState {
  const current = loadPlaythroughState();
  const history = loadEndingHistory();
  history.push(endingId);
  saveEndingHistory(history);

  const next = advancePlaythrough(current);
  savePlaythroughState(next);
  return next;
}

/** 结局历史（供辅助模式判定：E4/E5/E6 失败 ≥2 次可开启辅助模式） */
const ENDING_HISTORY_KEY = 'shuangjie_ending_history';

export function loadEndingHistory(): EndingId[] {
  try {
    const data = localStorage.getItem(ENDING_HISTORY_KEY);
    const history: unknown = data ? JSON.parse(data) : [];
    return Array.isArray(history) ? history.filter(isEnding) : [];
  } catch {
    return [];
  }
}

function saveEndingHistory(history: EndingId[]): void {
  try {
    localStorage.setItem(ENDING_HISTORY_KEY, JSON.stringify(history));
  } catch {
    /* 忽略：隐私模式下降级为本会话内存态 */
  }
}

/** 当前是否可开启辅助模式 */
export function assistModeAvailable(): boolean {
  return canEnableAssistMode(loadEndingHistory());
}
