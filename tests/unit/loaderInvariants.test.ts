/**
 * loaderInvariants.test.ts —— loader 不变量⑥ 单元测试（S2.2 谓词护栏）
 *
 * 验证 checkContentInvariants 对三类新机制的谓词/变体引用合法性校验：
 *   - skipIf / presentIf 引用的谓词 id 必须已在引擎注册
 *   - branch.when 引用的谓词 id 必须已注册
 *   - branch.use / branch.else 引用的变体必须存在
 *
 * 不修改任何真实内容文件，全部用合成假章节驱动。
 */
import { describe, it, expect } from 'vitest';
import { checkContentInvariants } from '@content/loader';
import type { ChapterContent, RulesContent, ChoicePoint, Variant } from '@core/types';

/** 合成一个只含 1 个 CP 的假章节 */
function makeChapter(cpOverrides: Partial<ChoicePoint>): ChapterContent {
  const base: ChoicePoint = {
    id: 'CPX-1',
    title: '测试点',
    narration: '测试旁白',
    options: [
      { id: 'A', type: 'green', text: '选项A' },
      { id: 'B', type: 'green', text: '选项B' },
    ],
  };
  return {
    version: 'test',
    chapter: 9,
    title: '测试章',
    choicePoints: [{ ...base, ...cpOverrides }],
  };
}

/** 一个含 2 选项的变体选项集 */
function vset(): Variant {
  return {
    options: [
      { id: 'A', type: 'green', text: 'A' },
      { id: 'B', type: 'green', text: 'B' },
    ],
  };
}

/** a/b/c/d 四规则齐全的假规则表（id 合法，不引入 ④⑤ 噪音） */
const rules: RulesContent = {
  version: 'test',
  rules: [
    { id: 'a', kind: 'unlock', when: 'humanDebt', description: 'a', effect: {} },
    { id: 'b', kind: 'variant', when: 'qianfangTriggered', description: 'b', effect: {} },
    { id: 'c', kind: 'lock', when: 'deepFallCountGe4', description: 'c', effect: {} },
    { id: 'd', kind: 'variant', when: 'cleanLine', description: 'd', effect: {} },
  ],
};

const SIX = '不变量⑥';
const hasSix = (vs: string[], key: string) => vs.some((v) => v.includes(SIX) && v.includes(key));

describe('loader 不变量⑥：谓词 id 合法性', () => {
  it('skipIf 引用未注册谓词 → ⑥ 违规', () => {
    const ch = makeChapter({ skipIf: 'badId' });
    const v = checkContentInvariants([ch], rules);
    expect(hasSix(v, 'CPX-1.skipIf 引用未注册谓词 badId')).toBe(true);
  });

  it('presentIf 引用未注册谓词 → ⑥ 违规', () => {
    const ch = makeChapter({ presentIf: 'badId' });
    const v = checkContentInvariants([ch], rules);
    expect(hasSix(v, 'CPX-1.presentIf 引用未注册谓词 badId')).toBe(true);
  });

  it('branch.when 引用未注册谓词 → ⑥ 违规', () => {
    const ch = makeChapter({
      branch: { when: 'badId', use: 'pathA', else: 'pathB' },
      variants: { pathA: vset(), pathB: vset() },
    });
    const v = checkContentInvariants([ch], rules);
    expect(hasSix(v, 'CPX-1.branch.when 引用未注册谓词 badId')).toBe(true);
  });

  it('branch.use 指向缺失变体 → ⑥ 违规', () => {
    const ch = makeChapter({
      branch: { when: 'receivedCountIsZero', use: 'missing', else: 'pathB' },
      variants: { pathB: vset() },
    });
    const v = checkContentInvariants([ch], rules);
    expect(hasSix(v, 'CPX-1.branch.use 引用变体 missing 不存在')).toBe(true);
  });

  it('branch.else 指向缺失变体 → ⑥ 违规', () => {
    const ch = makeChapter({
      branch: { when: 'receivedCountIsZero', use: 'pathA', else: 'missing' },
      variants: { pathA: vset() },
    });
    const v = checkContentInvariants([ch], rules);
    expect(hasSix(v, 'CPX-1.branch.else 引用变体 missing 不存在')).toBe(true);
  });

  it('合法谓词 id + 合法变体 → 无 ⑥ 违规', () => {
    const ch = makeChapter({
      skipIf: 'receivedCountIsZero',
      presentIf: 'qianfangTriggered',
      branch: { when: 'integrityGe50AndNoFlags', use: 'pathA', else: 'pathB' },
      variants: { pathA: vset(), pathB: vset() },
    });
    const v = checkContentInvariants([ch], rules);
    expect(v.some((x) => x.includes(SIX))).toBe(false);
  });
});
