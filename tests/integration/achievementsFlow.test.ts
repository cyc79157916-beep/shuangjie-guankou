// @vitest-environment jsdom
/**
 * achievementsFlow.test.ts —— 模块5 整体测试：真实内容 × 真实引擎 × 成就管线端到端
 *
 * 与单元测试（合成状态）不同，本文件用 StoryRunner 忠实模拟真实游玩
 * （skipIf / presentIf / 规则 c 锁定 / e-h 改写 / 规则 a 嵌套 / b·d 变体全部生效），
 * 每章结束调 recordChapterEnd、局末调 completeRun，验证 23 个成就在真实剧本下全部可解锁。
 *
 * 选择策略按「选项类型」而非字母（v3.2 内容字母≠颜色，如 CP1-3 的绿色拒绝是 B）。
 * 各路径结局均先断言 judgeEnding 结果（内容变更时立即暴露），再断言成就。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loadContent } from '@content/loader';
import { createInitialState } from '@core/state';
import { StoryRunner } from '@core/storyRunner';
import { judgeEnding } from '@core/endingJudge';
import type { ChoicePoint, EndingId, GameState, Option, Playthrough } from '@core/types';
import {
  completeRun,
  getAchievementBoard,
  getAchievementRefs,
  loadProfile,
  loadUnlocked,
  recordChapterEnd,
  recordCurveView,
  recordRegulationView,
  type UnlockRecord,
} from '../../src/utils/achievementStore';
import type { User } from '../../src/types/user';

const { chapters } = loadContent();

const USER: User = { id: 1, department: '党建工作部', name: '张三', created_at: '2026-09-10' };

// ============================================================================
// 游玩驱动（StoryRunner 忠实模拟）
// ============================================================================

type PickFn = (cp: ChoicePoint, opts: Option[], state: GameState) => string | undefined;

const byType =
  (t: 'green' | 'yellow' | 'orange'): PickFn =>
  (_cp, opts) =>
    opts.find((o) => o.type === t)?.id;

/** 无 flag 黄优先（避开一切置位选项），E2/E3 微瑕路径用 */
const noFlagYellow: PickFn = (cp, opts) => {
  if (cp.id === 'CP4-4') return 'A';
  return (
    opts.find((o) => o.type === 'yellow' && !(o.effect?.setFlags?.length))?.id ??
    opts.find((o) => o.type === 'green' && !(o.effect?.setFlags?.length))?.id ??
    opts.find((o) => !(o.effect?.setFlags?.length))?.id
  );
};

/** 纯绿清廉（E1） */
const GREEN: PickFn = byType('green');

/** 全橙深陷 + CP4-4 叫代驾（E5，无酒驾） */
const ALL_ORANGE: PickFn = (cp, opts) => {
  if (cp.id === 'CP4-4') return 'A';
  return byType('orange')(cp, opts, undefined as never) ?? byType('yellow')(cp, opts, undefined as never);
};

/** 悬崖勒马：仅 CP1-2/CP3-2 选橙（deepFall=2、无 flag、关系值安全），其余纯绿 → E1 */
const TURN_BACK: PickFn = (cp, opts) => {
  if (cp.id === 'CP1-2' || cp.id === 'CP3-2') return 'C';
  if (cp.id === 'CP4-4') return 'A';
  return byType('green')(cp, opts, undefined as never);
};

/** E2：ch2-4 无 flag 黄，其余纯绿 */
const E2_PATH: PickFn = (cp, opts) => {
  const ch = cp.chapter ?? 0;
  if (ch === 1 || ch === 5) return byType('green')(cp, opts, undefined as never);
  return noFlagYellow(cp, opts, undefined as never);
};

/** E3：ch3-5 无 flag 黄，其余纯绿 */
const E3_PATH: PickFn = (cp, opts) => {
  const ch = cp.chapter ?? 0;
  if (ch <= 2) return byType('green')(cp, opts, undefined as never);
  return noFlagYellow(cp, opts, undefined as never);
};

/** E4：前三章深陷（CP1-3/CP2-3/CP3-3 避开 flag），后两章回头无望（leak 封顶 E4） */
const E4_PATH: PickFn = (cp, opts) => {
  const ch = cp.chapter ?? 0;
  if (cp.id === 'CP4-4') return 'A';
  if (ch <= 3) {
    if (cp.id === 'CP1-3' || cp.id === 'CP2-3' || cp.id === 'CP3-3') return 'A';
    return byType('orange')(cp, opts, undefined as never) ?? byType('yellow')(cp, opts, undefined as never);
  }
  // 后两章回头：无 flag 绿优先（但承诺升级已改写退路，leak 仍不可避免 → 封顶 E4）
  return (
    opts.find((o) => o.type === 'green' && !(o.effect?.setFlags?.length))?.id ??
    opts.find((o) => !(o.effect?.setFlags?.length))?.id
  );
};

/** E6：纯绿但赴宴后 CP4-4 酒驾（B）一票否决 */
const E6_PATH: PickFn = (cp, opts) => {
  if (cp.id === 'CP4-1B') return 'A'; // 留下赴宴（纯绿在此拒宴回家，酒桌链路整节不出现）
  if (cp.id === 'CP4-4') return 'B';
  return byType('green')(cp, opts, undefined as never);
};

