/**
 * achievements.test.ts —— 成就系统引擎单元测试（模块5）
 *
 * 覆盖：
 *   - 目录完整性（23 条、id 唯一、分类 6/8/5/4、文案/难度齐全）
 *   - 23 个成就逐个正例 + 反例
 *   - 可调阈值边界（深陷次数 / 张伟信任值 / 思考时长 / 失败次数）
 *   - createEmptyProfile / getAchievementDef / CATEGORY_LABELS
 */
import { describe, it, expect } from 'vitest';
import {
  ACHIEVEMENTS,
  CATEGORY_LABELS,
  CATEGORY_ORDER,
  DEEP_FALL_THRESHOLD,
  THINK_SECONDS_PER_CP,
  createEmptyProfile,
  evaluateAchievements,
  evaluatePassiveAchievements,
  getAchievementDef,
  type AchievementContentRefs,
  type AchievementProfile,
  type RunRecord,
} from '@core/achievements';
import type { GameState, Relations } from '@core/types';

const NO_FLAGS: GameState['flags'] = {
  drunkDriving: false,
  gambling: false,
  collusion: false,
  leak: false,
  lifeStyle: false,
  defyInspect: false,
  receivedSevere: false,
};

// ============================================================================
// 测试夹具
// ============================================================================

function makeRelations(overrides: Partial<Relations> = {}): Relations {
  return {
    zhangweiTrust: 5,
    wifeSuspicion: 2,
    wifeExpectation: 0,
    qianfangEntangle: 0,
    orgAttention: 0,
    ...overrides,
  };
}

/** 构造一份「什么都不解锁」的基线 RunRecord（一周目 E3 普通局） */
function makeRun(overrides: Partial<RunRecord> = {}): RunRecord {
  return {
    endingId: 'E3',
    playthrough: 1,
    receivedCount: 1,
    deepFallCount: 0,
    choices: {},
    flags: { ...NO_FLAGS },
    relations: makeRelations(),
    triggeredDarklineIds: [],
    visibleInnerVoiceIds: [],
    answeredCpIds: [],
    chapterDurations: [],
    assistMode: false,
    ...overrides,
  };
}

function makeRefs(overrides: Partial<AchievementContentRefs> = {}): AchievementContentRefs {
  return {
    allCpIds: ['CP1-1', 'CP1-2'],
    allRegulationIds: ['R-DS-33', 'R-DS-56'],
    allDarklineIds: ['D1', 'D2'],
    allInnerVoiceIds: ['IV-A', 'IV-B'],
    ...overrides,
  };
}

function makeProfile(overrides: Partial<AchievementProfile> = {}): AchievementProfile {
  return { ...createEmptyProfile(), ...overrides };
}

/** 便捷求值 */
function ev(
  run: RunRecord,
  profile: AchievementProfile = makeProfile(),
  refs: AchievementContentRefs = makeRefs(),
) {
  return evaluateAchievements(profile, run, refs);
}

// ============================================================================
// 目录完整性
// ============================================================================

describe('ACHIEVEMENTS 目录', () => {
  it('共 23 个成就，id 全局唯一', () => {
    expect(ACHIEVEMENTS).toHaveLength(23);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(23);
  });

  it('分类数量：结局6 / 行为8 / 探索5 / 特殊4', () => {
    const count = (c: string) => ACHIEVEMENTS.filter((a) => a.category === c).length;
    expect(count('ending')).toBe(6);
    expect(count('behavior')).toBe(8);
    expect(count('exploration')).toBe(5);
    expect(count('special')).toBe(4);
  });

  it('每条均有名称/图标/文案/难度，仅全员教育标记 serverSide', () => {
    for (const a of ACHIEVEMENTS) {
      expect(a.name.length).toBeGreaterThan(0);
      expect(a.icon.length).toBeGreaterThan(0);
      expect(a.text.length).toBeGreaterThan(0);
      expect(a.difficulty).toBeGreaterThanOrEqual(1);
      expect(a.difficulty).toBeLessThanOrEqual(5);
      expect(a.serverSide === true).toBe(a.id === 'special-full-dept');
    }
  });

  it('CATEGORY_LABELS 覆盖全部分类，CATEGORY_ORDER 四类齐全', () => {
    for (const c of CATEGORY_ORDER) {
      expect(CATEGORY_LABELS[c].length).toBeGreaterThan(0);
    }
    expect(CATEGORY_ORDER).toEqual(['ending', 'behavior', 'exploration', 'special']);
  });
});

