// @vitest-environment jsdom
/**
 * achievementStore.test.ts —— 成就系统挂载点单元测试（模块5）
 *
 * 覆盖：
 *   - recordChapterEnd：暗线/内心戏/已探索 CP/分章时长的画像与本局快照累计
 *     （周目门槛：暗线二周目、内心戏三周目；D8「always」恒触发）
 *   - completeRun：新解锁差集、结局历史自维护、本局快照清空、幂等、服务端同步
 *   - recordRegulationView / recordCurveView：被动成就即时解锁
 *   - 容错：localStorage 损坏降级、fetch 失败静默
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  clearCurrentRunTrack,
  completeRun,
  getAchievementBoard,
  getAchievementRefs,
  loadProfile,
  loadUnlocked,
  recordChapterEnd,
  recordCurveView,
  recordRegulationView,
} from '../../src/utils/achievementStore';
import { createEmptyProfile } from '@core/achievements';
import { createInitialState } from '@core/state';
import type { GameState, PlaythroughState } from '@core/types';
import type { User } from '../../src/types/user';
import { loadContent } from '@content/loader';

const USER: User = { id: 1, department: '党建工作部', name: '张三', created_at: '2026-09-10' };

/** 构造测试用游戏状态（默认一周目） */
function makeState(overrides: {
  choices?: Record<string, string>;
  playthrough?: Partial<PlaythroughState>;
  receivedCount?: number;
  deepFallCount?: number;
}): GameState {
  const base = createInitialState();
  return {
    ...base,
    choices: overrides.choices ?? {},
    receivedCount: overrides.receivedCount ?? base.receivedCount,
    deepFallCount: overrides.deepFallCount ?? base.deepFallCount,
    playthrough: { ...base.playthrough, ...overrides.playthrough },
  };
}

function stubFetchOk() {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        data: { achievements: [], unlockedCount: 0, total: 23, departmentRank: null },
      }),
    } as Response),
  );
}

