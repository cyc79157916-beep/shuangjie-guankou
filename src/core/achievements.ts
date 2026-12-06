/**
 * achievements.ts —— 成就系统引擎（模块5）
 *
 * 纯数据 + 纯函数，与引擎其余模块同构（参照 endingJudge.ts / playthrough.ts）：
 *   - ACHIEVEMENTS：23 个成就的声明式目录（结局类6 / 行为类8 / 探索类5 / 特殊类4），
 *     文案与难度照抄 design/周目系统与成就系统-修订版.md §2；
 *   - evaluateAchievements(profile, run, refs)：本局结束后应已解锁的成就全集，
 *     调用方与已解锁集合求差集即得「新解锁」；
 *   - 零 IO、零持久化：累计画像的读写见 utils/achievementStore.ts，
 *     服务端落库见 api/routes/achievements.ts。
 *
 * 数据源口径（判定只依赖以下三份输入）：
 *   - RunRecord：本局结算快照（结局、周目、receivedCount/deepFallCount、choices、
 *     relations、本局触发暗线/可见内心戏/作答 CP、分章时长、是否辅助模式）；
 *   - AchievementProfile：跨局累计画像（结局历史、已看法规/暗线/内心戏/已探索 CP、
 *     分章时长、是否看过廉洁值曲线）；
 *   - AchievementContentRefs：内容层全量清单（36 CP / 16 法规 / 8 暗线 / 15 内心戏），
 *     由调用方从 loadContent() 与 presentation/regulations.ts 聚合注入，
 *     core 不直接依赖内容文件，保证可测、可审计。
 *
 * 例外：special-full-dept（全员教育）需同部门 ≥10 人完成全部章节，只能由服务端
 * 判定（见 api/routes/achievements.ts），本模块永不在 evaluate 结果中返回它。
 */
import type { EndingId, GameState, Relations } from './types';

// ============================================================================
// 可调阈值（审核可调）
// ============================================================================

/** 悬崖勒马：前三章 🟠 深陷次数达到该值，且终局回头（E1/E2） */
export const DEEP_FALL_THRESHOLD = 2;

/** 深思熟虑：单章平均每 CP 思考时长门槛（秒） */
export const THINK_SECONDS_PER_CP = 120;

/** 屡败屡战：达成 E1 之前需累计 E4-E6 失败次数 */
export const FAILURE_COUNT_MIN = 3;

// ============================================================================
// 类型
// ============================================================================

/** 成就分类 */
export type AchievementCategory = 'ending' | 'behavior' | 'exploration' | 'special';

/** 成就 id（23 个字符串字面量） */
export type AchievementId =
  // 结局类（6）
  | 'ending-e1'
  | 'ending-e2'
  | 'ending-e3'
  | 'ending-e4'
  | 'ending-e5'
  | 'ending-e6'
  // 行为类（8）
  | 'behavior-no-gift'
  | 'behavior-turn-back'
  | 'behavior-boiled-frog'
  | 'behavior-sober-driver'
  | 'behavior-family-guardian'
  | 'behavior-law-learner'
  | 'behavior-tactful-refusal'
  | 'behavior-family-broken'
  // 探索类（5）
  | 'explore-second-run'
  | 'explore-truth-eye'
  | 'explore-full-map'
  | 'explore-darkline-watcher'
  | 'explore-data-analyst'
  // 特殊类（4）
  | 'special-deep-thinker'
  | 'special-first-try'
  | 'special-persistent'
  | 'special-full-dept';

/** 成就定义（目录条目） */
export interface AchievementDef {
  /** 成就唯一标识 */
  id: AchievementId;
  /** 成就名称 */
  name: string;
  /** 图标（emoji） */
  icon: string;
  /** 分类 */
  category: AchievementCategory;
  /** 成就文案 */
  text: string;
  /** 难度（1-5 星） */
  difficulty: 1 | 2 | 3 | 4 | 5;
  /** 仅由服务端判定下发（全员教育），前端 evaluate 永不返回 */
  serverSide?: boolean;
}

