/**
 * achievementStore.ts —— 成就系统挂载点（模块5）
 *
 * 职责：
 *   - 维护 localStorage 两份数据：累计画像（profile）与已解锁集合（unlocked）；
 *   - 章末结算（recordChapterEnd）：累计暗线/内心戏/已探索 CP/分章时长，
 *     并为本局快照（currentRun）累积触发暗线等局内数据；
 *   - 局末结算（completeRun）：调 core 纯函数 evaluateAchievements 判定，
 *     差集得出新解锁 → 落盘 → fire-and-forget 上报后端；
 *   - 浏览打点（recordRegulationView / recordCurveView）：被动成就即时判定。
 *
 * 边界：
 *   - 判定逻辑全部在 src/core/achievements.ts（纯函数），本模块只做采集与接线；
 *   - 后端为同步/统计层（模块4「游玩容错」同原则），上报失败仅 console.warn 降级；
 *   - 暗线/内心戏的「展示 UI」属模块6，本模块复用 core/darklines.ts 的触发查询
 *     纯函数先行记录（同一份记录模块6 直接复用）。
 */
import type { GameState } from '../core/types';
import {
  createEmptyProfile,
  evaluateAchievements,
  evaluatePassiveAchievements,
  type AchievementContentRefs,
  type AchievementId,
  type AchievementProfile,
  type ChapterDuration,
  type RunRecord,
} from '../core/achievements';
import { getInnerVoicesForCP, getTriggeredDarklines } from '../core/darklines';
import { SKIP_SENTINEL, ABSENT_SENTINEL } from '../core/state';
import { loadContent } from '../content/loader';
import { REGULATION_INDEX } from '../presentation/regulations';
import type { User } from '../types/user';
import { achievementApi } from './api';
import { isRecord, isStringArray } from './storedData';

// ============================================================================
// 存储 key 与容错读写（与 storage.ts 同策略：try/catch 兜底，损坏降级默认值）
// ============================================================================

const PROFILE_KEY = 'shuangjie_achievement_profile';
const UNLOCKED_KEY = 'shuangjie_achievements';
const CURRENT_RUN_KEY = 'shuangjie_achievement_run';

function readJSON<T>(key: string, fallback: T): T {
  try {
    const data = localStorage.getItem(key);
    return data ? (JSON.parse(data) as T) : fallback;
  } catch (err) {
    console.warn(`[achievementStore] 读取 ${key} 失败，使用默认值:`, err);
    return fallback;
  }
}

function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`[achievementStore] 写入 ${key} 失败（可能为隐私模式或存储已满）:`, err);
  }
}

// ============================================================================
// 类型
// ============================================================================

/** 已解锁成就记录 */
export interface UnlockRecord {
  id: AchievementId;
  /** 解锁时间（ISO 8601） */
  unlockedAt: string;
  /** 是否辅助模式下解锁（页面标记「辅助完成」） */
  assistMode: boolean;
}

/** 本局进行中的采集快照（跨章累积，completeRun 后清空） */
interface CurrentRunTrack {
  /** 本局已触发的暗线 id（逐章累计） */
  triggeredDarklineIds: string[];
  /** 本局可见的内心戏 id（逐章累计） */
  visibleInnerVoiceIds: string[];
  /** 本局分章时长 */
  chapterDurations: ChapterDuration[];
}

// ============================================================================
// 内容清单（覆盖类成就的全集基准，惰性构建一次）
// ============================================================================

let cachedRefs: AchievementContentRefs | null = null;

/**
 * 内容层可达性历史记录（2026-09-13 已修复，清单已移除）：
 *   - CP1-2B：原 presentIf=receivedCountGte1 但第一章无 received 选项恒不出现 → 内容层已修复为常规出现；
 *   - D1：原 condition 为「第一章末 receivedCount>=2」恒不触发 → 已移至第二章末展示。
 * 覆盖类成就（全图探索/暗线观察者）以内容全量为基准。
 * （AI 使用边界：内容 JSON 属人工审定层，工程侧只做基准对齐，不改内容。）
 */

