/**
 * chapter35.test.ts —— 第3/5章内容接入验证（S3.2 / S3.3）
 *
 * S3.2（第3章接入）：
 *   - chapter3.json 被正确加载（4 个 CP）
 *   - 通过 Schema 校验（validateAllSchemas）与不变量校验（checkContentInvariants）
 *   - 全链路：CP3-3 选 B/C → qianfangTriggered===true → CP5-4（presentIf）出现
 *
 * S3.3（第5章接入）：
 *   - chapter5.json 被正确加载（6 个 CP）
 *   - 三类机制标记齐全：CP5-1.branch / CP5-2.skipIf / CP5-4.presentIf
 *   - 在 StoryRunner + deriveState 下三机制均正确（各自路径在 storyRunner.test.ts / noDeadEnd.test.ts 已穷举）
 *
 * 注：穷举级「全5章 0 死局 + 两路径覆盖」由 noDeadEnd.test.ts 的 exploreNoDeadEnd 负责，
 * 本文件只做内容接入层面的定点验证，避免重复运行昂贵遍历。
 */
import { describe, it, expect } from 'vitest';
// S3.8：validateAllSchemas 已拆到 dev/CI-only 模块（含 node:* 静态导入，
// 仅测试/CI 引入，不进入浏览器构建图）。
import { loadContent, checkContentInvariants } from '@content/loader';
import { validateAllSchemas } from '@content/validateContent';
import { StoryRunner } from '@core/storyRunner';
import { deriveState } from '@core/state';
import type { ChapterContent } from '@core/types';

const { chapters, rules } = loadContent();

function findByChapter(n: number): ChapterContent {
  const ch = chapters.find((c) => c.chapter === n);
  if (!ch) throw new Error(`第${n}章未加载`);
  return ch;
}

describe('S3.2 第3章接入', () => {
  it('chapter3.json 正确加载，含 6 个选择点（v3.2）', () => {
    const ch3 = findByChapter(3);
    expect(ch3.chapter).toBe(3);
    expect(ch3.choicePoints).toHaveLength(6);
    expect(ch3.choicePoints.map((c) => c.id)).toEqual(['CP3-1', 'CP3-2', 'CP3-3', 'CP3-3B', 'CP3-4', 'CP3-5']);
  });

  it('chapter3 通过 Schema 校验（validateAllSchemas 含 chapter3.json 且 ok）', () => {
    const results = validateAllSchemas();
    const ch3Result = results.find((r: { file: string }) => r.file.endsWith('chapter3.json'));
    expect(ch3Result).toBeDefined();
    expect(ch3Result!.ok).toBe(true);
  });

  it('chapter3 通过不变量校验（全章 0 违规）', () => {
    const violations = checkContentInvariants(chapters, rules);
    expect(violations).toHaveLength(0);
  });

  it('全链路：CP3-3 选 B/C → qianfangTriggered===true → CP5-4（presentIf）出现', () => {
    // 前3章其余 A，CP3-3 = B（钱芳线触发）
    const ch1_3: Record<string, string> = {};
    for (const ch of chapters) {
      if (ch.chapter > 3) break;
      for (const cp of ch.choicePoints) ch1_3[cp.id] = cp.id === 'CP3-3' ? 'B' : 'A';
    }
    const base = deriveState(ch1_3, chapters);
    expect(base.qianfangTriggered).toBe(true);

    // StoryRunner 推进，应能遇到 CP5-4
    const runner = new StoryRunner(chapters, base);
    let guard = 0;
    const seen: string[] = [];
    while (!runner.isFinished() && guard < 100) {
      const v = runner.render();
      if (!v) break;
      seen.push(v.cp.id);
      const avail = v.options.filter((o) => o.available);
      runner.choose((avail.find((o) => o.option.id === 'A') ?? avail[0]).option.id);
      guard++;
    }
    expect(seen).toContain('CP5-4');
  });

  it('对照：CP3-3 选 A → qianfangTriggered===false → CP5-4 不出现', () => {
    const ch1_3: Record<string, string> = {};
    for (const ch of chapters) {
      if (ch.chapter > 3) break;
      for (const cp of ch.choicePoints) ch1_3[cp.id] = 'A';
    }
    const base = deriveState(ch1_3, chapters);
    expect(base.qianfangTriggered).toBe(false);
    const runner = new StoryRunner(chapters, base);
    let guard = 0;
    const seen: string[] = [];
    while (!runner.isFinished() && guard < 100) {
      const v = runner.render();
      if (!v) break;
      seen.push(v.cp.id);
      const avail = v.options.filter((o) => o.available);
      runner.choose((avail.find((o) => o.option.id === 'A') ?? avail[0]).option.id);
      guard++;
    }
    expect(seen).not.toContain('CP5-4');
  });
});

describe('S3.3 第5章接入', () => {
  it('chapter5.json 正确加载，含 8 个选择点（v3.2）', () => {
    const ch5 = findByChapter(5);
    expect(ch5.chapter).toBe(5);
    expect(ch5.choicePoints).toHaveLength(8);
    expect(ch5.choicePoints.map((c) => c.id)).toEqual([
      'CP5-1', 'CP5-2', 'CP5-2B', 'CP5-3', 'CP5-4', 'CP5-4B', 'CP5-5', 'CP5-6',
    ]);
  });

  it('chapter5 通过 Schema 校验', () => {
    const results = validateAllSchemas();
    const ch5Result = results.find((r: { file: string }) => r.file.endsWith('chapter5.json'));
    expect(ch5Result).toBeDefined();
    expect(ch5Result!.ok).toBe(true);
  });

  it('三类新机制标记齐全：CP5-1.branch / CP5-2.skipIf / CP5-4.presentIf', () => {
    const ch5 = findByChapter(5);
    const cp51 = ch5.choicePoints.find((c) => c.id === 'CP5-1')!;
    const cp52 = ch5.choicePoints.find((c) => c.id === 'CP5-2')!;
    const cp54 = ch5.choicePoints.find((c) => c.id === 'CP5-4')!;

    expect(cp51.branch).toEqual({ when: 'integrityGe50AndNoFlags', use: 'pathA', else: 'pathB' });
    expect(cp51.variants?.pathA).toBeDefined();
    expect(cp51.variants?.pathB).toBeDefined();

    expect(cp52.skipIf).toBe('receivedCountIsZero');
    expect(cp54.presentIf).toBe('qianfangTriggered');
  });

  it('branch 两路径选项集不同（pathA 与 pathB 文本不同）', () => {
    const ch5 = findByChapter(5);
    const cp51 = ch5.choicePoints.find((c) => c.id === 'CP5-1')!;
    const pathA = cp51.variants!.pathA.options;
    const pathB = cp51.variants!.pathB.options;
    expect(pathA.map((o) => o.text)).not.toEqual(pathB.map((o) => o.text));
    expect(pathA).toHaveLength(3);
    expect(pathB).toHaveLength(3);
  });
});