describe('getAchievementDef / createEmptyProfile', () => {
  it('按 id 取定义，未知 id 返回 undefined', () => {
    expect(getAchievementDef('ending-e1')?.name).toBe('清正廉洁');
    // @ts-expect-error 故意传入非法 id 验证防御
    expect(getAchievementDef('nope')).toBeUndefined();
  });

  it('空画像：全空集合、未看曲线', () => {
    expect(createEmptyProfile()).toEqual({
      endingHistory: [],
      viewedRegulationIds: [],
      unlockedDarklineIds: [],
      unlockedInnerVoiceIds: [],
      exploredCpIds: [],
      chapterDurations: [],
      curveViewed: false,
    });
  });
});

// ============================================================================
// A. 结局类（6 个）
// ============================================================================

describe('结局类成就', () => {
  it.each([
    ['E1', 'ending-e1'],
    ['E2', 'ending-e2'],
    ['E3', 'ending-e3'],
    ['E4', 'ending-e4'],
    ['E5', 'ending-e5'],
    ['E6', 'ending-e6'],
  ] as const)('达成 %s 解锁 %s', (endingId, achievementId) => {
    expect(ev(makeRun({ endingId }))).toContain(achievementId);
  });

  it('历史结局同样计入（跨局累积）', () => {
    const profile = makeProfile({ endingHistory: ['E4', 'E5'] });
    const result = ev(makeRun({ endingId: 'E6' }), profile);
    expect(result).toEqual(
      expect.arrayContaining(['ending-e4', 'ending-e5', 'ending-e6']),
    );
  });

  it('未达成的结局不解锁', () => {
    expect(ev(makeRun({ endingId: 'E1' }))).not.toContain('ending-e6');
  });
});

// ============================================================================
// B. 行为类（8 个）
// ============================================================================

