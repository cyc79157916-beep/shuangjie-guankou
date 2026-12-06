/**
 * cloudSync.test.ts —— 云传输层单元测试（2026-09-20 云环境接入）
 *
 * 覆盖口径：
 *   - 登录：find_or_create_player 入参/出参映射（部门+姓名+客户端令牌）；
 *   - 进度上报：逐章 record_chapter；终局追加 finish_run + award_full_dept（fire-and-forget）；
 *   - 流水键：本局 run_token 跨章复用，终局后清除、下局另起 start_run（幂等键语义）；
 *   - 失败路径：rpc 返回 error → 抛错（调用方按游玩容错静默降级）；
 *   - 统计/成就：行形状映射（snake_case 列名 → 前端结构）。
 *
 * 环境说明：node 环境无 localStorage，测试内以内存 stub 模拟浏览器存储；
 * SDK 经 vi.mock 拦截（cloudSync 走动态 import，vitest 模块注册表同样生效）。
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

// ---- hoisted：rpc mock（vi.mock 工厂被提升，需在工厂外可引用） ----
const { rpcMock } = vi.hoisted(() => ({ rpcMock: vi.fn() }));

vi.mock('@tencent-ai/workbuddy-cloud-sdk', () => ({
  createWorkBuddyCloud: vi.fn(() => ({ database: { rpc: rpcMock } })),
}));

import {
  cloudGetDepartmentRanking,
  cloudGetUserAchievements,
  cloudLogin,
  cloudUpdateProgress,
} from '../../src/utils/cloudSync';

// ---- 内存 localStorage stub（node 环境无 DOM 存储） ----
function installMemoryStorage(): void {
  const mem = new Map<string, string>();
  (globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
  };
}

/** 按函数名分发 rpc 假实现 */
function stubRpc(handler: (fn: string, args?: Record<string, unknown>) => unknown): void {
  rpcMock.mockImplementation((fn: string, args?: Record<string, unknown>) => {
    const value = handler(fn, args);
    return Promise.resolve({ data: value ?? null, error: null });
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  installMemoryStorage();
  localStorage.clear();
});

describe('cloudLogin（玩家建档）', () => {
  it('调用 find_or_create_player 并映射为 User（部门+姓名+客户端令牌）', async () => {
    let seenArgs: Record<string, unknown> | undefined;
    stubRpc((fn, args) => {
      if (fn === 'find_or_create_player') {
        seenArgs = args;
        return 42;
      }
      return null;
    });

    const user = await cloudLogin('党建工作部', '测试员');

    expect(seenArgs?.p_department).toBe('党建工作部');
    expect(seenArgs?.p_name).toBe('测试员');
    expect(typeof seenArgs?.p_token).toBe('string');
    expect(user).toMatchObject({ id: 42, department: '党建工作部', name: '测试员' });
  });

  it('rpc 返回 error 时抛错（调用方静默降级）', async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: 'backend down' } });
    await expect(cloudLogin('a', 'b')).rejects.toThrow('find_or_create_player');
  });

  it('未返回玩家 id 时抛错', async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });
    await expect(cloudLogin('a', 'b')).rejects.toThrow('建档失败');
  });
});

