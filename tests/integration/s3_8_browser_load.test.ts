// @vitest-environment jsdom
/**
 * s3_8_browser_load.test.ts —— S3.8 浏览器内容加载层验证（jsdom 等价环境）
 *
 * 在 jsdom 环境（无 node:fs）下 import 并调用 loadContent()：
 *   - 若 loader 仍静态依赖 node:*，导入即抛错（__vite-browser-external 无真实导出）；
 *   - 验证 S3.8 改造后 loader 在「浏览器等价环境」下可加载，且返回 5 章。
 *
 * 关键独立证据：jsdom 没有 node:fs / node:path 等，任何残留 node:* 静态依赖
 * 都会让该用例在 import 阶段直接暴露（与 s3_7 node 环境用例形成互补覆盖）。
 *
 * 不修改 src/core/*，不写游戏逻辑；仅驱动既有 loader。
 */
import { describe, it, expect } from 'vitest';
import { loadContent } from '@content/loader';

describe('S3.8 浏览器内容加载层（jsdom 等价环境）', () => {
  it('loadContent 在 jsdom 下可加载且不抛错，返回 5 章', () => {
    // 不抛错 = loader 在浏览器等价环境下无 node:* 静态依赖。
    expect(() => {
      const { chapters, rules, darklines, innerVoices, endingMatrix } = loadContent();
      // 与现有调用方（main.tsx / s3_7 测试）完全兼容的形状。
      expect(chapters).toHaveLength(5);
      expect(Array.isArray(rules.rules)).toBe(true);
      // 模块2 v3.2：规则 id 扩为 a-h（e-h 为承诺升级锁定）
      expect(rules.rules.map((r) => r.id).sort()).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
      // v3.2 新增聚合：暗线 8 条 / 内心戏 15 条 / 结局矩阵 6 档
      expect(darklines).toHaveLength(8);
      expect(innerVoices).toHaveLength(15);
      expect(Object.keys(endingMatrix.endingMatrix)).toHaveLength(6);
      expect(endingMatrix.valueDesign.initialIntegrity).toBe(50);
    }).not.toThrow();
  });

  it('章节按 1-5 顺序加载（glob 无序键已按章节号排序）', () => {
    const { chapters } = loadContent();
    expect(chapters.map((c) => c.chapter)).toEqual([1, 2, 3, 4, 5]);
    // 首章含 CP1、末章含 CP5，证明排序与旧 ALL_CHAPTER_FILES 一致。
    expect(chapters[0].choicePoints[0].id).toBe('CP1-1');
    expect(chapters[4].choicePoints[0].id).toBe('CP5-1');
  });
});
