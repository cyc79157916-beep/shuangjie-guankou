// src/presentation/types.ts
// 渲染层 View Model 类型（S3.2 §2）。纯 UI 投影，不依赖引擎内部类型。
import type { FlagKey, StageMonologueTier, EndingId } from '../core/types';
import type { EndingAdjustment } from '../core/endingJudge';

export type OptionTier = 'green' | 'yellow' | 'orange';

/**
 * NPC 内心戏投影（模块6，三周目解锁）。
 * 由 renderAdapter 经 getInnerVoicesForCP 从内容层投影，纯展示，不含解锁元数据。
 */
export interface InnerVoiceData {
  npc: string;
  sceneTitle: string;
  surfaceBehavior: string;
  content: string;
}

/** OptionCard 静态数据（来自引擎投影，见 renderAdapter.ts） */
export interface OptionCardData {
  id: string;
  type: OptionTier;
  text: string;
  locked: boolean;
  lockedReason?: string;
  alwaysAvailable: boolean;
  regulationRefs?: string[];
  /**
   * 辅助模式风险标注开关（模块6）：玩家在首页开启辅助模式后置真，
   * OptionCard 渲染风险档文字徽章（稳妥/斟酌/高危）。默认缺席 = 不标注，
   * 与美术 §1.4 默认不染色红线一致（仅文字徽章，不着色）。
   */
  showTier?: boolean;
  /** 选项内心独白（2026-09-14 后果时刻：选中后作为收拍文案展示；内容层 Option.innerThought 投影） */
  innerThought?: string;
}

/** 当前选择点视图（currentCP 投影） */
export interface CurrentCP {
  id: string;
  chapter: number;
  title: string;
  narration: string;
  /** 叙事补充段落（内容层 detail 字段）：多拍叙事的末拍文本，2026-09-14 接线 */
  detail?: string;
  isNestedStep: boolean;
  options: OptionCardData[];
  /**
   * 阶段内心独白（P1-3，设计 §5.2）。
   * 由 renderAdapter 按「当前廉洁值」从 CP.stageMonologue 投影出对应档位文本；
   * 不存在（CP 无 stageMonologue）时为 undefined。纯展示，不携带数值/标志。
   */
  stageMonologue?: { tier: StageMonologueTier; text: string };
  /**
   * NPC 内心戏（模块6，三周目解锁）。
   * 当前 CP 命中 innerVoice.json 且周目达解锁门槛时投影；同一 CP 可挂多条
   * （如 CP5-5 同时挂张伟/刘总），全部展示；未命中为 undefined。
   */
  innerVoices?: InnerVoiceData[];
  /**
   * 暗线提示角标（模块6 轻量方案，二周目解锁，设计《周目系统与成就系统》§1.2
   * 「关键选择时显示暗线提示」）。规则：当前章暗线中触发条件已成立、
   * unlockPlaythrough>=2 且条件非 always（排除 D6 当场条与 D8 判定前条）者，
   * 以中性角标透出「暗线 · 标题」（标题为已审定内容字段，零新增文案）。
   */
  darklineHints?: Array<{ id: string; title: string }>;
}

/**
 * 党纪法规条目（来自 content/v1.2/regulations.json，仅读取展示，不解析含义）。
 * 引擎在结局「法规对照」板块原样展示字段（设计 §5.3 + 美术 §4.4）。
 */
export interface RegulationEntry {
  id: string;
  name: string;
  article: string;
  clauseTitle: string;
  /** 适用结局/说明（如「E6 依据之一」），可选 */
  applicableOutcome?: string;
  verifyStatus?: string;
  sourceUrl?: string;
}

/**
 * 廉洁值轨迹单点（风险曲线，设计 §5.3 + 美术 §4.4「风险累积分析」）。
 * 由 buildEndingSummary 通过 deriveState 回放选择序列得到，纯展示用。
 */
export interface IntegrityPoint {
  /** 步序（0=起点） */
  step: number;
  /** 该步对应的选择点 id（起点为 'initial'，嵌套步为 'CPx#nested'） */
  cpId: string;
  /** 该步之后的廉洁值（0-100） */
  integrity: number;
  /** 该步选择是否触发了关键违纪标志（用于在曲线上标红点） */
  flagged: boolean;
}

/**
 * 结局判定理由（结构化投影，源自 judgeEnding 的 JudgeResult，不再丢弃）。
 * 供结果页「判定理由 / 因果链回溯」板块直接渲染，避免解析 reason 文本。
 */
export interface EndingJudgement {
  /** 完整判定理由文本（含 E6 酒驾一票否决专属理由） */
  reason: string;
  /** 廉洁值分段基础档（E6 酒驾一票否决路径为 null——不经由分段产生） */
  baseTier: EndingId | null;
  /** 命中的标志规则调整（封顶/加重/组合直判，结构化） */
  adjustments: EndingAdjustment[];
  /** 终局悔悟是否生效 */
  repented: boolean;
  /** 累计收受次数（供派生 flag receivedSevere 的因果链展示：receivedCount>=4 置位） */
  receivedCount: number;
}

/** 终局视图（S4 EndingJudge 接入后产出，见 S3.2 §6） */
export interface EndingSummary {
  id: string;
  title: string;
  body: string;
  /**
   * 结局判定理由（结构化）。可选以兼容旧持久化存档（FinalResult 反序列化产物）。
   */
  judgement?: EndingJudgement;
  /**
   * 廉洁值轨迹（风险曲线数据源）。
   * 起点为 60，逐选择点回放得到；长度 = 选择步数 + 1。
   */
  integrityTrack?: IntegrityPoint[];
  branchReview?: BranchReview;
  /**
   * 反思/结语文案（设计 §5.3「反思与重来」）。
   * 由表现层依据「第一次失守」点数据驱动生成，不进入 content/*.json。
   */
  reflection?: string;
  /**
   * 结局内心戏（模块6，三周目解锁，innerVoice.json 中 choicePoint='ENDING' 的条目）。
   * ⚠️ 须在终局结算时刻用「本局 playthrough」投影并持久化——结果页读取时
   * 周目已推进（completeCurrentPlaythrough），现算会错用下一周目。
   */
  endingInnerVoice?: InnerVoiceData;
  /**
   * 本局第 5 章触发的暗线 id 列表（模块6，二周目解锁；unlockPlaythrough>=2 的条目）。
   * 持久化 id 而非全文，结果页经 loadContent().darklines 解析渲染。
   */
  darklineIds?: string[];
}

export interface BranchReview {
  /**
   * 关键选择回顾。type 携带选项三档（green/yellow/orange），
   * 供 EndingView 在 .reveal-type 开启时按 data-type 区分着色（默认不携带/不染色）。
   * flags 携带该选择触发的违纪标志（供「因果链回溯」渲染：关键选择→触发标志→结局）。
   */
  keyChoices: Array<{
    cpId: string;
    optionId: string;
    label: string;
    type?: OptionTier;
    flags?: FlagKey[];
  }>;
  sideLines: Array<{ name: string; status: '未触发' | '苗头' | '深陷' }>;
  /** 触发的法规 id（指向 regulations.json，去重排序） */
  regulationRefs: string[];
  /** 法规条目明细（由 regulationRefs 解析得到，供「党纪法规对照」渲染） */
  regulationEntries?: RegulationEntry[];
}

/** 每帧顶层数据视图 */
export interface FrameViewModel {
  currentCP: CurrentCP;
  endingSummary?: EndingSummary;
}