/** 内容层全量清单：36 CP / 16 法规 / 8 暗线 / 15 内心戏 */
export function getAchievementRefs(): AchievementContentRefs {
  if (!cachedRefs) {
    const content = loadContent();
    cachedRefs = {
      allCpIds: content.chapters.flatMap((c) => c.choicePoints.map((cp) => cp.id)),
      allRegulationIds: Object.keys(REGULATION_INDEX),
      allDarklineIds: content.darklines.map((d) => d.id),
      allInnerVoiceIds: content.innerVoices.map((iv) => iv.id),
    };
  }
  return cachedRefs;
}

// ============================================================================
// 画像与解锁集合读写
// ============================================================================

/** 读取累计画像（无记录时返回空画像） */
export function loadProfile(): AchievementProfile {
  const p = readJSON<AchievementProfile>(PROFILE_KEY, createEmptyProfile());
  // 防御：损坏/旧版本数据缺字段时补齐
  const merged = { ...createEmptyProfile(), ...p };
  // 防御：浅合并挡不住「字段存在但类型坏」的脏数据（如 chapterDurations 被写成对象），
  // recordChapterEnd 展开/追加这些数组字段时会崩溃卡章末——此处校验类型，坏值回退默认
  const arrayKeys = [
    'endingHistory',
    'viewedRegulationIds',
    'unlockedDarklineIds',
    'unlockedInnerVoiceIds',
    'exploredCpIds',
    'chapterDurations',
  ] as const;
  for (const key of arrayKeys) {
    if (!Array.isArray(merged[key])) merged[key] = [];
  }
  merged.endingHistory = merged.endingHistory.filter(v => typeof v === 'string' && /^E[1-6]$/.test(v));
  for (const key of ['viewedRegulationIds', 'unlockedDarklineIds', 'unlockedInnerVoiceIds', 'exploredCpIds'] as const) {
    merged[key] = merged[key].filter(v => typeof v === 'string');
  }
  merged.chapterDurations = merged.chapterDurations.filter(d => isRecord(d) &&
    Number.isFinite(d.seconds) && Number.isInteger(d.chapter) && Number.isFinite(d.answeredCps));
  if (typeof merged.curveViewed !== 'boolean') merged.curveViewed = false;
  return merged;
}

function saveProfile(profile: AchievementProfile): void {
  writeJSON(PROFILE_KEY, profile);
}

/** 读取已解锁集合（id → 解锁记录） */
export function loadUnlocked(): Partial<Record<AchievementId, UnlockRecord>> {
  const value = readJSON<unknown>(UNLOCKED_KEY, {});
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([id, v]) => isRecord(v) && v.id === id &&
    typeof v.unlockedAt === 'string' && typeof v.assistMode === 'boolean'));
}

function saveUnlocked(unlocked: Partial<Record<AchievementId, UnlockRecord>>): void {
  writeJSON(UNLOCKED_KEY, unlocked);
}

function loadCurrentRun(): CurrentRunTrack {
  const r = readJSON<CurrentRunTrack>(CURRENT_RUN_KEY, {
    triggeredDarklineIds: [],
    visibleInnerVoiceIds: [],
    chapterDurations: [],
  });
  return {
    triggeredDarklineIds: isStringArray(r?.triggeredDarklineIds) ? r.triggeredDarklineIds : [],
    visibleInnerVoiceIds: isStringArray(r?.visibleInnerVoiceIds) ? r.visibleInnerVoiceIds : [],
    chapterDurations: Array.isArray(r?.chapterDurations) ? r.chapterDurations.filter(d =>
      isRecord(d) && Number.isFinite(d.seconds) && Number.isInteger(d.chapter) && Number.isFinite(d.answeredCps)) : [],
  };
}

function saveCurrentRun(track: CurrentRunTrack): void {
  writeJSON(CURRENT_RUN_KEY, track);
}

/** 清空本局采集快照（completeRun 后 / 重新开局时调用） */
export function clearCurrentRunTrack(): void {
  saveCurrentRun({ triggeredDarklineIds: [], visibleInnerVoiceIds: [], chapterDurations: [] });
}

// ============================================================================
// 服务端同步（fire-and-forget，失败静默降级）
// ============================================================================

