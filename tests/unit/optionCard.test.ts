/**
 * optionCard.test.ts —— P1 选项剧透元素清理（单元测试）
 *
 * 背景（2026-09-13 试玩反馈拍板）：CP4-4 的「✓ 合规项」角标（alwaysAvailable 驱动）
 * 直接暴露安全答案，削弱抉择张力；风险档徽章（稳妥/斟酌/高危）同理。
 * 裁定：两类提示性元素统一收敛到辅助模式开关（showTier = playthrough.assistMode），
 * 一周目零提示。
 *
 * 覆盖：
 *   1. 一周目（showTier 缺席）：alwaysAvailable 选项不渲染「合规项」角标，
 *      不渲染风险档徽章；卡片无 reveal-type 着色类。
 *   2. 辅助模式（showTier=true）：「合规项」角标与风险档徽章均渲染，
 *      三档文字（稳妥/斟酌/高危）与 type 一一对应。
 *   3. 锁定选项：锁卡微文案恒定渲染（非剧透），一周目仍无任何提示性角标。
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { OptionCard } from '@presentation/OptionCard';
import type { OptionCardData } from '@presentation/types';

function card(overrides: Partial<OptionCardData> = {}) {
  const props: OptionCardData = {
    id: 'CP4-4.A',
    type: 'green',
    text: '测试选项',
    locked: false,
    alwaysAvailable: false,
    ...overrides,
  };
  return renderToStaticMarkup(
    React.createElement(OptionCard, { ...props, onSelect: () => {} }),
  );
}

describe('P1 一周目（showTier 缺席）零提示性角标', () => {
  it('alwaysAvailable 选项不渲染「✓ 合规项」角标', () => {
    const html = card({ alwaysAvailable: true });
    expect(html).not.toContain('option-card__safe');
    expect(html).not.toContain('合规项');
  });

  it('不渲染风险档徽章（稳妥/斟酌/高危均不出现）', () => {
    for (const type of ['green', 'yellow', 'orange'] as const) {
      const html = card({ type });
      expect(html).not.toContain('option-card__tier-badge');
      expect(html).not.toContain('稳妥');
      expect(html).not.toContain('斟酌');
      expect(html).not.toContain('高危');
    }
  });

  it('不挂 reveal-type 着色开关（运行时中性，守美术 §1.4 default=OFF）', () => {
    const html = card({ type: 'green', alwaysAvailable: true });
    expect(html).not.toContain('reveal-type');
  });
});

describe('P1 辅助模式（showTier=true）渲染提示性角标', () => {
  it('alwaysAvailable 选项渲染「✓ 合规项」角标', () => {
    const html = card({ alwaysAvailable: true, showTier: true });
    expect(html).toContain('option-card__safe');
    expect(html).toContain('合规项');
  });

  it('非 alwaysAvailable 选项不渲染「合规项」（角标语义不错位）', () => {
    const html = card({ alwaysAvailable: false, showTier: true });
    expect(html).not.toContain('合规项');
  });

  it('风险档徽章按 type 渲染对应文字（green→稳妥 / yellow→斟酌 / orange→高危）', () => {
    expect(card({ type: 'green', showTier: true })).toContain('风险：稳妥');
    expect(card({ type: 'yellow', showTier: true })).toContain('风险：斟酌');
    expect(card({ type: 'orange', showTier: true })).toContain('风险：高危');
  });
});

describe('P1 锁定选项', () => {
  it('锁卡微文案恒定渲染（叙事性文案，非答案提示）', () => {
    const html = card({ locked: true, lockedReason: '退路已焊死，抽身之路关闭' });
    expect(html).toContain('此刻已无法回头');
  });

  it('一周目锁定选项同样无任何提示性角标', () => {
    const html = card({ locked: true, alwaysAvailable: true });
    expect(html).not.toContain('合规项');
    expect(html).not.toContain('option-card__tier-badge');
  });
});
