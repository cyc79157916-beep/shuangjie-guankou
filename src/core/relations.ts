/**
 * relations.ts —— 关系值系统（v3.2新增）
 *
 * 管理4个关系值：张伟信任/妻子怀疑/钱芳纠缠/组织关注
 * 影响NPC行为与暗线触发
 */
import type { Option, RelationKey, Relations } from './types';

// ============================================================================
// 常量
// ============================================================================

/** 关系值最小值 */
export const RELATION_MIN = 0;

/** 关系值最大值 */
export const RELATION_MAX = 10;

// ============================================================================
// 纯函数
// ============================================================================

/**
 * 关系值截断到 [0, 10]
 */
export function clampRelation(v: number): number {
  return Math.max(RELATION_MIN, Math.min(RELATION_MAX, v));
}

/**
 * 创建初始关系值
 */
export function createInitialRelations(): Relations {
  return {
    zhangweiTrust: 0,
    wifeSuspicion: 0,
    wifeExpectation: 0,
    qianfangEntangle: 0,
    orgAttention: 0,
  };
}

/**
 * 应用关系值变化
 */
export function applyRelationChange(
  relations: Relations,
  key: RelationKey,
  delta: number
): Relations {
  return {
    ...relations,
    [key]: clampRelation(relations[key] + delta),
  };
}

/**
 * 检查关系值阈值
 */
export function checkRelationThreshold(
  relations: Relations,
  key: RelationKey,
  threshold: number
): boolean {
  return relations[key] >= threshold;
}

/**
 * 获取关系值描述（用于暗线触发提示）
 */
export function getRelationDescription(key: RelationKey, value: number): string {
  const descriptions: Record<RelationKey, [string, string, string]> = {
    zhangweiTrust: ['张伟对你印象一般', '张伟很信任你', '张伟把你当兄弟'],
    wifeSuspicion: ['妻子信任你', '妻子有些怀疑', '妻子明显起疑'],
    wifeExpectation: ['妻子没有期待', '妻子有所期待', '妻子期待很高'],
    qianfangEntangle: ['钱芳只是认识', '钱芳主动联系', '钱芳频繁纠缠'],
    orgAttention: ['组织未关注', '组织开始关注', '组织高度关注'],
  };

  const [low, mid, high] = descriptions[key];
  if (value <= 3) return low;
  if (value <= 7) return mid;
  return high;
}

// ============================================================================
// 关系值效果
// ============================================================================

/**
 * 应用关系值对选项的影响（纯展示层改写：文本/内心独白，不改数值）。
 * 由表现层在渲染前调用；引擎结算仍按原始 effect 执行。
 */
export function applyRelationEffects(
  options: Option[],
  relations: Relations
): Option[] {
  return options.map(opt => {
    const newOpt = { ...opt };

    // 张伟信任值影响
    if (relations.zhangweiTrust >= 5 && opt.id === 'A' && opt.text.includes('拒绝')) {
      newOpt.text = opt.text.replace('拒绝', '犹豫');
      newOpt.innerThought = '你想拒绝，但想到之前帮过他，话到嘴边说不出口。';
    }

    // 妻子怀疑度影响
    if (relations.wifeSuspicion >= 5 && opt.id === 'C' && opt.text.includes('隐瞒')) {
      newOpt.text = opt.text.replace('隐瞒', '犹豫');
      newOpt.innerThought = '你想隐瞒，但看着妻子的眼睛，你发现再也骗不下去了。';
    }

    return newOpt;
  });
}
