/**
 * runStateStore.ts —— 跨章进行态持久化（模块3 新增）
 *
 * 修复「路由模式跨章状态断裂」：章节页之间通过 localStorage 接力 GameState，
 * 使跨章规则（a 嵌套 / b、d 变体 / e-h 锁定）、relations、周目状态在分章路由模式下依然生效。
 *
 * 数据结构落地 core 已定义的 SaveState 类型（version/savedAt/state/currentChapter/currentChoicePointId）。
 * 容错策略与 storage.ts 一致：读写均 try/catch 兜底，损坏数据降级为 null（重新开局），不阻断主流程。
 *
 * 边界：正式存档系统（src/persistence/）属后续模块，这里仅 localStorage 暂存。
 */
import type { ChapterContent, GameState, PlaythroughState, SaveState } from '../core/types';
import { ABSENT_SENTINEL, createInitialState, deriveState } from '../core/state';
import type { EndingSummary } from '../presentation/types';
import type { UnlockRecord } from './achievementStore';
import { isRecord, isStringArray, isChapter, isEnding } from './storedData';
import { ENDINGS } from '../core/endingJudge';
import { resolveRegulationRefs } from '../presentation/regulations';

const RUN_STATE_KEY = 'shuangjie_run_state';
const STAGE_SUMMARY_KEY = 'shuangjie_stage_summary';
const FINAL_RESULT_KEY = 'shuangjie_final_result';
const REPLAY_STATE_KEY = 'shuangjie_replay_state';
const PENDING_RESULT_KEY = 'shuangjie_pending_result';

export function pendingResultChapter(): number | null {
  const value = readJSON<unknown>(PENDING_RESULT_KEY, null);
  return isChapter(value) ? value : null;
}

export function markPendingResult(chapter: number): void {
  writeJSON(PENDING_RESULT_KEY, chapter);
}

export function clearPendingResult(): void { removeKey(PENDING_RESULT_KEY); }

export function archiveRunState(state: GameState): void {
  writeJSON(REPLAY_STATE_KEY, { version: SAVE_VERSION, savedAt: new Date().toISOString(),
    state, currentChapter: 6, currentChoicePointId: null });
}

export function loadReplayState(): SaveState | null {
  return validateSave(readJSON<unknown>(REPLAY_STATE_KEY, null));
}

function validateSave(saved: unknown): SaveState | null {
  if (!isRecord(saved) || saved.version !== SAVE_VERSION || !isRecord(saved.state) ||
    !isRecord(saved.state.choices) || !Object.values(saved.state.choices).every(v => typeof v === 'string') ||
    !Number.isInteger(saved.currentChapter) || saved.currentChapter < 1 || saved.currentChapter > 6 ||
    !(saved.currentChoicePointId === null || typeof saved.currentChoicePointId === 'string')) return null;
  return saved as SaveState;
}

/**
 * 存档版本号：内容/引擎结构变更时递增，便于后续迁移。
 * 已知限制：版本不符时 loadRunState 直接丢档（返回 null，重新开局），不实现迁移——
 * SAVE_VERSION 自发布以来从未递增，尚无历史版本需要兼容；未来递增时需在此补迁移逻辑。
 */
const SAVE_VERSION = '1.0';

/** 安全读取并解析 JSON；失败返回 fallback */
function readJSON<T>(key: string, fallback: T): T {
  try {
    const data = localStorage.getItem(key);
    return data ? (JSON.parse(data) as T) : fallback;
  } catch (err) {
    console.warn(`[runStateStore] 读取 ${key} 失败，使用默认值:`, err);
    return fallback;
  }
}

/** 安全写入；失败仅告警（降级为本会话内存态，不阻断流程） */
function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`[runStateStore] 写入 ${key} 失败（可能为隐私模式或存储已满）:`, err);
  }
}

function removeKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* 忽略：隐私模式下 removeItem 亦可能抛异常 */
  }
}

// ============================================================================
// 跨章进行态（SaveState）
// ============================================================================

/** 读取跨章进行态；无存档或版本不符时返回 null */
export function loadRunState(): SaveState | null {
  return validateSave(readJSON<unknown>(RUN_STATE_KEY, null));
}

/** 保存跨章进行态（每次选择后 / 章末调用） */
export function saveRunState(
  state: GameState,
  currentChapter: number,
  currentChoicePointId: string | null,
): void {
  writeJSON(RUN_STATE_KEY, {
    version: SAVE_VERSION,
    savedAt: new Date().toISOString(),
    state,
    currentChapter,
    currentChoicePointId,
  } satisfies SaveState);
}