/** 单章游玩时长记录（深思熟虑判定用） */
export interface ChapterDuration {
  /** 章节号 */
  chapter: number;
  /** 游玩时长（秒） */
  seconds: number;
  /** 本章实际作答的选择点数（不含哨兵/嵌套子步） */
  answeredCps: number;
}

/**
 * 本局结算快照（一局打到结局后由 ChapterPage 采集）。
 * choices 为引擎原始 choices（含哨兵值无害，判定只等值比对真实选项 id）。
 */
export interface RunRecord {
  /** 本局结局 */
  endingId: EndingId;
  /** 本局周目（1-3） */
  playthrough: number;
  /** 收受礼品/礼金次数 */
  receivedCount: number;
  /** 前三章深陷次数（规则 c 口径） */
  deepFallCount: number;
  /** 全部选择记录（CP id -> option id） */
  choices: Record<string, string>;
  /** 终局关键标志位（人情练达需判定张伟线未泄密） */
  flags: GameState['flags'];
  /** 终局关系值 */
  relations: Relations;
  /** 本局触发的暗线 id（逐章 getTriggeredDarklines 累计） */
  triggeredDarklineIds: string[];
  /** 本局可见的内心戏 id（三周目所答 CP 关联 + ENDING） */
  visibleInnerVoiceIds: string[];
  /** 本局作答的 CP id（已过滤哨兵与 #nested 子步键） */
  answeredCpIds: string[];
  /** 本局分章时长 */
  chapterDurations: ChapterDuration[];
  /** 本局是否处于辅助模式（解锁标记「辅助完成」用） */
  assistMode: boolean;
}

/** 跨局累计画像（localStorage 持久化，achievementStore 维护） */
export interface AchievementProfile {
  /** 结局历史（不含本局；evaluate 内部追加本局结局） */
  endingHistory: EndingId[];
  /** 累计已查看的法规 id */
  viewedRegulationIds: string[];
  /** 累计已触发/查看的暗线 id */
  unlockedDarklineIds: string[];
  /** 累计已查看的内心戏 id */
  unlockedInnerVoiceIds: string[];
  /** 累计已探索（作答过）的 CP id */
  exploredCpIds: string[];
  /** 累计分章时长记录 */
  chapterDurations: ChapterDuration[];
  /** 是否查看过自己的廉洁值曲线（终局页风险曲线） */
  curveViewed: boolean;
}

/** 内容层全量清单（覆盖类成就的「全集」基准） */
export interface AchievementContentRefs {
  /** 全部选择点 id（36 个） */
  allCpIds: string[];
  /** 全部法规 id（16 条） */
  allRegulationIds: string[];
  /** 全部暗线 id（8 条） */
  allDarklineIds: string[];
  /** 全部内心戏 id（15 条） */
  allInnerVoiceIds: string[];
}

// ============================================================================
// 成就目录（23 个，文案照抄需求文档 §2.1）
// ============================================================================

/** 分类中文名（展示用） */
export const CATEGORY_LABELS: Record<AchievementCategory, string> = {
  ending: '结局类',
  behavior: '行为类',
  exploration: '探索类',
  special: '特殊类',
};

/** 分类展示顺序 */
export const CATEGORY_ORDER: AchievementCategory[] = [
  'ending',
  'behavior',
  'exploration',
  'special',
];