interface PlayResult {
  ending: EndingId;
  newUnlocks: UnlockRecord[];
  state: GameState;
}

/**
 * 完整游玩一局：逐 CP 选择 → 章末 recordChapterEnd → 局末 completeRun。
 * 章节边界判定与 ChapterPage 一致（runner 跨入下一章/全局结束即章末）。
 */
function playRun(
  pick: PickFn,
  playthrough: Playthrough = 1,
  opts: { secondsPerChapter?: number; user?: User | null; assistMode?: boolean } = {},
): PlayResult {
  const init = createInitialState();
  init.playthrough = {
    ...init.playthrough,
    current: playthrough,
    darkLinesUnlocked: playthrough >= 2,
    innerVoiceUnlocked: playthrough >= 3,
    assistMode: opts.assistMode ?? false,
  };
  const runner = new StoryRunner(chapters, init);
  const seconds = opts.secondsPerChapter ?? 60;
  let lastChapter = 1;

  while (!runner.isFinished()) {
    const view = runner.render();
    if (!view) break;
    const avail = view.options.filter((o) => o.available).map((o) => o.option);
    const pickId = pick(view.cp, avail, runner.getState()) ?? avail[0]?.id;
    const r = runner.choose(pickId);
    if (!r.accepted) {
      throw new Error(`选项被拒绝: ${view.cp.id} -> ${pickId} (${r.reason})`);
    }
    const cur = runner.current();
    const curChapter = cur?.chapter ?? 0;
    if (curChapter > lastChapter) {
      recordChapterEnd(lastChapter, runner.getState(), seconds);
      lastChapter = curChapter;
    }
  }
  const state = runner.getState();
  recordChapterEnd(5, state, seconds);

  const ending = judgeEnding(state).endingId;
  const newUnlocks = completeRun(
    state,
    { endingId: ending, assistMode: opts.assistMode ?? false },
    opts.user ?? null,
  );
  return { ending, newUnlocks, state };
}

function unlockedIds(): string[] {
  return Object.keys(loadUnlocked());
}

// ============================================================================
// 整体测试
// ============================================================================

