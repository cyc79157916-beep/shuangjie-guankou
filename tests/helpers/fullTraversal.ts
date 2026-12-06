/**
 * fullTraversal.ts —— 全5章可达路径无死局穷举器（S7.3 升级核心工具）
 *
 * 从初始态出发，沿跨章节有序 CP 队列做图遍历，对每个可达 state 取当前 CP 的
 * 「生效选项集」（已解析 presentIf / skipIf / branch / 规则 c 锁定 / alwaysAvailable），
 * 枚举每个可用选项推进；若某 CP 在 presentIf 为真且无 skip 的情况下呈现且可用选项数 < 1
 * 则判死局。用 state 签名（integrity + flags + index）做 memo 避免重复探索。
 *
 * 与 StoryRunner 共用同一组纯函数（evalPredicate / getEffectiveOptions / isOptionAvailable /
 * shouldInjectNested / deriveState），保证遍历逻辑与运行时一致。
 *
 * 同步收集三类新机制的覆盖证据：
 *   - CP5-1 branch 两路径（pathA / pathB）
 *   - CP5-2 skipIf 两路径（skip / present）
 *   - CP5-4 presentIf 两路径（present / absent）  ← 闭环 spike 风险#1（presentIf 此前未建模）
 */
import type { ChapterContent, ChoicePoint, GameState } from '@core/types';
import { deriveState, getEffectiveOptions, SKIP_SENTINEL } from '@core/state';
import { isOptionAvailable, shouldInjectNested } from '@core/ruleEngine';
import { evalPredicate } from '@core/predicates';

/** 遍历统计与覆盖证据 */
export interface TraversalStats {
  /** 死局数（可用选项 < 1 的呈现 CP 数） */
  deadEnds: number;
  /** 访问到的（去重后）状态数 */
  visitedStates: number;
  /** 终止状态数（走到 CP 队列末尾） */
  terminalStates: number;
  /** 遍历步数（含哨兵跳过的推进） */
  totalSteps: number;
  /** CP5-1 branch 命中次数（真/假） */
  branchPathA: number;
  branchPathB: number;
  /** CP5-2 skipIf 命中次数（跳过/呈现） */
  skipIfSkips: number;
  /** CP5-4 presentIf 命中次数（呈现/不出现） */
  presentIfPresent: number;
  presentIfAbsent: number;
  /** 三类机制覆盖布尔（两路径均达成为 true） */
  coverage: {
    cp5_1_branch: { pathA: boolean; pathB: boolean };
    cp5_2_skip: { skip: boolean; present: boolean };
    cp5_4_present: { present: boolean; absent: boolean };
  };
}

// 7 个标志位（6 个关键 + 收受严重）用于 state 签名
const FLAG_KEYS = [
  'drunkDriving',
  'gambling',
  'collusion',
  'leak',
  'lifeStyle',
  'defyInspect',
  'receivedSevere',
] as const;

function stateKey(state: GameState, index: number): string {
  const flags = FLAG_KEYS.map((f) => (state.flags[f] ? '1' : '0')).join('');
  return `${state.integrity}|${flags}|${index}`;
}

/**
 * 全5章无死局穷举遍历。
 * @param chapters 全部章节内容（有序）
 * @returns 遍历统计与覆盖证据
 */
