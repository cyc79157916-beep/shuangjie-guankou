/**
 * storyRunner.ts —— 生产级剧情推进（S2.1）
 *
 * 迁移自 src/spike/storyRunner.ts，补全三类 Sprint 2 新机制：
 *   - presentIf：谓词为假 → 整节不出现，记录 '__ABSENT__ 哨兵（无效果，防谓词翻真后复活），自动跳到下一 CP
 *   - skipIf：谓词为真 → 整点跳过，记录 '__SKIP__' 哨兵（deriveState 持久 +3 奖励），不展示
 *   - branch：渲染时按谓词选 variants[use]/variants[else] 作为本 CP 选项集
 * 规则 a 嵌套、规则 b/d 变体切换沿用 spike 逻辑（由 getEffectiveOptions / ruleEngine 支撑）。
 *
 * 铁律：
 *   - deriveState 是 integrity 唯一真相来源；applyChoice / 跳过哨兵都通过重算保证一致。
 *   - presentIf / skipIf / branch 的解析与 state.computeRaw 用同一组纯函数
 *     （evalPredicate / getEffectiveOptions），保证两处路径选择一致（约束③）。
 */
import type { ChapterContent, ChoicePoint, GameState, LockRuleId, Option } from './types';
import { createInitialState, deriveState, applyChoice, SKIP_SENTINEL, ABSENT_SENTINEL } from './state';
import { getAvailableOptions, shouldInjectNested } from './ruleEngine';
import { evalPredicate } from './predicates';

// ============================================================================
// 类型
// ============================================================================

/** 渲染时单个选项的可用性信息 */
export interface RenderOption {
  option: Option;
  available: boolean;
  lockedBy?: LockRuleId;
}

/** 渲染视图（供 Sprint 3 UI 消费） */
export interface RenderView {
  cp: ChoicePoint;
  narration: string;
  options: RenderOption[];
  /** 当前处于规则 a 嵌套子步 */
  nested?: boolean;
}

/** 选择结果 */
export interface ChooseResult {
  accepted: boolean;
  reason?: string;
  lockedBy?: LockRuleId;
  nestedInjected: boolean;
  finished: boolean;
  state: GameState;
}

// ============================================================================
// StoryRunner
// ============================================================================

export class StoryRunner {
  private chapters: ChapterContent[];
  private queue: ChoicePoint[];
  private index = 0;
  private choices: Record<string, string>;
  private state: GameState;
  private nestedPending: { cp: ChoicePoint } | null = null;

  constructor(chapters: ChapterContent[], initialState?: GameState) {
    this.chapters = chapters;
    this.queue = chapters.flatMap((c) => c.choicePoints);
    this.state = initialState ? { ...initialState, choices: { ...initialState.choices } } : createInitialState();
    this.choices = { ...this.state.choices };
    this.syncToCurrent();
  }

  /**
   * 推进到下一个「出现」的 CP：
   *   - 已记录的 CP（真实选项或 __SKIP__/__ABSENT__ 哨兵）→ 越过
   *   - presentIf 为假 → 整节不出现，记录 __ABSENT__ 哨兵（防谓词翻真复活）
   *   - skipIf 为真 → 整点跳过，记录 __SKIP__ 哨兵（重算后持久 +3），不向玩家展示
   * 循环直到遇到一个出现的 CP，或队列耗尽（章节结束）。
   */
  private syncToCurrent(): void {
    while (this.index < this.queue.length) {
      const cp = this.queue[this.index];

      // 已记录（真实选择或跳过哨兵）→ 越过
      if (this.choices[cp.id] !== undefined) {
        this.index++;
        continue;
      }

      // presentIf 为假 → 整节不出现，记录 __ABSENT__ 哨兵（与跨章接力 runStateStore 同口径）：
      // 不留标记时谓词可能因后续选择翻真，使该 CP 在 deriveState 重算时『复活』；
      // 哨兵无效果（computeRaw 在选项集中找不到该 id 即跳过），重算保持一致。
      if (cp.presentIf && !evalPredicate(cp.presentIf, this.state)) {
        this.choices = { ...this.choices, [cp.id]: ABSENT_SENTINEL };
        this.state = deriveState(this.choices, this.chapters, this.state.playthrough);
        this.index++;
        continue;
      }

      // skipIf 为真 → 整点跳过，记录 __SKIP__ 哨兵（持久 +3 奖励）
      if (cp.skipIf && evalPredicate(cp.skipIf, this.state)) {
        this.choices = { ...this.choices, [cp.id]: SKIP_SENTINEL };
        this.state = deriveState(this.choices, this.chapters, this.state.playthrough);
        this.index++;
        continue;
      }

      break; // 当前 CP 出现，停在此处
    }
  }

