/**
 * invariantChecker.ts —— 不变量校验器（测试工具 + CI 闸门）
 *
 * 从 spike loader.ts 的 checkContentInvariants 函数升级为可复用测试工具。
 * 同时被 loader（运行时）和测试（CI 闸门）复用，保证"一处定义，两处使用"。
 *
 * 迁移来源：src/spike/loader.ts → checkContentInvariants()
 *
 * 五项不变量（设计 §5.3 CI 闸门）：
 *   ① 死局防护（v3.2 调整）：任何选项集移除被规则 c 命中的选项后 ≥ 1；
 *      基础选项集额外要求 ≥ 2（变体允许单选项漏斗，如 CP4-1B.afterAccept）
 *   ② CP4-4.A 含 alwaysAvailable（酒驾一票否决须永不锁）
 *   ③ 所有 variantWhen 引用的变体存在
 *   ④ 所有 lockedBy 引用的规则 id 合法（a-h）
 *   ⑤ 所有 rules.json 的 id 合法（a-h）
 *
 * Sprint 7.3 升级目标：补充 ⑥ 谓词 id 在引擎注册（skipIf/presentIf/branch 引用合法）
 */

/**
 * 不变量校验所需的最小数据接口（与 src/core/types.ts 兼容）。
 * 仅需校验用到的字段，保证校验器不耦合完整类型。
 */
export interface InvariantOption {
  id: string;
  alwaysAvailable?: boolean;
  lockedBy?: string[];
}

export interface InvariantChoicePoint {
  id: string;
  options: InvariantOption[];
  variants?: Record<string, { options: InvariantOption[] }>;
  variantWhen?: Array<{ rule: string; use: string }>;
  skipIf?: string;
  presentIf?: string;
}

export interface InvariantChapter {
  chapter: number;
  choicePoints: InvariantChoicePoint[];
}

export interface InvariantRule {
  id: string;
  kind: string;
  when: string;
}

/**
 * 不变量校验结果
 */
export interface InvariantViolation {
  invariant: string;     // 不变量编号 ①-⑥
  choicePoint?: string;  // 涉及的选择点
  option?: string;       // 涉及的选项
  message: string;       // 违规描述
}

/**
 * 内容不变量校验（设计 §5.3 CI 闸门）。
 *
 * @param chapters 全部章节内容
 * @param rules 规则表
 * @returns 违规列表（空数组 = 全部通过）
 *
 * @example
 * const violations = checkContentInvariants(chapters, rules);
 * expect(violations).toHaveLength(0); // CI 闸门：有违规即构建失败
 */
export function checkContentInvariants(
  chapters: InvariantChapter[],
  rules: InvariantRule[],
): InvariantViolation[] {
  const violations: InvariantViolation[] = [];
  const ruleIds = new Set(rules.map((r) => r.id));

  for (const ch of chapters) {
    for (const cp of ch.choicePoints) {
      // 收集所有选项集（基础 + 各变体），标注是否为基础集
      const optionSets: Array<{ isBase: boolean; set: InvariantOption[] }> = [
        { isBase: true, set: cp.options },
      ];
      if (cp.variants) {
        for (const key of Object.keys(cp.variants)) {
          optionSets.push({ isBase: false, set: cp.variants[key].options });
        }
      }

      // ① 死局防护（v3.2）：任何选项集移除规则 c 锁定项后 ≥ 1；基础选项集 ≥ 2
      for (const { isBase, set } of optionSets) {
        const lockable = set.filter((o) => (o.lockedBy ?? []).some((r) => r === 'c'));
        const remaining = set.length - lockable.length;
        if (remaining < 1) {
          violations.push({
            invariant: '①',
            choicePoint: cp.id,
            message: '移除锁定选项后剩余 0，存在死局',
          });
        } else if (isBase && remaining < 2) {
          violations.push({
            invariant: '①',
            choicePoint: cp.id,
            message: `基础选项集移除锁定选项后剩余 ${remaining} < 2，违反设计规范`,
          });
        }
      }

      // ④ 所有 lockedBy 引用的规则 id 合法
      for (const { set } of optionSets) {
        for (const o of set) {
          for (const r of o.lockedBy ?? []) {
            if (!ruleIds.has(r)) {
              violations.push({
                invariant: '④',
                choicePoint: cp.id,
                option: o.id,
                message: `引用未定义规则 ${r}`,
              });
            }
          }
        }
      }

      // ② CP4-4.A 含 alwaysAvailable
      if (cp.id === 'CP4-4') {
        const a = cp.options.find((o) => o.id === 'A');
        if (!a?.alwaysAvailable) {
          violations.push({
            invariant: '②',
            choicePoint: cp.id,
            option: 'A',
            message: 'CP4-4.A 缺少 alwaysAvailable（酒驾一票否决须永不锁）',
          });
        }
      }

      // ③ 所有 variantWhen 引用的变体存在
      for (const vw of cp.variantWhen ?? []) {
        if (!cp.variants || !cp.variants[vw.use]) {
          violations.push({
            invariant: '③',
            choicePoint: cp.id,
            message: `variantWhen 引用变体 ${vw.use} 不存在`,
          });
        }
      }
    }
  }

  // ⑤ 所有 rules.json 的 id 合法（a-h；e-h 为 v3.2 承诺升级锁定）
  for (const r of rules) {
    if (!['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].includes(r.id)) {
      violations.push({
        invariant: '⑤',
        message: `规则 id 非法：${r.id}`,
      });
    }
  }

  return violations;
}

/**
 * 断言不变量全部通过（测试用快捷方法）。
 * 有违规时抛出含详细信息的 AssertionError。
 */
export function assertInvariants(
  chapters: InvariantChapter[],
  rules: InvariantRule[],
): void {
  const violations = checkContentInvariants(chapters, rules);
  if (violations.length > 0) {
    const detail = violations
      .map((v) => `  [不变量${v.invariant}] ${v.choicePoint ?? ''}.${v.option ?? ''}: ${v.message}`)
      .join('\n');
    throw new AssertionError(
      `内容不变量校验失败，发现 ${violations.length} 处违规：\n${detail}`,
    );
  }
}

/**
 * 自定义 AssertionError（不依赖 Node assert，浏览器兼容）
 */
class AssertionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AssertionError';
  }
}
