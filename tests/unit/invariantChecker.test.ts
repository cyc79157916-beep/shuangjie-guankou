/**
 * invariantChecker.test.ts —— 不变量校验器单元测试（可立即运行）
 *
 * 验证 checkContentInvariants 能正确检测各类违规。
 * 不依赖引擎代码，仅依赖测试工具本身 + 构造的测试数据。
 */
import { describe, it, expect } from 'vitest';
import {
  checkContentInvariants,
  assertInvariants,
  type InvariantChapter,
  type InvariantRule,
} from '../helpers/invariantChecker';

// ---- 测试数据构造 ----

const validRules: InvariantRule[] = [
  { id: 'a', kind: 'unlock', when: 'humanDebt' },
  { id: 'b', kind: 'variant', when: 'qianfangTriggered' },
  { id: 'c', kind: 'lock', when: 'deepFall>=4' },
  { id: 'd', kind: 'variant', when: 'cleanLine' },
];

function makeOption(id: string, extra: Partial<{ alwaysAvailable: boolean; lockedBy: string[] }> = {}) {
  return { id, ...extra };
}

function makeCP(
  id: string,
  options: Array<{ id: string; alwaysAvailable?: boolean; lockedBy?: string[] }>,
  extra: Partial<InvariantChapter['choicePoints'][0]> = {},
) {
  return { id, options, ...extra };
}

// ---- 测试用例 ----

describe('checkContentInvariants ① ≥2 可用', () => {
  it('移除锁定选项后剩余 ≥2 → 通过', () => {
    const chapters: InvariantChapter[] = [{
      chapter: 4,
      choicePoints: [
        makeCP('CP4-1', [
          makeOption('A', { lockedBy: ['c'] }),
          makeOption('B'),
          makeOption('C'),
        ]),
      ],
    }];
    const violations = checkContentInvariants(chapters, validRules);
    expect(violations.filter((v) => v.invariant === '①')).toHaveLength(0);
  });

  it('移除锁定选项后剩余 <2 → 违规', () => {
    const chapters: InvariantChapter[] = [{
      chapter: 4,
      choicePoints: [
        makeCP('CP4-X', [
          makeOption('A', { lockedBy: ['c'] }),
          makeOption('B'),
        ]),
      ],
    }];
    const violations = checkContentInvariants(chapters, validRules);
    expect(violations.some((v) => v.invariant === '①' && v.choicePoint === 'CP4-X')).toBe(true);
  });
});

describe('checkContentInvariants ② CP4-4.A alwaysAvailable', () => {
  it('CP4-4.A 含 alwaysAvailable → 通过', () => {
    const chapters: InvariantChapter[] = [{
      chapter: 4,
      choicePoints: [
        makeCP('CP4-4', [
          makeOption('A', { alwaysAvailable: true }),
          makeOption('B'),
          makeOption('C'),
        ]),
      ],
    }];
    const violations = checkContentInvariants(chapters, validRules);
    expect(violations.filter((v) => v.invariant === '②')).toHaveLength(0);
  });

  it('CP4-4.A 缺 alwaysAvailable → 违规', () => {
    const chapters: InvariantChapter[] = [{
      chapter: 4,
      choicePoints: [
        makeCP('CP4-4', [
          makeOption('A'),
          makeOption('B'),
          makeOption('C'),
        ]),
      ],
    }];
    const violations = checkContentInvariants(chapters, validRules);
    expect(violations.some((v) => v.invariant === '②')).toBe(true);
  });
});

describe('checkContentInvariants ③ 变体存在', () => {
  it('variantWhen 引用存在的变体 → 通过', () => {
    const chapters: InvariantChapter[] = [{
      chapter: 4,
      choicePoints: [
        makeCP('CP4-5', [
          makeOption('A'),
          makeOption('B'),
          makeOption('C'),
        ], {
          variantWhen: [{ rule: 'b', use: 'qianfang' }],
          variants: { qianfang: { options: [makeOption('A'), makeOption('B'), makeOption('C')] } },
        }),
      ],
    }];
    const violations = checkContentInvariants(chapters, validRules);
    expect(violations.filter((v) => v.invariant === '③')).toHaveLength(0);
  });

  it('variantWhen 引用不存在的变体 → 违规', () => {
    const chapters: InvariantChapter[] = [{
      chapter: 4,
      choicePoints: [
        makeCP('CP4-5', [
          makeOption('A'),
          makeOption('B'),
          makeOption('C'),
        ], {
          variantWhen: [{ rule: 'b', use: 'nonexistent' }],
        }),
      ],
    }];
    const violations = checkContentInvariants(chapters, validRules);
    expect(violations.some((v) => v.invariant === '③')).toBe(true);
  });
});

describe('checkContentInvariants ④ 规则 id 合法', () => {
  it('lockedBy 引用合法规则 → 通过', () => {
    const chapters: InvariantChapter[] = [{
      chapter: 4,
      choicePoints: [
        makeCP('CP4-1', [
          makeOption('A', { lockedBy: ['c'] }),
          makeOption('B'),
          makeOption('C'),
        ]),
      ],
    }];
    const violations = checkContentInvariants(chapters, validRules);
    expect(violations.filter((v) => v.invariant === '④')).toHaveLength(0);
  });

  it('lockedBy 引用未定义规则 → 违规', () => {
    const chapters: InvariantChapter[] = [{
      chapter: 4,
      choicePoints: [
        makeCP('CP4-1', [
          makeOption('A', { lockedBy: ['x'] }),
          makeOption('B'),
          makeOption('C'),
        ]),
      ],
    }];
    const violations = checkContentInvariants(chapters, validRules);
    expect(violations.some((v) => v.invariant === '④')).toBe(true);
  });
});

describe('checkContentInvariants ⑤ 规则 id 枚举', () => {
  it('规则 id 为 a/b/c/d → 通过', () => {
    const violations = checkContentInvariants([], validRules);
    expect(violations.filter((v) => v.invariant === '⑤')).toHaveLength(0);
  });

  it('规则 id 非法 → 违规', () => {
    const badRules: InvariantRule[] = [
      { id: 'x', kind: 'lock', when: 'something' },
    ];
    const violations = checkContentInvariants([], badRules);
    expect(violations.some((v) => v.invariant === '⑤')).toBe(true);
  });
});

describe('assertInvariants', () => {
  it('全部通过时不抛异常', () => {
    const chapters: InvariantChapter[] = [{
      chapter: 4,
      choicePoints: [
        makeCP('CP4-4', [
          makeOption('A', { alwaysAvailable: true }),
          makeOption('B'),
          makeOption('C'),
        ]),
      ],
    }];
    expect(() => assertInvariants(chapters, validRules)).not.toThrow();
  });

  it('有违规时抛异常含详细信息', () => {
    const chapters: InvariantChapter[] = [{
      chapter: 4,
      choicePoints: [
        makeCP('CP4-4', [makeOption('A'), makeOption('B')]), // 缺 alwaysAvailable + 缺第3选项
      ],
    }];
    expect(() => assertInvariants(chapters, validRules)).toThrow(/不变量校验失败/);
    expect(() => assertInvariants(chapters, validRules)).toThrow(/②/);
  });
});
