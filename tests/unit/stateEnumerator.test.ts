/**
 * stateEnumerator.test.ts —— 状态穷举器单元测试（可立即运行）
 *
 * 这是测试框架中第一个可运行的测试——不依赖引擎代码，仅验证测试工具本身。
 * 当 S1.2-S1.5 完成后，engine 测试（ruleEngine.test.ts / state.test.ts）将参照
 * 本文件的模式编写。
 */
import { describe, it, expect } from 'vitest';
import {
  enumerateChoices,
  cartesianMerge,
  reportScale,
} from '../helpers/stateEnumerator';

describe('enumerateChoices', () => {
  it('单选择点 3 选项 → 3 组合', () => {
    const cps = [
      { id: 'CP1', options: [{ id: 'A' }, { id: 'B' }, { id: 'C' }] },
    ];
    const combos = enumerateChoices(cps);
    expect(combos).toHaveLength(3);
    expect(combos[0]).toEqual({ CP1: 'A' });
    expect(combos[2]).toEqual({ CP1: 'C' });
  });

  it('4 选择点各 3 选项 → 3^4 = 81 组合（第1章规模）', () => {
    const cps = Array.from({ length: 4 }, (_, i) => ({
      id: `CP1-${i + 1}`,
      options: [{ id: 'A' }, { id: 'B' }, { id: 'C' }],
    }));
    const combos = enumerateChoices(cps);
    expect(combos).toHaveLength(81);
    // 每个组合应有 4 个键
    expect(Object.keys(combos[0])).toHaveLength(4);
  });

  it('6 选择点各 3 选项 → 3^6 = 729 组合（第2章规模）', () => {
    const cps = Array.from({ length: 6 }, (_, i) => ({
      id: `CP2-${i + 1}`,
      options: [{ id: 'A' }, { id: 'B' }, { id: 'C' }],
    }));
    const combos = enumerateChoices(cps);
    expect(combos).toHaveLength(729);
  });

  it('空选择点列表 → 1 个空组合', () => {
    const combos = enumerateChoices([]);
    expect(combos).toHaveLength(1);
    expect(combos[0]).toEqual({});
  });
});

describe('cartesianMerge', () => {
  it('81 × 729 = 59,049（spike 穷举规模）', () => {
    const ch1 = enumerateChoices(
      Array.from({ length: 4 }, (_, i) => ({
        id: `CP1-${i + 1}`,
        options: [{ id: 'A' }, { id: 'B' }, { id: 'C' }],
      })),
    );
    const ch2 = enumerateChoices(
      Array.from({ length: 6 }, (_, i) => ({
        id: `CP2-${i + 1}`,
        options: [{ id: 'A' }, { id: 'B' }, { id: 'C' }],
      })),
    );
    const merged = cartesianMerge(ch1, ch2);
    expect(merged).toHaveLength(59_049);
    // 验证合并后每个组合有 10 个键（4+6）
    expect(Object.keys(merged[0])).toHaveLength(10);
  });
});

describe('reportScale', () => {
  it('计算跨章节穷举总规模', () => {
    const chapters = [
      {
        chapter: 1,
        choicePoints: Array.from({ length: 4 }, () => ({
          id: 'x',
          options: [{ id: 'A' }, { id: 'B' }, { id: 'C' }],
        })),
      },
      {
        chapter: 2,
        choicePoints: Array.from({ length: 6 }, () => ({
          id: 'x',
          options: [{ id: 'A' }, { id: 'B' }, { id: 'C' }],
        })),
      },
    ];
    const { perChapter, total } = reportScale(chapters);
    expect(perChapter[0]).toEqual({ chapter: 1, combos: 81 });
    expect(perChapter[1]).toEqual({ chapter: 2, combos: 729 });
    expect(total).toBe(59_049);
  });
});
