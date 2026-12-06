/**
 * chapterTransition.test.ts —— P4 章节转场状态化 + 收网铺垫（单元测试）
 *
 * 覆盖：
 *   1. selectIntegrityTier 三档选档（与内容层 stageMonologue 同一阈值口径：
 *      clean≥50 / flawed 30~49 / risk<30，含边界）+ 关键标志降级
 *      （与 CP5-1 分流谓词 integrityGe50AndNoFlags 同口径：有标志不进 clean）。
 *   2. ChapterTransition 组件：传入 integrity 时按档渲染过渡叙事句；
 *      第五章 flawed/risk 档须含「组织已关注」暗示（目光/风声/名单意象）；
 *      timeAnchor prop 显式传入生效；缺席 integrity 时不渲染叙事句（向后兼容）。
 *   3. STAGE_SUMMARY_TIER_COPY 三档齐全，供 ResultPage 章间小结卡复用选档。
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ChapterTransition,
  STAGE_SUMMARY_TIER_COPY,
  getChapterTimeAnchor,
  selectIntegrityTier,
} from '@presentation/components/ChapterTransition';

describe('P4 selectIntegrityTier 选档（含边界廉洁值）', () => {
  it('clean 档覆盖 [50, 100]（含边界 50）', () => {
    expect(selectIntegrityTier(100)).toBe('clean');
    expect(selectIntegrityTier(50)).toBe('clean');
  });

  it('flawed 档覆盖 [30, 49]（含边界 30 与 49）', () => {
    expect(selectIntegrityTier(49)).toBe('flawed');
    expect(selectIntegrityTier(30)).toBe('flawed');
  });

  it('risk 档兜底 <30（含 0 与异常负值）', () => {
    expect(selectIntegrityTier(29)).toBe('risk');
    expect(selectIntegrityTier(0)).toBe('risk');
    expect(selectIntegrityTier(-10)).toBe('risk');
  });

  it('关键标志已置位时不进 clean 档（CP5-1 分流同口径），flawed/risk 不受影响', () => {
    expect(selectIntegrityTier(80, true)).toBe('flawed');
    expect(selectIntegrityTier(50, true)).toBe('flawed');
    expect(selectIntegrityTier(40, true)).toBe('flawed');
    expect(selectIntegrityTier(20, true)).toBe('risk');
  });
});

describe('P4 ChapterTransition 组件（三档叙事句）', () => {
  const base = { chapter: 5, title: '节后·代价与终局', autoComplete: false };

  it('clean 档（≥50 且无关键标志）：渲染「组织关心/信任」框架文案', () => {
    const html = renderToStaticMarkup(
      React.createElement(ChapterTransition, { ...base, integrity: 60 }),
    );
    expect(html).toContain('chapter-transition__narrative');
    expect(html).toContain('data-tier="clean"');
    expect(html).toContain('廉洁提醒');
    expect(html).toContain('信任');
  });

  it('flawed 档：埋「组织已关注」暗示（目光/风声意象，不点破）', () => {
    const html = renderToStaticMarkup(
      React.createElement(ChapterTransition, { ...base, integrity: 40 }),
    );
    expect(html).toContain('data-tier="flawed"');
    expect(html).toContain('目光');
    expect(html).toContain('风声');
  });

  it('risk 档：埋「组织已关注」暗示（名单意象，不点破）', () => {
    const html = renderToStaticMarkup(
      React.createElement(ChapterTransition, { ...base, integrity: 20 }),
    );
    expect(html).toContain('data-tier="risk"');
    expect(html).toContain('纪检组');
    expect(html).toContain('名单');
  });

  it('≥50 但关键标志已置位 → 降级 flawed（与 CP5-1 pathB 约谈自洽）', () => {
    const html = renderToStaticMarkup(
      React.createElement(ChapterTransition, { ...base, integrity: 60, hasKeyFlags: true }),
    );
    expect(html).toContain('data-tier="flawed"');
    expect(html).not.toContain('廉洁提醒');
  });

  it('每章三档文案齐备（1-5 章 × clean/flawed/risk 均有非空文本）', () => {
    for (const chapter of [1, 2, 3, 4, 5]) {
      for (const [integrity, tier] of [
        [60, 'clean'],
        [40, 'flawed'],
        [10, 'risk'],
      ] as const) {
        const html = renderToStaticMarkup(
          React.createElement(ChapterTransition, {
            chapter,
            title: '',
            integrity,
            autoComplete: false,
          }),
        );
        expect(html).toContain(`data-tier="${tier}"`);
        expect(html).toContain('chapter-transition__narrative');
      }
    }
  });

  it('timeAnchor prop 显式传入时覆盖默认日期字幕', () => {
    const html = renderToStaticMarkup(
      React.createElement(ChapterTransition, {
        ...base,
        integrity: 60,
        timeAnchor: '9月25日 中秋夜',
      }),
    );
    expect(html).toContain('9月25日 中秋夜');
  });

  it('未传 integrity 时不渲染叙事句（向后兼容旧调用）', () => {
    const html = renderToStaticMarkup(React.createElement(ChapterTransition, base));
    expect(html).not.toContain('chapter-transition__narrative');
    // 默认日期字幕仍兜底
    expect(html).toContain('10月8日起');
  });
});

describe('P4 章间小结卡文案（STAGE_SUMMARY_TIER_COPY）', () => {
  it('三档齐全且非空', () => {
    expect(STAGE_SUMMARY_TIER_COPY.clean.length).toBeGreaterThan(0);
    expect(STAGE_SUMMARY_TIER_COPY.flawed.length).toBeGreaterThan(0);
    expect(STAGE_SUMMARY_TIER_COPY.risk.length).toBeGreaterThan(0);
  });

  it('按 selectIntegrityTier 边界选档取文案（50/30 边界）', () => {
    expect(STAGE_SUMMARY_TIER_COPY[selectIntegrityTier(50)]).toContain('守住了底线');
    expect(STAGE_SUMMARY_TIER_COPY[selectIntegrityTier(49)]).toContain('痕迹');
    expect(STAGE_SUMMARY_TIER_COPY[selectIntegrityTier(29)]).toContain('底线退得有些远');
  });

  it('getChapterTimeAnchor 返回各章日期字幕（越界回退第一章）', () => {
    expect(getChapterTimeAnchor(5)).toBe('10月8日起');
    expect(getChapterTimeAnchor(1)).toBe('9月中下旬');
    expect(getChapterTimeAnchor(99)).toBe('9月中下旬');
  });
});