describe('行为类成就', () => {
  it('铁面无私：receivedCount=0 解锁；收过礼不解锁', () => {
    expect(ev(makeRun({ receivedCount: 0 }))).toContain('behavior-no-gift');
    expect(ev(makeRun({ receivedCount: 1 }))).not.toContain('behavior-no-gift');
  });

  it('悬崖勒马：前三章深陷≥阈值且终局 E1/E2 解锁', () => {
    const run = makeRun({ deepFallCount: DEEP_FALL_THRESHOLD, endingId: 'E1' });
    expect(ev(run)).toContain('behavior-turn-back');
    expect(ev(makeRun({ deepFallCount: DEEP_FALL_THRESHOLD, endingId: 'E2' }))).toContain(
      'behavior-turn-back',
    );
  });

  it('悬崖勒马反例：深陷不足 / 终局未回头', () => {
    expect(
      ev(makeRun({ deepFallCount: DEEP_FALL_THRESHOLD - 1, endingId: 'E1' })),
    ).not.toContain('behavior-turn-back');
    expect(
      ev(makeRun({ deepFallCount: DEEP_FALL_THRESHOLD + 2, endingId: 'E3' })),
    ).not.toContain('behavior-turn-back');
  });

  it('温水青蛙：E4-E6 且本局未触发任何暗线提示', () => {
    expect(ev(makeRun({ endingId: 'E4' }))).toContain('behavior-boiled-frog');
    expect(ev(makeRun({ endingId: 'E6' }))).toContain('behavior-boiled-frog');
  });

  it('温水青蛙反例：触发过暗线 / 结局非失败档', () => {
    expect(
      ev(makeRun({ endingId: 'E5', triggeredDarklineIds: ['D1'] })),
    ).not.toContain('behavior-boiled-frog');
    expect(ev(makeRun({ endingId: 'E2' }))).not.toContain('behavior-boiled-frog');
  });

  it('清醒驾驶：CP4-4 选 A（叫代驾）解锁，其余不解锁', () => {
    expect(ev(makeRun({ choices: { 'CP4-4': 'A' } }))).toContain('behavior-sober-driver');
    expect(ev(makeRun({ choices: { 'CP4-4': 'B' } }))).not.toContain('behavior-sober-driver');
  });

  it('家庭守护者：终局妻子怀疑度为 0 解锁，>0 不解锁', () => {
    expect(ev(makeRun({ relations: makeRelations({ wifeSuspicion: 0 }) }))).toContain(
      'behavior-family-guardian',
    );
    expect(ev(makeRun({ relations: makeRelations({ wifeSuspicion: 1 }) }))).not.toContain(
      'behavior-family-guardian',
    );
  });

  it('法纪学习者：累计查看覆盖全部法规 id', () => {
    const refs = makeRefs({ allRegulationIds: ['R-DS-33', 'R-DS-56'] });
    const full = makeProfile({ viewedRegulationIds: ['R-DS-33', 'R-DS-56'] });
    expect(ev(makeRun(), full, refs)).toContain('behavior-law-learner');
    const partial = makeProfile({ viewedRegulationIds: ['R-DS-33'] });
    expect(ev(makeRun(), partial, refs)).not.toContain('behavior-law-learner');
  });

  it('法纪学习者防御：全量清单为空时不误判', () => {
    const refs = makeRefs({ allRegulationIds: [] });
    expect(ev(makeRun(), makeProfile(), refs)).not.toContain('behavior-law-learner');
  });

  it('人情练达：CP1-3=B（拒看文件）且 CP2-3=A（拒透评标）且未泄密', () => {
    const run = makeRun({ choices: { 'CP1-3': 'B', 'CP2-3': 'A' } });
    expect(ev(run)).toContain('behavior-tactful-refusal');
  });

  it('人情练达反例：妥协看文件 / 透露评标 / 其他环节泄密', () => {
    expect(ev(makeRun({ choices: { 'CP1-3': 'A', 'CP2-3': 'A' } }))).not.toContain(
      'behavior-tactful-refusal',
    );
    expect(ev(makeRun({ choices: { 'CP1-3': 'B', 'CP2-3': 'B' } }))).not.toContain(
      'behavior-tactful-refusal',
    );
    // 张伟线两次拒绝到位，但其他环节泄密（leak 置位）→ 不算「全程拒绝」
    expect(
      ev(
        makeRun({
          choices: { 'CP1-3': 'B', 'CP2-3': 'A' },
          flags: { ...NO_FLAGS, leak: true },
        }),
      ),
    ).not.toContain('behavior-tactful-refusal');
  });

  it('家庭破碎：CP5-2B 选 B/C（隐瞒）解锁，选 A（坦白）或缺席不解锁', () => {
    expect(ev(makeRun({ choices: { 'CP5-2B': 'B' } }))).toContain('behavior-family-broken');
    expect(ev(makeRun({ choices: { 'CP5-2B': 'C' } }))).toContain('behavior-family-broken');
    expect(ev(makeRun({ choices: { 'CP5-2B': 'A' } }))).not.toContain(
      'behavior-family-broken',
    );
    expect(ev(makeRun({ choices: {} }))).not.toContain('behavior-family-broken');
  });
});

// ============================================================================
// C. 探索类（5 个）
// ============================================================================

