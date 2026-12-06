/**
 * drunkDrivingTransition.test.ts —— P1-1 酒驾即时反馈转场（单元测试）
 *
 * 覆盖：
 *   1. isDrunkDrivingTriggered 纯判定（false→true 仅一次触发；其余不变）
 *   2. DrunkDrivingTransition 组件：激活时渲染「醉驾报告/调查通知」卡片 +
 *      aria-live / alertdialog 可访问性结构；未激活时不渲染（返回 null）。
 *
 * 不修改 src/core/*，不读 content/*.json。
 */
import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DrunkDrivingTransition, isDrunkDrivingTriggered } from '@presentation/DrunkDrivingTransition';

describe('P1-1 isDrunkDrivingTriggered 判定', () => {
  it('酒驾标志由 false→true 时返回 true（转场触发一次）', () => {
    expect(isDrunkDrivingTriggered(false, true)).toBe(true);
  });

  it('已为 true 后再次 true 不重复触发', () => {
    expect(isDrunkDrivingTriggered(true, true)).toBe(false);
  });

  it('true→false / false→false 均不触发', () => {
    expect(isDrunkDrivingTriggered(true, false)).toBe(false);
    expect(isDrunkDrivingTriggered(false, false)).toBe(false);
  });
});

describe('P1-1 DrunkDrivingTransition 组件', () => {
  it('激活时渲染醉驾报告卡片与可访问性结构', () => {
    const html = renderToStaticMarkup(
      React.createElement(DrunkDrivingTransition, { active: true, onDismiss: () => {} }),
    );

    // 黑屏转场容器
    expect(html).toContain('drunk-driving-overlay');
    // 可访问性：alertdialog + aria-live 播报
    expect(html).toContain('role="alertdialog"');
    expect(html).toContain('aria-live="assertive"');
    expect(html).toContain('aria-modal="true"');
    // 设计 §5.1 指定脚本：调查通知 / 时间 / 血液酒精 128mg/100ml / 危险驾驶罪
    expect(html).toContain('调查通知');
    expect(html).toContain('10月3日 01:12');
    expect(html).toContain('128 mg/100ml');
    expect(html).toContain('达到醉酒驾驶标准');
    expect(html).toContain('不能仅凭128毫克');
    // 可关闭（键盘可达按钮）
    expect(html).toContain('继续');
  });

  it('未激活时不渲染（返回 null）', () => {
    const html = renderToStaticMarkup(
      React.createElement(DrunkDrivingTransition, { active: false, onDismiss: () => {} }),
    );
    expect(html).not.toContain('drunk-driving-overlay');
    expect(html).not.toContain('128 mg/100ml');
  });
});