/** 23 个成就目录（声明式） */
export const ACHIEVEMENTS: readonly AchievementDef[] = [
  // —— 结局类（6）——
  { id: 'ending-e1', name: '清正廉洁', icon: '🛡️', category: 'ending', text: '双节期间，你守住了每一份心意', difficulty: 3 },
  { id: 'ending-e2', name: '警钟长鸣', icon: '⚠️', category: 'ending', text: '小节有失，但底线未破', difficulty: 2 },
  { id: 'ending-e3', name: '党内警告', icon: '📢', category: 'ending', text: '违纪受处分，须认真整改', difficulty: 2 },
  { id: 'ending-e4', name: '撤销党内职务或留党察看', icon: '📉', category: 'ending', text: '纪律底线不可逾越', difficulty: 1 },
  { id: 'ending-e5', name: '开除党籍', icon: '🚫', category: 'ending', text: '严重违纪，付出沉重代价', difficulty: 1 },
  { id: 'ending-e6', name: '醉驾依法追责', icon: '🔒', category: 'ending', text: '酒后不开车，莫存侥幸', difficulty: 1 },
  // —— 行为类（8）——
  { id: 'behavior-no-gift', name: '铁面无私', icon: '🛡️', category: 'behavior', text: '守住每一份心意', difficulty: 4 },
  { id: 'behavior-turn-back', name: '悬崖勒马', icon: '🛑', category: 'behavior', text: '及时回头，为时未晚', difficulty: 3 },
  { id: 'behavior-boiled-frog', name: '温水青蛙', icon: '🐸', category: 'behavior', text: '水温升高时，你甚至没有察觉', difficulty: 2 },
  { id: 'behavior-sober-driver', name: '清醒驾驶', icon: '🚗', category: 'behavior', text: '喝酒不开车，开车不喝酒', difficulty: 1 },
  { id: 'behavior-family-guardian', name: '家庭守护者', icon: '👨‍👩‍👧', category: 'behavior', text: '家人是你最后的底线', difficulty: 3 },
  { id: 'behavior-law-learner', name: '法纪学习者', icon: '📜', category: 'behavior', text: '知法守法，从我做起', difficulty: 2 },
  { id: 'behavior-tactful-refusal', name: '人情练达', icon: '🎭', category: 'behavior', text: '拒绝的艺术', difficulty: 4 },
  { id: 'behavior-family-broken', name: '家庭破碎', icon: '💔', category: 'behavior', text: '最亲近的人，伤得最深', difficulty: 2 },
  // —— 探索类（5）——
  { id: 'explore-second-run', name: '旁观者清', icon: '👁️', category: 'exploration', text: '看清了每一个陷阱', difficulty: 2 },
  { id: 'explore-truth-eye', name: '真相之眼', icon: '🔍', category: 'exploration', text: '你看到了每个人的真实面目', difficulty: 3 },
  { id: 'explore-full-map', name: '全图探索', icon: '🗺️', category: 'exploration', text: '每一条路你都走过', difficulty: 4 },
  { id: 'explore-darkline-watcher', name: '暗线观察者', icon: '🌑', category: 'exploration', text: '组织的眼睛，无处不在', difficulty: 3 },
  { id: 'explore-data-analyst', name: '数据分析师', icon: '📊', category: 'exploration', text: '数字不会说谎', difficulty: 1 },
  // —— 特殊类（4）——
  { id: 'special-deep-thinker', name: '深思熟虑', icon: '⏱️', category: 'special', text: '三思而后行', difficulty: 2 },
  { id: 'special-first-try', name: '一击即中', icon: '🎯', category: 'special', text: '初心如磐', difficulty: 5 },
  { id: 'special-persistent', name: '屡败屡战', icon: '🔄', category: 'special', text: '失败是成功之母', difficulty: 4 },
  { id: 'special-full-dept', name: '全员教育', icon: '🏆', category: 'special', text: '集体学习，共同进步', difficulty: 3, serverSide: true },
];

/** 按 id 查成就定义 */
export function getAchievementDef(id: AchievementId): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

// ============================================================================
// 画像工具
// ============================================================================

/** 创建空累计画像 */
export function createEmptyProfile(): AchievementProfile {
  return {
    endingHistory: [],
    viewedRegulationIds: [],
    unlockedDarklineIds: [],
    unlockedInnerVoiceIds: [],
    exploredCpIds: [],
    chapterDurations: [],
    curveViewed: false,
  };
}

