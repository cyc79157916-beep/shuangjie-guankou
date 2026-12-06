/**
 * relations.test.ts —— 关系值系统单元测试（模块4 覆盖率补齐）
 *
 * 覆盖：clampRelation 截断 / createInitialRelations / applyRelationChange /
 * checkRelationThreshold / getRelationDescription（5 键 × 三档边界）/
 * applyRelationEffects（模块6 预埋的表现层改写：触发与不触发路径）。
 */
import { describe, it, expect } from 'vitest';
import {
  RELATION_MIN,
  RELATION_MAX,
  clampRelation,
  createInitialRelations,
  applyRelationChange,
  checkRelationThreshold,
  getRelationDescription,
  applyRelationEffects,
} from '@core/relations';
import type { Option, RelationKey } from '@core/types';

describe('clampRelation / createInitialRelations', () => {
  it('clampRelation：超出 [0,10] 截断', () => {
    expect(clampRelation(-1)).toBe(RELATION_MIN);
    expect(clampRelation(5)).toBe(5);
    expect(clampRelation(11)).toBe(RELATION_MAX);
  });

  it('createInitialRelations：5 个关系值全为 0', () => {
    const r = createInitialRelations();
    expect(r).toEqual({
      zhangweiTrust: 0,
      wifeSuspicion: 0,
      wifeExpectation: 0,
      qianfangEntangle: 0,
      orgAttention: 0,
    });
  });
});

describe('applyRelationChange / checkRelationThreshold', () => {
  it('applyRelationChange：增量应用并截断，不改动原对象', () => {
    const base = createInitialRelations();
    const raised = applyRelationChange(base, 'zhangweiTrust', 3);
    expect(raised.zhangweiTrust).toBe(3);
    expect(base.zhangweiTrust).toBe(0); // 不可变

    expect(applyRelationChange(raised, 'zhangweiTrust', 20).zhangweiTrust).toBe(10);
    expect(applyRelationChange(base, 'wifeSuspicion', -3).wifeSuspicion).toBe(0);
  });

  it('checkRelationThreshold：达到/未达到阈值', () => {
    const r = { ...createInitialRelations(), orgAttention: 3 };
    expect(checkRelationThreshold(r, 'orgAttention', 3)).toBe(true);
    expect(checkRelationThreshold(r, 'orgAttention', 4)).toBe(false);
  });
});

describe('getRelationDescription（三档文案边界）', () => {
  const cases: [RelationKey, string, string, string][] = [
    ['zhangweiTrust', '张伟对你印象一般', '张伟很信任你', '张伟把你当兄弟'],
    ['wifeSuspicion', '妻子信任你', '妻子有些怀疑', '妻子明显起疑'],
    ['wifeExpectation', '妻子没有期待', '妻子有所期待', '妻子期待很高'],
    ['qianfangEntangle', '钱芳只是认识', '钱芳主动联系', '钱芳频繁纠缠'],
    ['orgAttention', '组织未关注', '组织开始关注', '组织高度关注'],
  ];

  it.each(cases)('%s：低(≤3)/中(4-7)/高(≥8) 三档', (key, low, mid, high) => {
    expect(getRelationDescription(key, 0)).toBe(low);
    expect(getRelationDescription(key, 3)).toBe(low);
    expect(getRelationDescription(key, 4)).toBe(mid);
    expect(getRelationDescription(key, 7)).toBe(mid);
    expect(getRelationDescription(key, 8)).toBe(high);
    expect(getRelationDescription(key, 10)).toBe(high);
  });
});

describe('applyRelationEffects（表现层改写，不改数值）', () => {
  const opt = (id: string, text: string): Option => ({ id, type: 'green', text });

  it('张伟信任 ≥5 且 A 选项含「拒绝」→ 文本改写 + 注入内心独白', () => {
    const relations = { ...createInitialRelations(), zhangweiTrust: 5 };
    const [result] = applyRelationEffects([opt('A', '当场拒绝')], relations);
    expect(result.text).toBe('当场犹豫');
    expect(result.innerThought).toContain('说不出口');
  });

  it('张伟信任 <5 → 不改写', () => {
    const relations = { ...createInitialRelations(), zhangweiTrust: 4 };
    const [result] = applyRelationEffects([opt('A', '当场拒绝')], relations);
    expect(result.text).toBe('当场拒绝');
    expect(result.innerThought).toBeUndefined();
  });

  it('妻子怀疑 ≥5 且 C 选项含「隐瞒」→ 文本改写 + 注入内心独白', () => {
    const relations = { ...createInitialRelations(), wifeSuspicion: 6 };
    const [result] = applyRelationEffects([opt('C', '选择隐瞒')], relations);
    expect(result.text).toBe('选择犹豫');
    expect(result.innerThought).toContain('骗不下去');
  });

  it('id/文本不匹配或阈值未达 → 原样返回', () => {
    const relations = { ...createInitialRelations(), zhangweiTrust: 10, wifeSuspicion: 10 };
    const input = [opt('B', '拒绝但不匹配A'), opt('A', '不含关键词'), opt('C', '坦白')];
    const result = applyRelationEffects(input, relations);
    expect(result.map((o) => o.text)).toEqual(input.map((o) => o.text));
    expect(result.every((o) => o.innerThought === undefined)).toBe(true);
    // 不改动原数组元素
    expect(result[0]).not.toBe(input[0]);
  });
});
