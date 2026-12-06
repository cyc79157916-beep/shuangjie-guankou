/**
 * 进度同步（模块4：游玩容错）
 *
 * 前端真相源为 localStorage，后端为同步/统计层。
 * 游玩过程中的进度/得分上报失败时静默降级（仅 console.warn），不阻塞游玩；
 * 用户无服务端 id（老用户补登失败）时直接跳过。
 */

import type { User } from '../types/user';
import { chapterApi } from './api';
import type { ProgressStatus } from './api';
import { storage } from './storage';

export interface SyncProgressPayload {
  chapterId: number;
  status: ProgressStatus;
  score?: number;
  endingId?: string;
  /** 选择记录快照：Record<choicePointId, optionId>（已过滤缺席哨兵） */
  choices?: Record<string, string>;
  /** 游玩时长（秒） */
  playDuration?: number;
  /** 终局结算时的廉洁值（仅第 5 章上报，云流水用） */
  integrity?: number;
  /** 终局结算时的当前周目（仅第 5 章上报，云流水用） */
  playthrough?: number;
}

/** 上报失败后的重试延迟（ms）：仅补一次，不引入复杂队列 */
const RETRY_DELAY_MS = 1500;

/**
 * fire-and-forget：同步进度到后端，失败静默降级（返回 Promise 仅供测试等待）。
 * 失败补偿：延迟后重试一次；重试仍失败则放弃（本地记录为真相源，下次登录对账收敛）。
 */
export function syncChapterProgress(user: User | null, payload: SyncProgressPayload): Promise<void> {
  if (!user?.id) return Promise.resolve();
  const attempt = () =>
    chapterApi.updateProgress({ userId: user.id, ...payload }).then(() => undefined);
  return attempt().catch(() =>
    new Promise<void>((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
      .then(attempt)
      .catch((err) => {
        console.warn('[syncProgress] 进度同步失败（重试后仍失败，已降级为本地记录）:', err);
      }),
  );
}

/**
 * 登录后对账（fire-and-forget）：拉取服务端章节进度，
 * 本地缺失的已完成章节补记入 scores（供 StatsPage 等本地展示层使用）。
 * 服务端结构与本地结构差异大，只做「本地缺失则补记」的最小合并；失败静默降级。
 */
export async function reconcileProgressOnLogin(user: User | null): Promise<void> {
  if (!user?.id) return;
  try {
    const items = await chapterApi.getUserProgress(user.id);
    const localChapterIds = new Set(
      storage.getScores().map((s: { chapterId?: number }) => s?.chapterId),
    );
    for (const item of items) {
      if (item.status === 'completed' && !localChapterIds.has(item.chapter_id)) {
        storage.addScore({
          chapterId: item.chapter_id,
          score: item.score,
          endingId: item.ending_id ?? undefined,
          completedAt: item.completed_at ?? undefined,
        });
      }
    }
  } catch (err) {
    console.warn('[syncProgress] 服务端进度对账失败（已沿用本地记录）:', err);
  }
}