describe('探索类成就', () => {
  it('旁观者清：二周目通关解锁，一/三周目不解锁', () => {
    expect(ev(makeRun({ playthrough: 2 }))).toContain('explore-second-run');
    expect(ev(makeRun({ playthrough: 1 }))).not.toContain('explore-second-run');
    expect(ev(makeRun({ playthrough: 3 }))).not.toContain('explore-second-run');
  });

  it('真相之眼：累计内心戏（画像+本局合并）覆盖全集', () => {
    const profile = makeProfile({ unlockedInnerVoiceIds: ['IV-A'] });
    const run = makeRun({ visibleInnerVoiceIds: ['IV-B'] });
    expect(ev(run, profile, makeRefs())).toContain('explore-truth-eye');
    expect(ev(makeRun({ visibleInnerVoiceIds: ['IV-B'] }), makeProfile(), makeRefs())).not.toContain(
      'explore-truth-eye',
    );
  });

  it('真相之眼防御：全集为空时不误判', () => {
    expect(ev(makeRun(), makeProfile(), makeRefs({ allInnerVoiceIds: [] }))).not.toContain(
      'explore-truth-eye',
    );
  });

  it('全图探索：累计作答 CP 覆盖全集', () => {
    const profile = makeProfile({ exploredCpIds: ['CP1-1'] });
    const run = makeRun({ answeredCpIds: ['CP1-2'] });
    expect(ev(run, profile, makeRefs())).toContain('explore-full-map');
    expect(ev(makeRun({ answeredCpIds: ['CP1-1'] }), makeProfile(), makeRefs())).not.toContain(
      'explore-full-map',
    );
  });

  it('全图探索防御：全集为空时不误判', () => {
    expect(ev(makeRun(), makeProfile(), makeRefs({ allCpIds: [] }))).not.toContain(
      'explore-full-map',
    );
  });

  it('暗线观察者：累计暗线（画像+本局合并）覆盖全集', () => {
    const profile = makeProfile({ unlockedDarklineIds: ['D1'] });
    const run = makeRun({ triggeredDarklineIds: ['D2'], endingId: 'E1' });
    expect(ev(run, profile, makeRefs())).toContain('explore-darkline-watcher');
    expect(ev(makeRun({ triggeredDarklineIds: ['D1'] }), makeProfile(), makeRefs())).not.toContain(
      'explore-darkline-watcher',
    );
  });

  it('暗线观察者防御：全集为空时不误判', () => {
    expect(ev(makeRun(), makeProfile(), makeRefs({ allDarklineIds: [] }))).not.toContain(
      'explore-darkline-watcher',
    );
  });

  it('数据分析师：看过廉洁值曲线才解锁', () => {
    expect(ev(makeRun(), makeProfile({ curveViewed: true }))).toContain(
      'explore-data-analyst',
    );
    expect(ev(makeRun(), makeProfile({ curveViewed: false }))).not.toContain(
      'explore-data-analyst',
    );
  });
});

// ============================================================================
// D. 特殊类（4 个，全员教育服务端判定）
// ============================================================================

describe('特殊类成就', () => {
  it('深思熟虑：任一章平均每 CP 思考时长达标（含本局与历史合并）', () => {
    const run = makeRun({
      chapterDurations: [{ chapter: 2, seconds: THINK_SECONDS_PER_CP * 3, answeredCps: 3 }],
    });
    expect(ev(run)).toContain('special-deep-thinker');
    // 历史章节达标也算
    const profile = makeProfile({
      chapterDurations: [{ chapter: 1, seconds: THINK_SECONDS_PER_CP * 2, answeredCps: 2 }],
    });
    expect(ev(makeRun(), profile)).toContain('special-deep-thinker');
  });

  it('深思熟虑反例：平均时长不足 / 作答数为 0', () => {
    expect(
      ev(
        makeRun({
          chapterDurations: [
            { chapter: 1, seconds: THINK_SECONDS_PER_CP * 3 - 1, answeredCps: 3 },
          ],
        }),
      ),
    ).not.toContain('special-deep-thinker');
    expect(
      ev(makeRun({ chapterDurations: [{ chapter: 1, seconds: 9999, answeredCps: 0 }] })),
    ).not.toContain('special-deep-thinker');
  });

  it('一击即中：历史首局即 E1 解锁；非首局或首局非 E1 不解锁', () => {
    expect(ev(makeRun({ endingId: 'E1' }))).toContain('special-first-try');
    expect(ev(makeRun({ endingId: 'E2' }))).not.toContain('special-first-try');
    const profile = makeProfile({ endingHistory: ['E4'] });
    expect(ev(makeRun({ endingId: 'E1' }), profile)).not.toContain('special-first-try');
  });

  it('屡败屡战：E4-E6 累计≥阈值后达成 E1 解锁', () => {
    const profile = makeProfile({ endingHistory: ['E4', 'E5', 'E6'] });
    expect(ev(makeRun({ endingId: 'E1' }), profile)).toContain('special-persistent');
  });

  it('屡败屡战反例：失败不足阈值 / 未达成 E1 / E1 之后的失败不计', () => {
    const twoFailures = makeProfile({ endingHistory: ['E4', 'E6'] });
    expect(ev(makeRun({ endingId: 'E1' }), twoFailures)).not.toContain('special-persistent');
    const failures = makeProfile({ endingHistory: ['E4', 'E5', 'E6'] });
    expect(ev(makeRun({ endingId: 'E2' }), failures)).not.toContain('special-persistent');
    // E1 出现在失败之前：首局即 E1，后续失败不算「屡败屡战」
    const e1First = makeProfile({ endingHistory: ['E1', 'E4', 'E5'] });
    expect(ev(makeRun({ endingId: 'E6' }), e1First)).not.toContain('special-persistent');
  });

  it('全员教育：服务端判定，前端 evaluate 永不返回', () => {
    const profile = makeProfile({
      endingHistory: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'],
      viewedRegulationIds: ['R-DS-33', 'R-DS-56'],
      unlockedDarklineIds: ['D1', 'D2'],
      unlockedInnerVoiceIds: ['IV-A', 'IV-B'],
      exploredCpIds: ['CP1-1', 'CP1-2'],
      chapterDurations: [{ chapter: 1, seconds: 9999, answeredCps: 1 }],
      curveViewed: true,
    });
    const run = makeRun({
      endingId: 'E1',
      playthrough: 2,
      receivedCount: 0,
      deepFallCount: 99,
      choices: { 'CP4-4': 'A', 'CP1-3': 'B', 'CP2-3': 'A', 'CP5-2B': 'B' },
      relations: makeRelations({ wifeSuspicion: 0, zhangweiTrust: 10 }),
    });
    const result = ev(run, profile, makeRefs());
    expect(result).not.toContain('special-full-dept');
    // 满配场景下其余可同存的 19 个全部解锁
    // （温水青蛙需失败结局 / 一击即中需首局 E1 / 屡败屡战需先败后 E1，与本场景互斥）
    expect(result).toHaveLength(19);
    expect(result).toEqual(
      expect.arrayContaining([
        'ending-e1',
        'ending-e6',
        'behavior-no-gift',
        'behavior-turn-back',
        'behavior-sober-driver',
        'behavior-family-guardian',
        'behavior-law-learner',
        'behavior-tactful-refusal',
        'behavior-family-broken',
        'explore-second-run',
        'explore-truth-eye',
        'explore-full-map',
        'explore-darkline-watcher',
        'explore-data-analyst',
        'special-deep-thinker',
      ]),
    );
  });
});