/** 清除进行态（一局终局结算后 / 从第一章重新开局时调用） */
export function clearRunState(): void {
  removeKey(RUN_STATE_KEY);
}

/**
 * 构建进入某章时的接力状态（跨章断裂修复的核心，纯函数可单测）。
 *
 * 语义：
 *   - 第 1 章：存档仍在本章时恢复断点，存档已进入后续章节时重新开局；
 *   - 无存档进入后续章节：全新状态兜底（正常流程由首页锁定拦截，此处防御）；
 *   - 有存档：保留「chapter < chapterId」的全部选择；
 *     若存档正停在本章（saved.currentChapter === chapterId，中途退出后回来），
 *     同时保留本章已做选择 → StoryRunner 会自动越过已记录 CP，断点续玩；
 *   - 状态由 deriveState 从保留选择重算（铁律：deriveState 是唯一真相来源），
 *     保证廉洁值/flags/relations 与「单 runner 全程」完全一致；
 *   - playthrough 不由 choices 派生，由调用方从持久化注入。
 *
 * @param chapters 全部章节内容（必须全量，跨章效果依赖前章 CP 定义）
 * @param chapterId 即将进入的章节号
 * @param saved 跨章进行态（无则 null）
 * @param playthrough 当前周目状态（由 playthroughStore 注入）
 */