/** 集合并入（去重，返回新数组，不改动入参） */
function unionIds(base: string[], extra: string[]): string[] {
  return [...new Set([...base, ...extra])];
}

// ============================================================================
// 成就判定（核心纯函数）
// ============================================================================

/** 结局 id → 结局类成就 id 映射 */
const ENDING_ACHIEVEMENT_MAP: Record<EndingId, AchievementId> = {
  E1: 'ending-e1',
  E2: 'ending-e2',
  E3: 'ending-e3',
  E4: 'ending-e4',
  E5: 'ending-e5',
  E6: 'ending-e6',
};

/** 失败结局集合（温水青蛙 / 屡败屡战 / 辅助模式口径一致：E4-E6） */
const FAILURE_ENDINGS: ReadonlySet<EndingId> = new Set(['E4', 'E5', 'E6']);

/**
 * 评估本局结束后「应已解锁」的成就全集。
 *
 * 语义：profile 为本局之前的累计画像，run 为本局快照；
 * 函数内部将本局贡献并入画像后逐条判定，返回满足条件的成就 id 全集
 * （含此前已解锁的——调用方与已解锁集合求差集得「新解锁」）。
 * serverSide 成就（全员教育）永不返回，由服务端下发。
 *
 * @param profile 本局之前的累计画像
 * @param run 本局结算快照
 * @param refs 内容层全量清单
 * @returns 应已解锁的成就 id 列表（按目录声明顺序）
 */