// ============================================================================
// 输出稳定性
// ============================================================================

describe('evaluateAchievements 输出', () => {
  it('按目录声明顺序输出（结局类在前）', () => {
    const result = ev(makeRun({ endingId: 'E1', receivedCount: 0 }));
    const e1Idx = result.indexOf('ending-e1');
    const noGiftIdx = result.indexOf('behavior-no-gift');
    expect(e1Idx).toBeGreaterThanOrEqual(0);
    expect(noGiftIdx).toBeGreaterThan(e1Idx);
  });

  it('不修改入参（纯函数）', () => {
    const profile = makeProfile({ endingHistory: ['E4'] });
    const run = makeRun({ endingId: 'E6', triggeredDarklineIds: ['D1'] });
    ev(run, profile);
    expect(profile.endingHistory).toEqual(['E4']);
    expect(run.triggeredDarklineIds).toEqual(['D1']);
  });
});

// ============================================================================
// 被动成就（浏览驱动，无需完结局）
// ============================================================================

describe('evaluatePassiveAchievements', () => {
  it('法纪学习者：法规全覆盖时解锁', () => {
    const profile = makeProfile({ viewedRegulationIds: ['R-DS-33', 'R-DS-56'] });
    expect(evaluatePassiveAchievements(profile, makeRefs())).toContain('behavior-law-learner');
    const partial = makeProfile({ viewedRegulationIds: ['R-DS-33'] });
    expect(evaluatePassiveAchievements(partial, makeRefs())).not.toContain(
      'behavior-law-learner',
    );
  });

  it('数据分析师：看过曲线即解锁', () => {
    expect(
      evaluatePassiveAchievements(makeProfile({ curveViewed: true }), makeRefs()),
    ).toEqual(['explore-data-analyst']);
    expect(evaluatePassiveAchievements(makeProfile(), makeRefs())).toEqual([]);
  });

  it('防御：法规全集为空时不误判', () => {
    expect(
      evaluatePassiveAchievements(makeProfile(), makeRefs({ allRegulationIds: [] })),
    ).toEqual([]);
  });
});