export function buildCarriedState(
  chapters: ChapterContent[],
  chapterId: number,
  saved: SaveState | null,
  playthrough: PlaythroughState,
): GameState {
  let base: GameState;

  if (!saved || (chapterId === 1 && saved.currentChapter !== 1)) {
    base = createInitialState();
  } else {
    const keepCpIds = new Set(
      chapters
        .filter(
          (c) =>
            c.chapter < chapterId ||
            (c.chapter === chapterId && saved.currentChapter === chapterId),
        )
        .flatMap((c) => c.choicePoints.map((cp) => cp.id)),
    );
    const filtered: Record<string, string> = {};
    for (const [key, optId] of Object.entries(saved.state.choices)) {
      // 嵌套子步键（CPx#nested）随父 CP 一并保留
      const baseCpId = key.replace(/#nested$/, '');
      if (keepCpIds.has(baseCpId)) filtered[key] = optId;
    }

    // 缺席哨兵：对「已经过但未记录」的 CP（presentIf 为假整节未出现）写入 ABSENT_SENTINEL。
    // 否则接力重算时，谓词可能因后续选择翻转而让该 CP 复活（实测：CP1-2B
    // presentIf=receivedCountGte1 在第一章末翻转），导致与单 runner 全程结果不一致。
    // 范围：前章全部 CP + 续玩本章时位于断点（currentChoicePointId）之前的 CP。
    const queue: { cpId: string; chapter: number }[] = chapters.flatMap((c) =>
      c.choicePoints.map((cp) => ({ cpId: cp.id, chapter: c.chapter })),
    );
    const cutoffIdx = saved.currentChoicePointId
      ? queue.findIndex((q) => q.cpId === saved.currentChoicePointId)
      : -1;
    queue.forEach(({ cpId, chapter }, idx) => {
      if (!keepCpIds.has(cpId) || filtered[cpId] !== undefined) return;
      // 续玩本章时，仅断点之前的 CP 算「已经过」（断点未知/-1 时不标记本章）
      if (chapter === chapterId && (cutoffIdx < 0 || idx >= cutoffIdx)) return;
      filtered[cpId] = ABSENT_SENTINEL;
    });

    try {
      base = deriveState(filtered, chapters);
    } catch (err) {
      // 定点迭代不收敛等异常：防御性回退全新开局，不阻断玩家
      console.warn('[runStateStore] 接力状态重算失败，回退全新开局:', err);
      base = createInitialState();
    }
  }

  return { ...base, playthrough };
}

// ============================================================================
// 章末阶段小结（第 1-4 章，不计结局分）
// ============================================================================

export interface StageSummary {
  chapterId: number;
  /** 进入本章时的廉洁值 */
  chapterStartIntegrity: number;
  /** 本章结束时的廉洁值 */
  integrity: number;
  /** 本章末仍生效的承诺升级锁定（e-h）描述 */
  lockDescriptions: string[];
  /** 本章触发的暗线 id（模块6，二周目章末回顾；仅含 unlockPlaythrough>=2 的条目）。旧存档无此字段时按无暗线处理 */
  darklineIds?: string[];
  completedAt: string;
}

export function saveStageSummary(summary: StageSummary): void {
  const value = readJSON<unknown>(STAGE_SUMMARY_KEY, {});
  const all = isRecord(value) ? value : {};
  all[String(summary.chapterId)] = summary;
  writeJSON(STAGE_SUMMARY_KEY, all);
}

export function loadStageSummary(chapterId: number): StageSummary | null {
  const all = readJSON<unknown>(STAGE_SUMMARY_KEY, {});
  const s = isRecord(all) ? all[String(chapterId)] : null;
  if (!isRecord(s) || s.chapterId !== chapterId || !Number.isFinite(s.integrity) ||
    !Number.isFinite(s.chapterStartIntegrity) || !isStringArray(s.lockDescriptions) ||
    typeof s.completedAt !== 'string') return null;
  return { ...s, darklineIds: isStringArray(s.darklineIds) ? s.darklineIds : [] } as StageSummary;
}

// ============================================================================
// 终局结果（第 5 章结局，供结果页重建 EndingView）
// ============================================================================

export interface FinalResult {
  endingId: string;
  score: number;
  summary: EndingSummary;
  completedAt: string;
  /** 本局新解锁的成就（模块5：结果页「新成就解锁」横幅展示；旧存档无此字段时按空数组处理） */
  newAchievements?: UnlockRecord[];
}

export function saveFinalResult(result: FinalResult): void {
  writeJSON(FINAL_RESULT_KEY, result);
}

export function loadFinalResult(): FinalResult | null {
  const value = readJSON<unknown>(FINAL_RESULT_KEY, null);
  if (!isRecord(value) || !isEnding(value.endingId) || !Number.isFinite(value.score) ||
    typeof value.completedAt !== 'string' || !isRecord(value.summary) || value.summary.id !== value.endingId) return null;
  const raw = value.summary;
  const ending = ENDINGS[value.endingId];
  const summary: EndingSummary = { id: ending.id, title: ending.title, body: ending.description };
  if (isStringArray(raw.darklineIds)) summary.darklineIds = raw.darklineIds;
  if (typeof raw.reflection === 'string') summary.reflection = raw.reflection;
  if (Array.isArray(raw.integrityTrack)) summary.integrityTrack = raw.integrityTrack.filter(p =>
    isRecord(p) && Number.isFinite(p.step) && typeof p.cpId === 'string' &&
    Number.isFinite(p.integrity) && typeof p.flagged === 'boolean');
  const review = raw.branchReview;
  const entries = resolveRegulationRefs([
    ...(isRecord(review) && isStringArray(review.regulationRefs) ? review.regulationRefs : []),
    ...(ending.regulationRefs ?? []),
  ]);
  summary.branchReview = {
    keyChoices: isRecord(review) && Array.isArray(review.keyChoices) ? review.keyChoices.filter(k =>
      isRecord(k) && typeof k.cpId === 'string' && typeof k.optionId === 'string' && typeof k.label === 'string' &&
      (k.flags === undefined || isStringArray(k.flags))) : [],
    sideLines: isRecord(review) && Array.isArray(review.sideLines) ? review.sideLines.filter(s =>
      isRecord(s) && typeof s.name === 'string' && ['未触发', '苗头', '深陷'].includes(s.status)) : [],
    regulationRefs: entries.map(e => e.id), regulationEntries: entries,
  };
  const j = raw.judgement;
  if (isRecord(j) && (j.baseTier === null || isEnding(j.baseTier)) && Array.isArray(j.adjustments) &&
    j.adjustments.every(a => isRecord(a) && typeof a.flag === 'string' && ['floor', 'plusOne', 'comboE5'].includes(a.kind))) {
    summary.judgement = { ...j, repented: j.repented === true,
      receivedCount: Number.isFinite(j.receivedCount) ? j.receivedCount : 0,
      reason: `剧情模拟判定为 ${ending.id}（${ending.title}）；实际处理须按事实、情节和法定程序认定。`,
    } as EndingSummary['judgement'];
  }
  const voice = raw.endingInnerVoice;
  if (isRecord(voice) && ['npc', 'sceneTitle', 'surfaceBehavior', 'content'].every(k => typeof voice[k] === 'string')) {
    summary.endingInnerVoice = voice as unknown as EndingSummary['endingInnerVoice'];
  }
  return { endingId: ending.id, score: value.score, completedAt: value.completedAt, summary,
    newAchievements: Array.isArray(value.newAchievements) ? value.newAchievements.filter(a =>
      isRecord(a) && typeof a.id === 'string' && typeof a.unlockedAt === 'string' && typeof a.assistMode === 'boolean') : [] };
}