  /** 当前选择点（嵌套子步时返回父 CP） */
  current(): ChoicePoint | null {
    if (this.nestedPending) return this.nestedPending.cp;
    return this.queue[this.index] ?? null;
  }

  /** 是否处于规则 a 嵌套子步 */
  isNestedStep(): boolean {
    return this.nestedPending !== null;
  }

  /** 是否全部结束（无嵌套、队列耗尽） */
  isFinished(): boolean {
    return !this.nestedPending && this.index >= this.queue.length;
  }

  /** 渲染当前视图（含可用性与锁定信息） */
  render(): RenderView | null {
    const cp = this.current();
    if (!cp) return null;

    // 规则 a 嵌套子步
    if (this.nestedPending) {
      const nestedOptions = cp.nested ?? [];
      return {
        cp,
        narration:
          '【规则 a 兑现】张伟（压低声音）：「明远，项目那事你之前答应帮我朋友掌眼的，节后啥时候有空？要不今晚先聊聊大方向？」',
        options: nestedOptions.map((option) => ({ option, available: true })),
        nested: true,
      };
    }

    const avail = getAvailableOptions(cp, this.state);
    return {
      cp,
      narration: cp.narration,
      options: avail.map((a) => ({
        option: a.option,
        available: a.availability.available,
        lockedBy: a.availability.lockedBy,
      })),
    };
  }

  /** 选择（父选项或嵌套子选项） */
  choose(optId: string): ChooseResult {
    const cp = this.current();
    if (!cp) {
      return { accepted: false, reason: '已无选择点', nestedInjected: false, finished: true, state: this.state };
    }

    // —— 规则 a 嵌套子步 ——
    if (this.nestedPending) {
      const nestedOptions = cp.nested ?? [];
      const n = nestedOptions.find((o) => o.id === optId);
      if (!n) {
        return { accepted: false, reason: '无效选项', nestedInjected: false, finished: false, state: this.state };
      }
      this.choices = { ...this.state.choices, [`${cp.id}#nested`]: optId };
      this.state = deriveState(this.choices, this.chapters, this.state.playthrough);
      this.nestedPending = null;
      this.index += 1;
      this.syncToCurrent();
      return { accepted: true, nestedInjected: false, finished: this.isFinished(), state: this.state };
    }

    // —— 普通父选项 ——
    const avail = getAvailableOptions(cp, this.state);
    const target = avail.find((a) => a.option.id === optId);
    if (!target) {
      return { accepted: false, reason: '无效选项', nestedInjected: false, finished: false, state: this.state };
    }
    if (!target.availability.available) {
      return {
        accepted: false,
        reason: '该选项已被锁定（规则 c）',
        lockedBy: target.availability.lockedBy,
        nestedInjected: false,
        finished: false,
        state: this.state,
      };
    }

    this.state = applyChoice(this.state, cp, optId, this.chapters);
    this.choices = this.state.choices;

    // 规则 a 嵌套注入判定（债务成立且父选项在 after 列表）
    if (shouldInjectNested(cp, optId, this.state) && cp.nested) {
      this.nestedPending = { cp };
      return { accepted: true, nestedInjected: true, finished: false, state: this.state };
    }

    this.index += 1;
    this.syncToCurrent();
    return { accepted: true, nestedInjected: false, finished: this.isFinished(), state: this.state };
  }

  /** 当前完整状态（含 __SKIP__/__ABSENT__ 哨兵的 choices） */
  getState(): GameState {
    return this.state;
  }

  /** 当前选择记录（含 __SKIP__/__ABSENT__ 哨兵） */
  getChoices(): Record<string, string> {
    return this.choices;
  }
}
