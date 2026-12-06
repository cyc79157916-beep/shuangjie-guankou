/**
 * playthrough.test.ts —— 周目系统单元测试（模块4 覆盖率补齐）
 *
 * 覆盖：createInitialPlaythrough / advancePlaythrough（推进与三周目封顶）/
 * isDarkLinesUnlocked / isInnerVoiceUnlocked / canEnableAssistMode（失败阈值）/
 * enableAssistMode / getPlaythroughDescription / getPlaythroughUnlocks。
 */
import { describe, it, expect } from 'vitest';
import {
  createInitialPlaythrough,
  advancePlaythrough,
  isDarkLinesUnlocked,
  isInnerVoiceUnlocked,
  canEnableAssistMode,
  enableAssistMode,
  getPlaythroughDescription,
  getPlaythroughUnlocks,
} from '@core/playthrough';

describe('createInitialPlaythrough', () => {
  it('初始为一周目，无解锁', () => {
    expect(createInitialPlaythrough()).toEqual({
      current: 1,
      completed: [],
      darkLinesUnlocked: false,
      innerVoiceUnlocked: false,
      assistMode: false,
      assistModeUsed: false,
    });
  });
});

describe('advancePlaythrough', () => {
  it('一周目 → 二周目：记录完成、解锁暗线', () => {
    const s2 = advancePlaythrough(createInitialPlaythrough());
    expect(s2.current).toBe(2);
    expect(s2.completed).toEqual([1]);
    expect(s2.darkLinesUnlocked).toBe(true);
    expect(s2.innerVoiceUnlocked).toBe(false);
  });

  it('二周目 → 三周目：解锁内心戏', () => {
    const s2 = advancePlaythrough(createInitialPlaythrough());
    const s3 = advancePlaythrough(s2);
    expect(s3.current).toBe(3);
    expect(s3.completed).toEqual([1, 2]);
    expect(s3.darkLinesUnlocked).toBe(true);
    expect(s3.innerVoiceUnlocked).toBe(true);
  });

  it('三周目封顶：继续推进返回原状态', () => {
    const s3 = advancePlaythrough(advancePlaythrough(createInitialPlaythrough()));
    expect(advancePlaythrough(s3)).toBe(s3);
  });
});

describe('解锁检查', () => {
  it('isDarkLinesUnlocked：二周目或标志位解锁', () => {
    expect(isDarkLinesUnlocked(createInitialPlaythrough())).toBe(false);
    expect(isDarkLinesUnlocked({ ...createInitialPlaythrough(), current: 2 as const })).toBe(true);
    expect(isDarkLinesUnlocked({ ...createInitialPlaythrough(), darkLinesUnlocked: true })).toBe(true);
  });

  it('isInnerVoiceUnlocked：三周目或标志位解锁', () => {
    expect(isInnerVoiceUnlocked(createInitialPlaythrough())).toBe(false);
    expect(isInnerVoiceUnlocked({ ...createInitialPlaythrough(), current: 3 as const })).toBe(true);
    expect(isInnerVoiceUnlocked({ ...createInitialPlaythrough(), innerVoiceUnlocked: true })).toBe(true);
  });

  it('canEnableAssistMode：坏结局（E4/E5/E6）≥2 次才解锁', () => {
    expect(canEnableAssistMode([])).toBe(false);
    expect(canEnableAssistMode(['E4'])).toBe(false);
    expect(canEnableAssistMode(['E1', 'E2'])).toBe(false); // 好结局不计入
    expect(canEnableAssistMode(['E4', 'E5'])).toBe(true);
    expect(canEnableAssistMode(['E4', 'E6', 'E1'])).toBe(true);
  });

  it('enableAssistMode：置位 assistMode 与 assistModeUsed', () => {
    const s = enableAssistMode(createInitialPlaythrough());
    expect(s.assistMode).toBe(true);
    expect(s.assistModeUsed).toBe(true);
  });
});

describe('周目展示辅助（模块6 周目 UI 预埋）', () => {
  it('getPlaythroughDescription：三个周目各有描述', () => {
    expect(getPlaythroughDescription(createInitialPlaythrough())).toContain('一周目');
    expect(getPlaythroughDescription({ ...createInitialPlaythrough(), current: 2 as const })).toContain('二周目');
    expect(getPlaythroughDescription({ ...createInitialPlaythrough(), current: 3 as const })).toContain('三周目');
  });

  it('getPlaythroughUnlocks：按解锁状态列出内容', () => {
    expect(getPlaythroughUnlocks(createInitialPlaythrough())).toEqual([]);
    expect(
      getPlaythroughUnlocks({ ...createInitialPlaythrough(), darkLinesUnlocked: true }),
    ).toEqual(['暗线片段']);
    expect(
      getPlaythroughUnlocks({
        ...createInitialPlaythrough(),
        darkLinesUnlocked: true,
        innerVoiceUnlocked: true,
        assistMode: true,
      }),
    ).toEqual(['暗线片段', 'NPC内心戏', '辅助模式']);
  });
});
