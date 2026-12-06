/**
 * stateEnumerator.ts —— 状态穷举器（测试工具）
 *
 * 从 spike validate.ts 的 enumerateChoices 函数升级为可复用测试工具。
 * 核心能力：给定一组选择点，枚举所有可能的选项组合（笛卡尔积），
 * 用于穷举验证"无死局"不变量。
 *
 * 迁移来源：src/spike/validate.ts → enumerateChoices()
 *
 * 使用方式：
 *   const combos = enumerateChoices(ch1.choicePoints);  // 第1章 3^4 = 81 组合
 *   const combos2 = enumerateChoices(ch2.choicePoints); // 第2章 3^6 = 729 组合
 *   // 笛卡尔积：81 × 729 = 59,049 个"进入第4章前"状态
 *
 * Sprint 7.3 升级目标：扩展至全 5 章穷举（含 CP5-4 presentIf 两路径）
 */

/**
 * 选择点最小接口（与 src/core/types.ts ChoicePoint 子集兼容）。
 * 仅需 id + options[].id，保证穷举器不耦合完整类型。
 */
export interface EnumerableChoicePoint {
  id: string;
  options: Array<{ id: string }>;
}

/**
 * 枚举一组选择点的所有选项组合（笛卡尔积）。
 *
 * @param cps 选择点列表（有序）
 * @returns 每个元素是 { [cpId]: optionId } 的选择映射
 *
 * @example
 * // 3 个选择点，每个 3 选项 → 3^3 = 27 组合
 * const combos = enumerateChoices([
 *   { id: 'CP1', options: [{ id: 'A' }, { id: 'B' }, { id: 'C' }] },
 *   { id: 'CP2', options: [{ id: 'A' }, { id: 'B' }, { id: 'C' }] },
 *   { id: 'CP3', options: [{ id: 'A' }, { id: 'B' }, { id: 'C' }] },
 * ]);
 * // combos.length === 27
 */
export function enumerateChoices(cps: EnumerableChoicePoint[]): Record<string, string>[] {
  let combos: Record<string, string>[] = [{}];
  for (const cp of cps) {
    const ids = cp.options.map((o) => o.id);
    const next: Record<string, string>[] = [];
    for (const c of combos) {
      for (const id of ids) {
        next.push({ ...c, [cp.id]: id });
      }
    }
    combos = next;
  }
  return combos;
}

/**
 * 笛卡尔积合并两组选择组合（用于跨章节穷举）。
 *
 * @example
 * const ch1Combos = enumerateChoices(ch1.choicePoints); // 81
 * const ch2Combos = enumerateChoices(ch2.choicePoints); // 729
 * const merged = cartesianMerge(ch1Combos, ch2Combos);  // 59,049
 */
export function cartesianMerge(
  ...groups: Record<string, string>[][]
): Record<string, string>[] {
  return groups.reduce<Record<string, string>[]>(
    (acc, group) => acc.flatMap((a) => group.map((b) => ({ ...a, ...b }))),
    [{}],
  );
}

/**
 * 统计穷举规模（用于报告输出）。
 *
 * @example
 * const { total, perChapter } = reportScale([ch1, ch2, ch4]);
 * // total = 81 × 729 × 243 = 14,348,907（全 3 章穷举）
 */
export function reportScale(
  chapters: Array<{ chapter: number; choicePoints: EnumerableChoicePoint[] }>,
): { perChapter: Array<{ chapter: number; combos: number }>; total: number } {
  const perChapter = chapters.map((ch) => ({
    chapter: ch.chapter,
    combos: ch.choicePoints.reduce((acc, cp) => acc * cp.options.length, 1),
  }));
  const total = perChapter.reduce((acc, c) => acc * c.combos, 1);
  return { perChapter, total };
}
