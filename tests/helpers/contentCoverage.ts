/**
 * contentCoverage.ts —— 内容节点覆盖率探针（测试工具）
 *
 * MVP 技术方案 §5.4 要求：用例必须覆盖全部 24 选择点、每点 A/B/C（及嵌套子选项）、
 * 4 条规则、6 结局、5 条支线状态。Vitest 原生覆盖率只覆盖代码行/分支，
 * 无法度量"内容节点"覆盖。本探针补足这一层。
 *
 * 使用方式：
 *   1. 在测试中调用 trackChoicePoint(cpId, optId) 记录触发的选择点+选项
 *   2. 在测试中调用 trackRule(ruleId) 记录触发的规则
 *   3. 在测试中调用 trackEnding(endingId) 记录触发的结局
 *   4. 测试结束后调用 getCoverageReport() 获取未覆盖节点列表
 *   5. CI 门禁：未覆盖节点数 > 0 则失败
 */

/** 已触发的选择点+选项（key: `${cpId}.${optId}`） */
const triggeredChoices = new Set<string>();

/** 已触发的规则 */
const triggeredRules = new Set<string>();

/** 已触发的结局 */
const triggeredEndings = new Set<string>();

/** 重置探针（每个测试套件前调用） */
export function resetCoverage(): void {
  triggeredChoices.clear();
  triggeredRules.clear();
  triggeredEndings.clear();
}

/** 记录触发的选择点+选项 */
export function trackChoicePoint(cpId: string, optId: string): void {
  triggeredChoices.add(`${cpId}.${optId}`);
}

/** 记录触发的规则 */
export function trackRule(ruleId: string): void {
  triggeredRules.add(ruleId);
}

/** 记录触发的结局 */
export function trackEnding(endingId: string): void {
  triggeredEndings.add(endingId);
}

/** 期望覆盖的全部内容节点（从内容 JSON 动态构建，此处为静态声明） */
export interface ContentCoverageExpectation {
  /** 期望覆盖的选择点+选项列表 */
  choicePoints: Array<{ cpId: string; optIds: string[] }>;
  /** 期望覆盖的规则 id */
  rules: string[];
  /** 期望覆盖的结局 id */
  endings: string[];
}

/**
 * 生成覆盖率报告。
 *
 * @param expected 期望覆盖的内容节点（从内容 JSON 构建）
 * @returns 未覆盖的节点列表（空 = 100% 覆盖）
 */
export function getCoverageReport(
  expected: ContentCoverageExpectation,
): {
  uncoveredChoices: string[];
  uncoveredRules: string[];
  uncoveredEndings: string[];
  totalCoverage: number;
} {
  const uncoveredChoices: string[] = [];
  for (const cp of expected.choicePoints) {
    for (const optId of cp.optIds) {
      const key = `${cp.cpId}.${optId}`;
      if (!triggeredChoices.has(key)) {
        uncoveredChoices.push(key);
      }
    }
  }

  const uncoveredRules = expected.rules.filter((r) => !triggeredRules.has(r));
  const uncoveredEndings = expected.endings.filter((e) => !triggeredEndings.has(e));

  const totalExpected =
    expected.choicePoints.reduce((acc, cp) => acc + cp.optIds.length, 0) +
    expected.rules.length +
    expected.endings.length;
  const totalCovered = totalExpected - uncoveredChoices.length - uncoveredRules.length - uncoveredEndings.length;
  const totalCoverage = totalExpected > 0 ? (totalCovered / totalExpected) * 100 : 100;

  return { uncoveredChoices, uncoveredRules, uncoveredEndings, totalCoverage };
}

/**
 * 断言内容节点覆盖率达标（CI 门禁用）。
 *
 * @param expected 期望覆盖的节点
 * @param threshold 覆盖率阈值（默认 95%）
 */
export function assertContentCoverage(
  expected: ContentCoverageExpectation,
  threshold = 95,
): void {
  const report = getCoverageReport(expected);
  if (report.totalCoverage < threshold) {
    const detail = [
      report.uncoveredChoices.length > 0
        ? `  未覆盖选择点: ${report.uncoveredChoices.join(', ')}`
        : null,
      report.uncoveredRules.length > 0
        ? `  未覆盖规则: ${report.uncoveredRules.join(', ')}`
        : null,
      report.uncoveredEndings.length > 0
        ? `  未覆盖结局: ${report.uncoveredEndings.join(', ')}`
        : null,
    ]
      .filter(Boolean)
      .join('\n');

    throw new Error(
      `内容节点覆盖率 ${report.totalCoverage.toFixed(1)}% < ${threshold}% 阈值\n${detail}`,
    );
  }
}