/** 将全部已解锁成就同步到后端（幂等，供收敛历史遗漏） */
function syncToServer(user: User | null): void {
  if (!user?.id) return;
  const records = Object.values(loadUnlocked()).map((r) => ({
    achievementId: r.id,
    assistMode: r.assistMode,
    unlockedAt: r.unlockedAt,
  }));
  if (records.length === 0) return;
  achievementApi.syncAchievements(user.id, records).catch((err) => {
    console.warn('[achievementStore] 成就同步失败（已降级为本地记录）:', err);
  });
}

/** 解锁新成就：写盘 + 上报，返回新解锁记录列表 */
function unlockNew(
  earned: AchievementId[],
  assistMode: boolean,
  user: User | null,
): UnlockRecord[] {
  const unlocked = loadUnlocked();
  const now = new Date().toISOString();
  const newRecords: UnlockRecord[] = [];
  for (const id of earned) {
    if (unlocked[id]) continue;
    const record: UnlockRecord = { id, unlockedAt: now, assistMode };
    unlocked[id] = record;
    newRecords.push(record);
  }
  if (newRecords.length > 0) {
    saveUnlocked(unlocked);
    syncToServer(user);
  }
  return newRecords;
}

// ============================================================================
// 章末采集（第 1-5 章章末均调用）
// ============================================================================

/** 取本章实际作答的 CP id（过滤跳过/缺席哨兵，不含 #nested 子步键） */
function getAnsweredCpIds(state: GameState, chapter: number): string[] {
  const { chapters } = loadContent();
  const chapterCpIds = new Set(
    chapters.filter((c) => c.chapter === chapter).flatMap((c) => c.choicePoints.map((cp) => cp.id)),
  );
  return Object.entries(state.choices)
    .filter(
      ([cpId, optId]) =>
        chapterCpIds.has(cpId) && optId !== SKIP_SENTINEL && optId !== ABSENT_SENTINEL,
    )
    .map(([cpId]) => cpId);
}

/**
 * 章末采集：记录本章触发的暗线、可见内心戏、已探索 CP、分章时长。
 * 第 1-4 章在 finishChapter 调用，第 5 章在 completeRun 前调用。
 *
 * @param chapter 刚结束的章节号（1-5）
 * @param state 章末游戏状态（含周目，暗线/内心戏触发判定依赖周目门槛）
 * @param seconds 本章游玩时长（秒）
 */
export function recordChapterEnd(chapter: number, state: GameState, seconds: number): void {
  const content = loadContent();

  // 本章触发的暗线（D6 一周目当场触发，其余二周目起解锁——由 core 判定）
  const darklineIds = getTriggeredDarklines(content.darklines, state, chapter).map((d) => d.id);

  // 本章可见的内心戏（三周目解锁）：所答 CP 关联的内心戏；第 5 章含结局内心戏（choicePoint='ENDING'）
  const answered = getAnsweredCpIds(state, chapter);
  const innerVoiceIds = new Set<string>();
  for (const cpId of answered) {
    for (const iv of getInnerVoicesForCP(content.innerVoices, cpId, state)) {
      innerVoiceIds.add(iv.id);
    }
  }
  if (chapter === 5) {
    for (const iv of getInnerVoicesForCP(content.innerVoices, 'ENDING', state)) {
      innerVoiceIds.add(iv.id);
    }
  }

  const duration: ChapterDuration = { chapter, seconds, answeredCps: answered.length };

  // 累计画像
  const profile = loadProfile();
  profile.unlockedDarklineIds = [...new Set([...profile.unlockedDarklineIds, ...darklineIds])];
  profile.unlockedInnerVoiceIds = [
    ...new Set([...profile.unlockedInnerVoiceIds, ...innerVoiceIds]),
  ];
  profile.exploredCpIds = [...new Set([...profile.exploredCpIds, ...answered])];
  profile.chapterDurations = [...profile.chapterDurations, duration];
  saveProfile(profile);

  // 本局快照（供 completeRun 构建 RunRecord）
  const track = loadCurrentRun();
  track.triggeredDarklineIds = [...new Set([...track.triggeredDarklineIds, ...darklineIds])];
  track.visibleInnerVoiceIds = [...new Set([...track.visibleInnerVoiceIds, ...innerVoiceIds])];
  track.chapterDurations = [...track.chapterDurations, duration];
  saveCurrentRun(track);
}