export function exploreNoDeadEnd(chapters: ChapterContent[]): TraversalStats {
  const allCps: ChoicePoint[] = chapters.flatMap((c) => c.choicePoints);

  const stats: TraversalStats = {
    deadEnds: 0,
    visitedStates: 0,
    terminalStates: 0,
    totalSteps: 0,
    branchPathA: 0,
    branchPathB: 0,
    skipIfSkips: 0,
    presentIfPresent: 0,
    presentIfAbsent: 0,
    coverage: {
      cp5_1_branch: { pathA: false, pathB: false },
      cp5_2_skip: { skip: false, present: false },
      cp5_4_present: { present: false, absent: false },
    },
  };

  const memo = new Set<string>();

  /**
   * 推进到下一个「出现」的 CP：
   *   - 已记录的 CP（真实选项或 __SKIP__ 哨兵）→ 越过
   *   - presentIf 为假 → 整节不出现（不记录）
   *   - skipIf 为真 → 记录 __SKIP__ 哨兵并重算（持久 +3），不展示
   * 返回推进后的 choices / state / 索引。
   */
  function advance(inputChoices: Record<string, string>): {
    choices: Record<string, string>;
    state: GameState;
    index: number;
  } {
    let choices = inputChoices;
    let state = deriveState(choices, chapters);
    let index = 0;
    while (index < allCps.length) {
      const cp = allCps[index];
      if (choices[cp.id] !== undefined) {
        index++;
        continue;
      }
      // presentIf 为假 → 整节不出现：记录「不出现」覆盖证据后越过
      if (cp.presentIf && !evalPredicate(cp.presentIf, state)) {
        if (cp.id === 'CP5-4') {
          stats.presentIfAbsent++;
          stats.coverage.cp5_4_present.absent = true;
        }
        index++;
        continue;
      }
      // skipIf 为真 → 整点跳过（记录 __SKIP__ 哨兵，持久 +3）：记录「跳过」覆盖证据
      if (cp.skipIf && evalPredicate(cp.skipIf, state)) {
        if (cp.id === 'CP5-2') {
          stats.skipIfSkips++;
          stats.coverage.cp5_2_skip.skip = true;
        }
        choices = { ...choices, [cp.id]: SKIP_SENTINEL };
        state = deriveState(choices, chapters);
        index++;
        continue;
      }
      break;
    }
    return { choices, state, index };
  }

  function walk(choices: Record<string, string>): void {
    const { choices: advancedChoices, state, index } = advance(choices);
    stats.visitedStates++;
    stats.totalSteps++;

    if (index >= allCps.length) {
      stats.terminalStates++;
      return;
    }

    const key = stateKey(state, index);
    if (memo.has(key)) return;
    memo.add(key);

    const cp = allCps[index];

    // 收集三类新机制覆盖证据（仅对「呈现」的 CP 记录；
    // presentIf 不出现 / skipIf 跳过 的覆盖证据在 advance() 中记录）
    if (cp.id === 'CP5-1' && cp.branch) {
      if (evalPredicate(cp.branch.when, state)) {
        stats.branchPathA++;
        stats.coverage.cp5_1_branch.pathA = true;
      } else {
        stats.branchPathB++;
        stats.coverage.cp5_1_branch.pathB = true;
      }
    }
    if (cp.id === 'CP5-2' && cp.skipIf && !evalPredicate(cp.skipIf, state)) {
      // skipIf 为假 → 正常呈现
      stats.coverage.cp5_2_skip.present = true;
    }
    if (cp.id === 'CP5-4' && cp.presentIf && evalPredicate(cp.presentIf, state)) {
      // presentIf 为真 → 正常呈现
      stats.presentIfPresent++;
      stats.coverage.cp5_4_present.present = true;
    }

    // 解析生效选项（branch / variantWhen），再按规则 c 锁定判定可用性
    const opts = getEffectiveOptions(cp, state);
    const available = opts.filter((o) => isOptionAvailable(cp, o, state).available);

    // 死局：呈现的 CP 可用选项 < 1
    if (available.length < 1) {
      stats.deadEnds++;
      return;
    }

    for (const o of available) {
      const newChoices = { ...advancedChoices, [cp.id]: o.id };

      // 规则 a 嵌套子选项注入：枚举嵌套子步并推进
      if (shouldInjectNested(cp, o.id, state) && cp.nested) {
        const nestedState = deriveState(newChoices, chapters);
        const nestedAvail = cp.nested.filter((no) => isOptionAvailable(cp, no, nestedState).available);
        if (nestedAvail.length < 1) {
          stats.deadEnds++;
          continue;
        }
        for (const no of nestedAvail) {
          walk({ ...newChoices, [`${cp.id}#nested`]: no.id });
        }
      } else {
        walk(newChoices);
      }
    }
  }

  walk({});
  return stats;
}