describe('模块5 整体测试：成就系统端到端（真实内容）', () => {
  beforeEach(() => {
    localStorage.clear();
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
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('六结局集邮：六条真实路径各归其局，结局类成就全部解锁', () => {
    const cases: Array<[string, PickFn, EndingId]> = [
      ['纯绿', GREEN, 'E1'],
      ['微瑕·二三四章黄', E2_PATH, 'E2'],
      ['微瑕·后三章黄', E3_PATH, 'E3'],
      ['前三章深陷后回头无望', E4_PATH, 'E4'],
      ['全橙·代驾', ALL_ORANGE, 'E5'],
      ['酒驾一票否决', E6_PATH, 'E6'],
    ];
    for (const [name, pick, expected] of cases) {
      const { ending } = playRun(pick);
      expect(ending, `路径「${name}」结局应为 ${expected}`).toBe(expected);
      expect(unlockedIds()).toContain(`ending-${expected.toLowerCase()}`);
    }
    for (const e of ['e1', 'e2', 'e3', 'e4', 'e5', 'e6']) {
      expect(unlockedIds()).toContain(`ending-${e}`);
    }
  });

  it('行为类端到端：清廉局 / 深陷局 / 回头局各解锁对应成就', () => {
    // 清廉局：铁面无私 + 家庭守护者 + 人情练达（绿色拒绝张伟两次请托且未泄密）
    // （纯绿在 CP4-1B 拒宴回家，酒桌链路整节不出现，清醒驾驶由赴宴路径解锁）
    const clean = playRun(GREEN);
    expect(clean.ending).toBe('E1');
    expect(clean.state.receivedCount).toBe(0);
    expect(clean.state.relations.wifeSuspicion).toBe(0);
    expect(clean.state.choices['CP1-3']).toBe('B'); // 绿色拒绝看文件
    expect(clean.state.choices['CP2-3']).toBe('A'); // 绿色拒绝透评标
    expect(clean.state.flags.leak).toBe(false);
    expect(unlockedIds()).toEqual(
      expect.arrayContaining([
        'behavior-no-gift',
        'behavior-family-guardian',
        'behavior-tactful-refusal',
      ]),
    );

    // 深陷局（一周目无暗线可见）：温水青蛙 + 家庭破碎（CP5-2B 选 C 隐瞒恼羞）+ 清醒驾驶（CP4-4 叫代驾）
    const deep = playRun(ALL_ORANGE);
    expect(deep.ending).toBe('E5');
    expect(deep.state.choices['CP5-2B']).toBe('C');
    expect(unlockedIds()).toEqual(
      expect.arrayContaining([
        'behavior-boiled-frog',
        'behavior-family-broken',
        'behavior-sober-driver',
      ]),
    );

    // 回头局：前三章两次深陷但终局 E1 → 悬崖勒马
    const back = playRun(TURN_BACK);
    expect(back.ending).toBe('E1');
    expect(back.state.deepFallCount).toBeGreaterThanOrEqual(2);
    expect(unlockedIds()).toContain('behavior-turn-back');
  });

  it('探索类端到端：多周目累积解锁旁观者清/真相之眼/全图探索/暗线观察者/数据分析师', () => {
    // 一周目纯绿（探索 31 CP）
    playRun(GREEN, 1);
    // 二周目深陷（暗线 D2-D5/D7/D8 触发 + 旁观者清 + 补探索钱芳线 CP）
    const p2 = playRun(ALL_ORANGE, 2);
    expect(unlockedIds()).toContain('explore-second-run');
    const profileAfterP2 = loadProfile();
    for (const d of ['D2', 'D3', 'D4', 'D5', 'D7', 'D8']) {
      expect(profileAfterP2.unlockedDarklineIds).toContain(d);
    }
    expect(p2.ending).toBe('E5');

    // 一周目酒驾局（D6 当场触发，一周目即可见）→ 暗线观察者（8/8 全集，D1 已修复可达）
    playRun(E6_PATH, 1);
    expect(loadProfile().unlockedDarklineIds).toContain('D6');
    expect(unlockedIds()).toContain('explore-darkline-watcher');

    // 全图探索：绿局 + 深陷局并集覆盖全集（36 CP）
    expect(unlockedIds()).toContain('explore-full-map');

    // 三周目深陷局：全部 15 条内心戏可见（含结局内心戏 ENDING）→ 真相之眼
    playRun(ALL_ORANGE, 3);
    expect(loadProfile().unlockedInnerVoiceIds).toHaveLength(15);
    expect(unlockedIds()).toContain('explore-truth-eye');

    // 数据分析师：浏览廉洁值曲线
    expect(unlockedIds()).not.toContain('explore-data-analyst');
    recordCurveView(null, false);
    expect(unlockedIds()).toContain('explore-data-analyst');
  });

  it('行为类补充：法纪学习者（浏览全部 16 条法规引用）', () => {
    playRun(GREEN);
    const refs = getAchievementRefs();
    expect(unlockedIds()).not.toContain('behavior-law-learner');
    // 分两批浏览，验证跨局累积
    recordRegulationView(refs.allRegulationIds.slice(0, 10), null, false);
    expect(unlockedIds()).not.toContain('behavior-law-learner');
    recordRegulationView(refs.allRegulationIds.slice(10), null, false);
    expect(unlockedIds()).toContain('behavior-law-learner');
  });

  it('特殊类端到端：深思熟虑 / 一击即中', () => {
    // 一击即中：首局即 E1
    const first = playRun(GREEN);
    expect(first.ending).toBe('E1');
    expect(unlockedIds()).toContain('special-first-try');

    // 深思熟虑：慢速局（每章 2000 秒 / 每章约 6-9 CP，平均每 CP > 120 秒）
    playRun(ALL_ORANGE, 1, { secondsPerChapter: 2000 });
    expect(unlockedIds()).toContain('special-deep-thinker');
  });

  it('特殊类端到端：屡败屡战（三次失败后才达成首个 E1）', () => {
    // 注意与一击即中的互斥口径：屡败屡战要求「首个 E1」之前已累计 ≥3 次 E4-E6
    playRun(ALL_ORANGE, 1);
    playRun(ALL_ORANGE, 1);
    playRun(ALL_ORANGE, 1);
    expect(loadProfile().endingHistory).toEqual(['E5', 'E5', 'E5']);
    expect(unlockedIds()).not.toContain('special-persistent');

    const finalRun = playRun(GREEN, 1);
    expect(finalRun.ending).toBe('E1');
    expect(unlockedIds()).toContain('special-persistent');
    expect(unlockedIds()).not.toContain('special-first-try'); // 非首局 E1
  });

  it('辅助模式解锁标记 assistMode=true 并随同步上报', async () => {
    const { newUnlocks } = playRun(GREEN, 1, { user: USER, assistMode: true });
    expect(newUnlocks.length).toBeGreaterThan(0);
    expect(newUnlocks.every((r) => r.assistMode)).toBe(true);
    expect(loadUnlocked()['ending-e1']?.assistMode).toBe(true);

    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('/api/achievements/sync');
    const payload = JSON.parse(String(init?.body));
    expect(payload.userId).toBe(1);
    expect(payload.achievements.length).toBeGreaterThan(0);
    expect(payload.achievements[0].assistMode).toBe(true);
  });

  it('看板：解锁数与成就目录一致，全员教育只能由服务端下发', () => {
    playRun(GREEN);
    const board = getAchievementBoard();
    expect(board.total).toBe(23);
    expect(board.unlockedCount).toBeGreaterThan(0);
    expect(board.unlockedCount).toBe(Object.keys(board.unlocked).length);
    // 前端任何路径都不会自判全员教育（服务端 SQL 判定，见 api/smoke-test.ts）
    expect(board.unlocked['special-full-dept']).toBeUndefined();
  });
});