// ============================================================================
// 局末结算（第 5 章打完结局后调用）
// ============================================================================

/**
 * 局末结算：判定成就 → 新解锁落盘并上报 → 结局计入历史 → 清本局快照。
 *
 * 调用时序：须在 completeCurrentPlaythrough 之前或之后均可（本模块自维护结局历史，
 * 不依赖 playthroughStore 的写入顺序）；state 须为终局状态。
 *
 * @param state 终局游戏状态
 * @param run 本局结算字段（endingId 等；暗线/内心戏/时长由本模块采集快照补齐）
 * @param user 当前用户（用于服务端同步；无 id 时跳过上报）
 * @returns 本局新解锁的成就记录
 */
export function completeRun(
  state: GameState,
  run: Pick<RunRecord, 'endingId' | 'assistMode'>,
  user: User | null,
): UnlockRecord[] {
  const track = loadCurrentRun();

  const record: RunRecord = {
    endingId: run.endingId,
    playthrough: state.playthrough.current,
    receivedCount: state.receivedCount,
    deepFallCount: state.deepFallCount,
    choices: state.choices,
    flags: state.flags,
    relations: state.relations,
    triggeredDarklineIds: track.triggeredDarklineIds,
    visibleInnerVoiceIds: track.visibleInnerVoiceIds,
    // 全图探索按累计画像判定（recordChapterEnd 已逐章并入），局内快照无需重复提供
    answeredCpIds: [],
    chapterDurations: track.chapterDurations,
    assistMode: run.assistMode,
  };

  const profile = loadProfile();
  const earned = evaluateAchievements(profile, record, getAchievementRefs());
  const newRecords = unlockNew(earned, run.assistMode, user);

  // 结局计入历史（本模块自维护，与 playthroughStore 的结局历史互不依赖）
  profile.endingHistory = [...profile.endingHistory, run.endingId];
  saveProfile(profile);

  clearCurrentRunTrack();
  return newRecords;
}

// ============================================================================
// 浏览打点（被动成就：结果页法规对照 / 廉洁值曲线）
// ============================================================================

/**
 * 记录法规浏览（结果页「党纪法规对照」渲染时调用）。
 * 覆盖全部法规时即时解锁「法纪学习者」并上报。
 *
 * @param regulationIds 本次展示的法规 id 列表
 * @param user 当前用户
 * @param assistMode 当前是否辅助模式（解锁标记用）
 * @returns 新解锁的成就记录
 */
export function recordRegulationView(
  regulationIds: string[],
  user: User | null,
  assistMode: boolean,
): UnlockRecord[] {
  const profile = loadProfile();
  profile.viewedRegulationIds = [...new Set([...profile.viewedRegulationIds, ...regulationIds])];
  saveProfile(profile);
  return unlockNew(evaluatePassiveAchievements(profile, getAchievementRefs()), assistMode, user);
}

/**
 * 记录廉洁值曲线浏览（终局结果页展示风险曲线时调用）。
 * 即时解锁「数据分析师」并上报。
 */
export function recordCurveView(user: User | null, assistMode: boolean): UnlockRecord[] {
  const profile = loadProfile();
  if (profile.curveViewed) return [];
  profile.curveViewed = true;
  saveProfile(profile);
  return unlockNew(evaluatePassiveAchievements(profile, getAchievementRefs()), assistMode, user);
}

// ============================================================================
// 页面读取
// ============================================================================

/** 成就页数据：目录 + 解锁记录 + 完成度 */
export function getAchievementBoard(): {
  unlocked: Partial<Record<AchievementId, UnlockRecord>>;
  unlockedCount: number;
  total: number;
} {
  const unlocked = loadUnlocked();
  return {
    unlocked,
    unlockedCount: Object.keys(unlocked).length,
    total: 23,
  };
}