export function evaluateAchievements(
  profile: AchievementProfile,
  run: RunRecord,
  refs: AchievementContentRefs,
): AchievementId[] {
  // 并入本局贡献的合并视图
  const history: EndingId[] = [...profile.endingHistory, run.endingId];
  const darklines = unionIds(profile.unlockedDarklineIds, run.triggeredDarklineIds);
  const innerVoices = unionIds(profile.unlockedInnerVoiceIds, run.visibleInnerVoiceIds);
  const explored = unionIds(profile.exploredCpIds, run.answeredCpIds);
  const durations = [...profile.chapterDurations, ...run.chapterDurations];

  const unlocked = new Set<AchievementId>();

  // —— A. 结局类：历史中出现过的每个结局各解锁一档 ——
  for (const endingId of history) {
    unlocked.add(ENDING_ACHIEVEMENT_MAP[endingId]);
  }

  // —— B. 行为类 ——
  // B1 铁面无私：本局全程未收任何礼品
  if (run.receivedCount === 0) unlocked.add('behavior-no-gift');

  // B2 悬崖勒马：前三章深陷 ≥ 阈值，终局回头（E1/E2）
  if (run.deepFallCount >= DEEP_FALL_THRESHOLD && (run.endingId === 'E1' || run.endingId === 'E2')) {
    unlocked.add('behavior-turn-back');
  }

  // B3 温水青蛙：E4-E6 且本局未触发任何暗线提示
  if (FAILURE_ENDINGS.has(run.endingId) && run.triggeredDarklineIds.length === 0) {
    unlocked.add('behavior-boiled-frog');
  }

  // B4 清醒驾驶：CP4-4 选择叫代驾（A 选项，alwaysAvailable）
  if (run.choices['CP4-4'] === 'A') unlocked.add('behavior-sober-driver');

  // B5 家庭守护者：妻子线全程诚实（终局妻子怀疑度为 0）
  if (run.relations.wifeSuspicion === 0) unlocked.add('behavior-family-guardian');

  // B6 法纪学习者：累计查看全部法规引用
  if (
    refs.allRegulationIds.length > 0 &&
    refs.allRegulationIds.every((id) => profile.viewedRegulationIds.includes(id))
  ) {
    unlocked.add('behavior-law-learner');
  }

  // B7 人情练达：张伟线两次关键请托均绿色拒绝（CP1-3=B 拒看内部文件、CP2-3=A 拒透评标标准）
  // 且全程未泄密（leak 标志未置位）。口径修正（模块5 整体测试发现）：选项字母≠颜色，
  // CP1-3 的绿色拒绝是 B 而非 A；zhangweiTrust 拒绝即降（0 起步），不能用信任阈值衡量「未得罪」。
  if (run.choices['CP1-3'] === 'B' && run.choices['CP2-3'] === 'A' && !run.flags.leak) {
    unlocked.add('behavior-tactful-refusal');
  }

  // B8 家庭破碎：妻子摊牌（CP5-2B）选择隐瞒/恼羞（A 为坦白）
  const cp52b = run.choices['CP5-2B'];
  if (cp52b === 'B' || cp52b === 'C') unlocked.add('behavior-family-broken');

  // —— C. 探索类 ——
  // C1 旁观者清：二周目通关
  if (run.playthrough === 2) unlocked.add('explore-second-run');

  // C2 真相之眼：累计查看全部 NPC 内心戏
  if (
    refs.allInnerVoiceIds.length > 0 &&
    refs.allInnerVoiceIds.every((id) => innerVoices.includes(id))
  ) {
    unlocked.add('explore-truth-eye');
  }

  // C3 全图探索：累计作答覆盖全部选择点
  if (
    refs.allCpIds.length > 0 &&
    refs.allCpIds.every((id) => explored.includes(id))
  ) {
    unlocked.add('explore-full-map');
  }

  // C4 暗线观察者：累计触发全部暗线
  if (
    refs.allDarklineIds.length > 0 &&
    refs.allDarklineIds.every((id) => darklines.includes(id))
  ) {
    unlocked.add('explore-darkline-watcher');
  }

  // C5 数据分析师：查看过自己的廉洁值曲线
  if (profile.curveViewed) unlocked.add('explore-data-analyst');

  // —— D. 特殊类 ——
  // D1 深思熟虑：任一章平均每 CP 思考时长 ≥ 门槛
  if (
    durations.some((d) => d.answeredCps > 0 && d.seconds / d.answeredCps >= THINK_SECONDS_PER_CP)
  ) {
    unlocked.add('special-deep-thinker');
  }

  // D2 一击即中：历史首局即达成 E1
  if (history.length === 1 && history[0] === 'E1') unlocked.add('special-first-try');

  // D3 屡败屡战：某次 E1 之前已累计 ≥ 阈值次 E4-E6 失败
  const firstE1Index = history.indexOf('E1');
  if (firstE1Index >= 0) {
    const failuresBefore = history
      .slice(0, firstE1Index)
      .filter((e) => FAILURE_ENDINGS.has(e)).length;
    if (failuresBefore >= FAILURE_COUNT_MIN) unlocked.add('special-persistent');
  }

  // D4 全员教育（special-full-dept）：服务端判定，此处永不返回

  // 按目录声明顺序输出（稳定顺序，便于展示与测试）
  return ACHIEVEMENTS.filter((a) => unlocked.has(a.id)).map((a) => a.id);
}

/**
 * 评估「浏览驱动」的被动成就（无需完结局，浏览行为发生即可解锁）：
 *   - 法纪学习者：累计查看全部法规引用；
 *   - 数据分析师：查看过自己的廉洁值曲线。
 * 供结果页等浏览打点场景调用（achievementStore 记录浏览后调用）。
 *
 * @param profile 累计画像（已并入本次浏览记录）
 * @param refs 内容层全量清单
 * @returns 满足条件的被动成就 id（按目录声明顺序）
 */
export function evaluatePassiveAchievements(
  profile: AchievementProfile,
  refs: AchievementContentRefs,
): AchievementId[] {
  const unlocked = new Set<AchievementId>();

  if (
    refs.allRegulationIds.length > 0 &&
    refs.allRegulationIds.every((id) => profile.viewedRegulationIds.includes(id))
  ) {
    unlocked.add('behavior-law-learner');
  }
  if (profile.curveViewed) unlocked.add('explore-data-analyst');

  return ACHIEVEMENTS.filter((a) => unlocked.has(a.id)).map((a) => a.id);
}
