import { useState } from 'react';
import { storage } from '../utils/storage';

export interface ChapterScore {
  chapterId: number;
  score: number;
  endingId?: string;
  completedAt?: string;
}

export function useScore() {
  // 惰性初始化：localStorage 为同步 API，首渲染即读到已存分数，
  // 避免原实现「useEffect 读取」导致首帧显示未完成后闪跳（同 useUser 写法）
  const [scores, setScores] = useState<ChapterScore[]>(
    () => storage.getScores() as ChapterScore[],
  );

  /**
   * 记录章节得分（按 chapterId 去重：重玩章节覆盖旧记录，避免重复累计）。
   * setScores 用函数式更新，避免闭包过期丢记录；storage.addScore 同步去重写盘。
   */
  const addScore = (score: ChapterScore) => {
    setScores((prev) => [...prev.filter((s) => s.chapterId !== score.chapterId), score]);
    storage.addScore(score);
  };

  /** 登出/换号时同步清空当前 Hook 的内存快照；storage.clearAll 只负责持久化层。 */
  const clearScores = () => setScores([]);

  // 总分由 scores 派生（去重后的记录），不再单独维护 state
  const totalScore = scores.reduce((sum, s) => sum + s.score, 0);

  const getChapterScore = (chapterId: number) => {
    return scores.find(s => s.chapterId === chapterId);
  };

  /**
   * 已完成到的最高章节号（模块3 修复：原实现返回完成「次数」，
   * 重玩某一章会重复计数导致章节解锁判断错误；现按 chapterId 取最大值）。
   */
  const getCompletedChapters = () => {
    return scores.reduce(
      (max, s) => (s.completedAt ? Math.max(max, s.chapterId) : max),
      0,
    );
  };

  return {
    scores,
    clearScores,
    totalScore,
    addScore,
    getChapterScore,
    getCompletedChapters,
  };
}