describe('cloudUpdateProgress（流水口径上报）', () => {
  it('普通章节：先 start_run 建局，再 record_chapter；同一局跨章复用 run_token', async () => {
    const calls: Array<{ fn: string; args?: Record<string, unknown> }> = [];
    stubRpc((fn, args) => {
      calls.push({ fn, args });
      if (fn === 'start_run') return 7;
      return null;
    });

    await cloudUpdateProgress({ userId: 42, chapterId: 1, status: 'completed', score: 0, playDuration: 120 });
    await cloudUpdateProgress({ userId: 42, chapterId: 2, status: 'completed', score: 0, playDuration: 200 });

    const starts = calls.filter((c) => c.fn === 'start_run');
    const chapters = calls.filter((c) => c.fn === 'record_chapter');
    expect(starts).toHaveLength(1); // 同一局只建一次
    expect(chapters).toHaveLength(2);
    expect(chapters[0].args?.p_chapter_id).toBe('ch1');
    expect(chapters[1].args?.p_chapter_id).toBe('ch2');
    expect(chapters[0].args?.p_run_token).toBe(starts[0].args?.p_run_token);
    expect(chapters[1].args?.p_run_token).toBe(starts[0].args?.p_run_token);
    expect(calls.some((c) => c.fn === 'finish_run')).toBe(false);
  });

  it('终局：record_chapter + finish_run（含廉洁值/周目），并触发全员教育判定', async () => {
    vi.useFakeTimers();
    try {
      const calls: string[] = [];
      stubRpc((fn) => {
        calls.push(fn);
        if (fn === 'award_full_dept') return false;
        if (fn === 'start_run') return 7;
        return null;
      });

      await cloudUpdateProgress({
        userId: 42,
        chapterId: 5,
        status: 'completed',
        score: 20,
        endingId: 'E1',
        choices: { 'cp5-1': 'opt-green' },
        playDuration: 600,
        integrity: 88,
        playthrough: 1,
      });

      expect(calls).toContain('record_chapter');
      expect(calls).toContain('finish_run');
      expect(calls).toContain('award_full_dept');
      const finish = rpcMock.mock.calls.find((c) => c[0] === 'finish_run');
      expect(finish?.[1]).toMatchObject({ p_ending_id: 'E1', p_score: 20, p_integrity: 88, p_playthrough: 1 });
    } finally {
      vi.useRealTimers();
    }
  });

  it('终局后 run_token 清除，下局另起 start_run（每次游玩一条流水）', async () => {
    stubRpc((fn) => {
      if (fn === 'start_run') return 7;
      if (fn === 'award_full_dept') return false;
      return null;
    });

    await cloudUpdateProgress({ userId: 42, chapterId: 5, status: 'completed', score: 0, endingId: 'E3' });
    await cloudUpdateProgress({ userId: 42, chapterId: 1, status: 'completed', score: 0 });

    const tokens = rpcMock.mock.calls
      .filter((c) => c[0] === 'start_run')
      .map((c) => c[1].p_run_token);
    expect(tokens).toHaveLength(2);
    expect(tokens[0]).not.toBe(tokens[1]);
  });
});

describe('统计/成就映射', () => {
  it('部门排名：snake_case 行 → DepartmentRankItem（rank 按序生成）', async () => {
    stubRpc((fn) => {
      if (fn !== 'get_dept_ranking') return null;
      return [
        { department: '市场部', players: 8, totalruns: 10, completedruns: 6, totalscore: 120, avgscore: 20, fullcompletionplayers: 3 },
        { department: '综合部', players: 3, totalruns: 3, completedruns: 3, totalscore: 60, avgscore: 20, fullcompletionplayers: 1 },
      ];
    });

    const ranking = await cloudGetDepartmentRanking();
    expect(ranking).toEqual([
      { department: '市场部', user_count: 8, total_score: 120, avg_score: 20, completed_chapters: 6, rank: 1 },
      { department: '综合部', user_count: 3, total_score: 60, avg_score: 20, completed_chapters: 3, rank: 2 },
    ]);
  });

  it('用户成就：成就列表 + 部门人均排名定位', async () => {
    stubRpc((fn) => {
      if (fn === 'get_player_achievements') {
        return [{ achievement_id: 'ending-e2', unlocked_at: '2026-09-20T10:00:00Z' }];
      }
      if (fn === 'get_player_stats') {
        return { department: '综合部', name: '甲', totalRuns: 1, completedRuns: 1, bestScore: 12, serverTotalScore: 12 };
      }
      if (fn === 'get_achievement_dept_ranking') {
        return [
          { department: '市场部', players: 8, avgachievements: 5.5, fulldeptcount: 2 },
          { department: '综合部', players: 3, avgachievements: 3.2, fulldeptcount: 0 },
        ];
      }
      return null;
    });

    const data = await cloudGetUserAchievements(42);
    expect(data.achievements).toEqual([
      { achievement_id: 'ending-e2', assist_mode: 0, unlocked_at: '2026-09-20T10:00:00Z' },
    ]);
    expect(data.unlockedCount).toBe(1);
    expect(data.total).toBe(23);
    expect(data.departmentRank).toBe(2);
  });
});