describe('achievementStore', () => {
  beforeEach(() => {
    localStorage.clear();
    stubFetchOk();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // ---------- 内容清单 ----------

  it('getAchievementRefs：36 CP / 16 法规 / 8 暗线 / 15 内心戏（全量可达）', () => {
    const refs = getAchievementRefs();
    expect(refs.allCpIds).toHaveLength(36); // CP1-2B 不可达问题已于 2026-09-13 内容层修复
    expect(refs.allCpIds).toContain('CP1-2B');
    expect(refs.allRegulationIds).toHaveLength(18);
    expect(refs.allDarklineIds).toHaveLength(8); // D1 不可达问题已修复（移至第二章末）
    expect(refs.allDarklineIds).toContain('D1');
    expect(refs.allInnerVoiceIds).toHaveLength(15);
  });

  // ---------- 章末采集 ----------

  it('recordChapterEnd：累计已探索 CP 与分章时长（过滤哨兵）', () => {
    const state = makeState({
      choices: { 'CP1-1': 'A', 'CP1-2': '__SKIP__', 'CP1-3#nested': '子A', 'CP2-1': 'B' },
    });
    recordChapterEnd(1, state, 300);

    const profile = loadProfile();
    expect(profile.exploredCpIds).toEqual(['CP1-1']); // 哨兵/嵌套键/他章 CP 均不计入
    expect(profile.chapterDurations).toEqual([{ chapter: 1, seconds: 300, answeredCps: 1 }]);
  });

  it('recordChapterEnd：二周目记录触发暗线，一周目不记录（周目门槛）', () => {
    // D8（第5章，always 恒触发，二周目解锁）
    const p2 = makeState({ playthrough: { current: 2 } });
    recordChapterEnd(5, p2, 60);
    expect(loadProfile().unlockedDarklineIds).toContain('D8');

    localStorage.clear();
    const p1 = makeState({ playthrough: { current: 1 } });
    recordChapterEnd(5, p1, 60);
    expect(loadProfile().unlockedDarklineIds).toEqual([]);
  });

  it('recordChapterEnd：条件暗线（D1 收受≥2，第2章末展示）按周目门槛+条件触发', () => {
    // D1 unlockPlaythrough=2 且归属第2章，一周目即使满足 receivedCount>=2 也不触发
    const state = makeState({ receivedCount: 3, playthrough: { current: 1 } });
    recordChapterEnd(2, state, 60);
    expect(loadProfile().unlockedDarklineIds).toEqual([]);

    localStorage.clear();
    const p2 = makeState({ receivedCount: 3, playthrough: { current: 2 } });
    recordChapterEnd(2, p2, 60);
    expect(loadProfile().unlockedDarklineIds).toContain('D1');
  });

  it('recordChapterEnd：三周目记录所答 CP 的内心戏与结局内心戏', () => {
    const content = loadContent();
    const ivCp13 = content.innerVoices.find((iv) => iv.choicePoint === 'CP1-3');
    expect(ivCp13).toBeDefined();

    const state = makeState({
      choices: { 'CP1-3': 'A' },
      playthrough: { current: 3 },
    });
    recordChapterEnd(1, state, 60);
    expect(loadProfile().unlockedInnerVoiceIds).toContain(ivCp13!.id);

    // 第 5 章含结局内心戏（choicePoint='ENDING'）
    recordChapterEnd(5, makeState({ playthrough: { current: 3 } }), 60);
    expect(loadProfile().unlockedInnerVoiceIds).toContain('IV-CZZ-ENDING');
  });

  it('recordChapterEnd：三周目内心戏在一周目不可见', () => {
    const state = makeState({ choices: { 'CP1-3': 'A' }, playthrough: { current: 1 } });
    recordChapterEnd(1, state, 60);
    expect(loadProfile().unlockedInnerVoiceIds).toEqual([]);
  });

  // ---------- 局末结算 ----------

  it('completeRun：解锁结局成就、记入结局历史、清空本局快照、上报服务端', async () => {
    recordChapterEnd(5, makeState({ playthrough: { current: 2 } }), 120); // D8 入本局快照
    const state = makeState({ playthrough: { current: 2 } });
    const newRecords = completeRun(state, { endingId: 'E1', assistMode: false }, USER);

    const ids = newRecords.map((r) => r.id);
    expect(ids).toContain('ending-e1');
    expect(ids).toContain('behavior-no-gift'); // receivedCount=0
    expect(ids).toContain('behavior-family-guardian'); // wifeSuspicion=0
    expect(ids).toContain('explore-second-run'); // 二周目通关

    // 画像：结局历史 +1
    expect(loadProfile().endingHistory).toEqual(['E1']);
    // 落盘解锁集合
    expect(loadUnlocked()['ending-e1']?.assistMode).toBe(false);
    // 服务端同步（全量已解锁集合）
    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('/api/achievements/sync');
    const payload = JSON.parse(String(init?.body));
    expect(payload.userId).toBe(1);
    expect(payload.achievements.map((a: { achievementId: string }) => a.achievementId)).toEqual(
      expect.arrayContaining(['ending-e1']),
    );

    // 本局快照已清空：下一局不带入上局暗线
    const again = completeRun(state, { endingId: 'E2', assistMode: false }, USER);
    const againIds = again.map((r) => r.id);
    expect(againIds).toContain('ending-e2');
    expect(againIds).not.toContain('ending-e1'); // 幂等：已解锁不重复
  });

  it('completeRun：辅助模式解锁标记 assistMode=true', () => {
    const state = makeState({});
    completeRun(state, { endingId: 'E3', assistMode: true }, USER);
    expect(loadUnlocked()['ending-e3']?.assistMode).toBe(true);
  });

  it('completeRun：温水青蛙——失败结局但本局触发过暗线则不解锁', () => {
    recordChapterEnd(5, makeState({ playthrough: { current: 2 } }), 60); // 本局触发 D8
    const state = makeState({ playthrough: { current: 2 } });
    const records = completeRun(state, { endingId: 'E4', assistMode: false }, USER);
    expect(records.map((r) => r.id)).not.toContain('behavior-boiled-frog');
  });

  it('completeRun：温水青蛙——失败结局且本局无暗线触发则解锁', () => {
    const state = makeState({ playthrough: { current: 1 } }); // 一周目无暗线可见
    const records = completeRun(state, { endingId: 'E4', assistMode: false }, USER);
    expect(records.map((r) => r.id)).toContain('behavior-boiled-frog');
  });

  it('completeRun：屡败屡战——三次失败后达成 E1', () => {
    const state = makeState({});
    for (const e of ['E4', 'E5', 'E6'] as const) {
      completeRun(state, { endingId: e, assistMode: false }, null);
    }
    const records = completeRun(state, { endingId: 'E1', assistMode: false }, null);
    expect(records.map((r) => r.id)).toEqual(
      expect.arrayContaining(['special-persistent', 'ending-e1']),
    );
    // 一击即中不应解锁（非首局）
    expect(records.map((r) => r.id)).not.toContain('special-first-try');
    expect(loadProfile().endingHistory).toEqual(['E4', 'E5', 'E6', 'E1']);
  });

  it('completeRun：用户为 null 时跳过上报', async () => {
    completeRun(makeState({}), { endingId: 'E1', assistMode: false }, null);
    await new Promise((r) => setTimeout(r, 10));
    expect(fetch).not.toHaveBeenCalled();
  });

  it('completeRun：服务端同步失败静默降级（不抛错）', async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError('fetch failed'));
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(() =>
      completeRun(makeState({}), { endingId: 'E1', assistMode: false }, USER),
    ).not.toThrow();
    await new Promise((r) => setTimeout(r, 10));
    expect(warnSpy).toHaveBeenCalled();
  });

  // ---------- 被动成就 ----------

  it('recordCurveView：首次浏览解锁数据分析师，重复浏览幂等', () => {
    const first = recordCurveView(USER, false);
    expect(first.map((r) => r.id)).toContain('explore-data-analyst');
    expect(recordCurveView(USER, false)).toEqual([]);
    expect(loadProfile().curveViewed).toBe(true);
  });

  it('recordRegulationView：覆盖全部 16 条法规时解锁法纪学习者', () => {
    const refs = getAchievementRefs();
    const partial = recordRegulationView(refs.allRegulationIds.slice(0, 8), USER, false);
    expect(partial).toEqual([]);

    const full = recordRegulationView(refs.allRegulationIds, USER, false);
    expect(full.map((r) => r.id)).toContain('behavior-law-learner');
    expect(loadProfile().viewedRegulationIds).toHaveLength(refs.allRegulationIds.length);
  });

  // ---------- 容错与看板 ----------

  it('localStorage 数据损坏时降级为空画像/空解锁集', () => {
    localStorage.setItem('shuangjie_achievement_profile', '{bad json');
    localStorage.setItem('shuangjie_achievements', 'not json');
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(loadProfile()).toEqual(createEmptyProfile());
    expect(loadUnlocked()).toEqual({});
    warnSpy.mockRestore();
  });

  it('clearCurrentRunTrack：清空后 completeRun 不带入旧暗线', () => {
    recordChapterEnd(5, makeState({ playthrough: { current: 2 } }), 60);
    clearCurrentRunTrack();
    const records = completeRun(makeState({}), { endingId: 'E4', assistMode: false }, null);
    expect(records.map((r) => r.id)).toContain('behavior-boiled-frog');
  });

  it('getAchievementBoard：返回解锁集合与完成度', () => {
    completeRun(makeState({}), { endingId: 'E1', assistMode: false }, null);
    const board = getAchievementBoard();
    expect(board.total).toBe(23);
    expect(board.unlockedCount).toBe(Object.keys(board.unlocked).length);
    expect(board.unlockedCount).toBeGreaterThan(0);
    expect(board.unlocked['ending-e1']).toBeDefined();
  });
});
