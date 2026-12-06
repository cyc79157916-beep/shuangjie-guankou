/**
 * useGame.ts —— 游戏会话 Hook（模块3 重构：跨章状态贯通）
 *
 * 断裂修复要点：
 *   - StoryRunner 恒以「全部章节」构建（跨章规则 a-h / relations 依赖前章 CP 定义）；
 *   - 初始状态由 buildCarriedState 从 localStorage 进行态接力（前章选择重算派生）；
 *   - 每次选择后 saveRunState 持久化，支持跨章接力与章中断点续玩；
 *   - 周目状态（playthrough）从 playthroughStore 注入，不由 choices 派生。
 */
import { useState, useCallback } from 'react';
import type { ChapterContent, GameState } from '../core/types';
import { StoryRunner } from '../core/storyRunner';
import {
  buildCarriedState,
  loadRunState,
  loadReplayState,
  saveRunState,
} from '../utils/runStateStore';
import { loadPlaythroughState } from '../utils/playthroughStore';

export function useGame(chapters: ChapterContent[]) {
  const [runner, setRunner] = useState<StoryRunner | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [currentChapter, setCurrentChapter] = useState(1);
  // 进入本章时的廉洁值（章末阶段小结展示「本章变化」用）
  const [chapterStartIntegrity, setChapterStartIntegrity] = useState(0);

  // 初始化游戏：携带前章状态接力进入指定章节
  const initGame = useCallback(
    (chapterId: number, replay = false) => {
      if (chapters.length === 0) return null;
      if (!chapters.some((c) => c.chapter === chapterId)) return null;

      const active = loadRunState();
      const saved = chapterId > (active?.currentChapter ?? 0) ? loadReplayState() ?? active : active;
      // 旧版终局没有保存选择快照时，不能把第一章伪装成所选章节。
      if (chapterId > 1 && (!saved || saved.currentChapter < chapterId)) return null;
      const carried = buildCarriedState(
        chapters,
        chapterId,
        saved && replay ? { ...saved, currentChapter: 6 } : saved,
        loadPlaythroughState(),
      );
      const newRunner = new StoryRunner(chapters, carried);
      if (newRunner.current() && newRunner.current()!.chapter !== chapterId) return null;
      const cp = newRunner.current();
      const nextChapter = cp?.chapter ?? chapterId;
      const nextChoicePointId = cp?.id ?? null;
      // 初始化同一断点时保留原存档，避免仅因返回首页再进入就刷新 savedAt。
      // 需要进入新章节、重玩或首次建档时仍然写入新的进行态。
      const unchanged = active
        && !replay
        && active.currentChapter === nextChapter
        && active.currentChoicePointId === nextChoicePointId
        && JSON.stringify(active.state) === JSON.stringify(newRunner.getState());
      if (!unchanged) saveRunState(newRunner.getState(), nextChapter, nextChoicePointId);

      setRunner(newRunner);
      setGameState(newRunner.getState());
      setCurrentChapter(chapterId);
      const start = buildCarriedState(chapters, chapterId, saved ? { ...saved, currentChapter: 6 } : null, loadPlaythroughState());
      setChapterStartIntegrity(start.integrity);
      return newRunner;
    },
    [chapters],
  );

  // 选择选项（每次选择后持久化进行态）
  const choose = useCallback(
    (optionId: string) => {
      if (!runner) return null;

      const result = runner.choose(optionId);
      if (!result.accepted) return result;
      setGameState(result.state);

      // current() 指向选择后的下一个 CP；本章走完时其 chapter 已是下一章号
      //（CP.chapter 由 loader 归一化注入；终局时 current() 为 null，随后由 ChapterPage 清档）
      const nextCp = runner.current();
      saveRunState(result.state, nextCp?.chapter ?? currentChapter, nextCp?.id ?? null);

      return result;
    },
    [runner, currentChapter],
  );

  // 获取当前章节
  const getCurrentChapter = useCallback(() => {
    return chapters.find((c) => c.chapter === currentChapter);
  }, [chapters, currentChapter]);

  // 重玩本章：回到本章起点（前章状态仍接力保留）
  const resetGame = useCallback(() => {
    return initGame(currentChapter);
  }, [initGame, currentChapter]);

  return {
    runner,
    gameState,
    currentChapter,
    chapterStartIntegrity,
    initGame,
    choose,
    getCurrentChapter,
    resetGame,
    isFinished: runner?.isFinished() ?? false,
  };
}
