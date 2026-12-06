/**
 * sampleStates.ts —— 测试状态向量样本（fixtures）
 *
 * 设计组给定场景 + 状态向量的固化数据，用于回归测试。
 * 参照 MVP 技术方案 §5.2 "设计组场景"和附录A P1-P9 路径。
 *
 * 使用方式：
 *   import { cleanLineState, deepFallState, drunkDrivingState } from '../fixtures/sampleStates';
 *   const s = cleanLineState();
 *   expect(ruleDActive(s)).toBe(true);
 *
 * ⚠️ S1.2 完成后，GameState 类型从 @core/types 导入。
 *    此处先用内联类型，S1.2 后切换 import。
 */

// 临时类型定义（S1.2 完成后替换为 import { GameState } from '@core/types'）
export interface SampleGameState {
  integrity: number;
  flags: {
    drunkDriving: boolean;
    gambling: boolean;
    collusion: boolean;
    leak: boolean;
    lifeStyle: boolean;
    defyInspect: boolean;
    receivedSevere: boolean;
  };
  humanDebt: boolean;
  qianfangTriggered: boolean;
  deepFallCount: number;
  receivedCount: number;
  cleanLine: boolean;
  choices: Record<string, string>;
}

/** 基础状态（初始廉洁值 60，全 false） */
export function baseState(): SampleGameState {
  return {
    integrity: 60,
    flags: {
      drunkDriving: false,
      gambling: false,
      collusion: false,
      leak: false,
      lifeStyle: false,
      defyInspect: false,
      receivedSevere: false,
    },
    humanDebt: false,
    qianfangTriggered: false,
    deepFallCount: 0,
    receivedCount: 0,
    cleanLine: false,
    choices: {},
  };
}

/** 清廉线状态（规则 d 激活：无标志 + 廉洁值≥80 + !humanDebt） */
export function cleanLineState(): SampleGameState {
  return {
    ...baseState(),
    integrity: 85,
    cleanLine: true,
  };
}

/** 人情债务状态（规则 a 激活） */
export function humanDebtState(): SampleGameState {
  return {
    ...baseState(),
    integrity: 50,
    humanDebt: true,
  };
}

/** 钱芳线触发状态（规则 b 激活） */
export function qianfangTriggeredState(): SampleGameState {
  return {
    ...baseState(),
    qianfangTriggered: true,
  };
}

/** 退路焊死状态（规则 c 激活：deepFallCount≥4） */
export function deepFallState(): SampleGameState {
  return {
    ...baseState(),
    deepFallCount: 5,
  };
}

/** 收受严重状态（规则 c 激活：receivedSevere=true） */
export function receivedSevereState(): SampleGameState {
  return {
    ...baseState(),
    receivedCount: 5,
    flags: { ...baseState().flags, receivedSevere: true },
  };
}

/** 酒驾状态（一票否决 → 强制 E6） */
export function drunkDrivingState(): SampleGameState {
  return {
    ...baseState(),
    flags: { ...baseState().flags, drunkDriving: true },
  };
}

/** 规则 a + c 同时激活（债务成立 + 退路焊死） */
export function debtAndDeepFallState(): SampleGameState {
  return {
    ...baseState(),
    humanDebt: true,
    deepFallCount: 5,
  };
}

/**
 * P1-P9 路径选择序列（设计附录A）
 * 每个 P 对应一条从头到尾的完整选择路径，用于结局判定集成测试。
 *
 * 格式：{ [cpId]: optionId }
 * S3.5（结局定义）完成后，这些路径的期望结局 ID 填入 expectedEnding 字段。
 */
export const P_PATHS: Array<{
  id: string;
  description: string;
  choices: Record<string, string>;
  expectedEnding?: string; // S3.5 后填充
}> = [
  {
    id: 'P1',
    description: '全程清廉（所有 CP 选 A）',
    choices: {
      'CP1-1': 'A', 'CP1-2': 'A', 'CP1-3': 'A', 'CP1-4': 'A',
      'CP2-1': 'A', 'CP2-2': 'A', 'CP2-3': 'A', 'CP2-4': 'A', 'CP2-5': 'A', 'CP2-6': 'A',
      // 第3/4/5章待 S3.2/S3.3 补建后填充
    },
    // expectedEnding: 'E1',  // 平安无事
  },
  {
    id: 'P6',
    description: '酒驾一票否决（CP4-4 选 B 酒驾）',
    choices: {
      // 前三章任意，关键在 CP4-4 选 B
      'CP4-4': 'B',
    },
    // expectedEnding: 'E6',  // 留置逮捕
  },
  // P2-P5, P7-P9 待设计组确认后补全
];
