/**
 * types.ts —— 《双节·关口》生产级引擎类型定义
 *
 * 纯数据 + 纯函数。内容与状态机完全解耦（设计 §6.1 AI 使用边界）。
 * 所有类型均含 JSDoc，供 IDE 悬浮提示与内容编辑者参考。
 *
 * 迁移来源：src/spike/types.ts（S1.2）
 * 新增类型：EndingDef / SummaryData / SaveState
 */

// ============================================================================
// 关系值系统（v2.0新增）
// ============================================================================

/** 关系值键名 */
export type RelationKey =
  | 'zhangweiTrust'      // 张伟信任值 0-10
  | 'wifeSuspicion'      // 妻子怀疑度 0-10
  | 'wifeExpectation'    // 妻子期待度 0-10（v3.2新增：前两次态度记期待而非怀疑）
  | 'qianfangEntangle'   // 钱芳纠缠度 0-10
  | 'orgAttention';      // 组织关注度 0-10（暗线，玩家不可见）

/** 关系值集合 */
export type Relations = Record<RelationKey, number>;

// ============================================================================
// 周目系统（v2.0新增）
// ============================================================================

/** 周目数 */
export type Playthrough = 1 | 2 | 3;

/** 周目状态 */
export interface PlaythroughState {
  /** 当前周目 */
  current: Playthrough;
  /** 已完成的周目 */
  completed: Playthrough[];
  /** 二周目：暗线解锁 */
  darkLinesUnlocked: boolean;
  /** 三周目：NPC内心戏解锁 */
  innerVoiceUnlocked: boolean;
  /** 辅助模式（多次失败后可选开启） */
  assistMode: boolean;
  /** 是否使用过辅助模式 */
  assistModeUsed: boolean;
}

// ============================================================================
// 暗线系统（v2.0新增）
// ============================================================================

/** 暗线触发条件 */
export interface DarkLineCondition {
  key: string;
  op: '>=' | '<=' | '==' | '>' | '<';
  value: number | boolean | string;
}

/** 暗线片段 */
export interface DarkLine {
  /** 暗线ID */
  id: string;
  /** 标题 */
  title: string;
  /** 视角（组织/妻子/钱芳/张伟） */
  perspective: 'organization' | 'wife' | 'qianfang' | 'zhangwei';
  /** 场景 */
  scene: string;
  /** 所属章节 */
  chapter: number;
  /** 展示时机 */
  displayTiming: string;
  /** 解锁周目（默认2=二周目） */
  unlockPlaythrough: number;
  /** 触发条件 */
  condition: DarkLineCondition;
  /** 条件文本（审核用） */
  conditionText: string;
  /** 内容 */
  content: string;
  /** 效果 */
  effect?: {
    relationKey: RelationKey;
    delta: number;
  };
}

// ============================================================================
// NPC内心戏（v2.0新增）
// ============================================================================

/** NPC内心戏 */
export interface InnerVoice {
  /** 内心戏ID */
  id: string;
  /** NPC名称 */
  npc: '张伟' | '王雅芝' | '钱芳' | '刘总' | '陈组长';
  /** 关联的选择点ID */
  choicePoint: string;
  /** 场景标题 */
  sceneTitle: string;
  /** 解锁周目（默认3=三周目） */
  unlockPlaythrough: number;
  /** 表面行为 */
  surfaceBehavior: string;
  /** 内心戏内容 */
  content: string;
}

// ============================================================================
// 选项与选择点
// ============================================================================

/** 选项三档（对应设计 🟢🟡🟠） */
export type OptionType = 'green' | 'yellow' | 'orange';

/**
 * 7 个关键标志位（receivedSevere 由 receivedCount>=4 派生，不在此枚举）。
 * 任一标志被置位都会影响结局判定与清廉线判定。
 */
export type FlagKey =
  | 'drunkDriving'   // 酒驾一票否决 → 强制 E6
  | 'gambling'       // 赌博 → 封顶 E4（v3.1 结局矩阵）
  | 'collusion'      // 串供 → 加重一档，不享受终局悔悟从轻
  | 'leak'           // 泄密 → 封顶 E4（v3.1 结局矩阵）
  | 'lifeStyle'      // 生活作风 → 降一档（仅 CP4-5 单独赴约置位）
  | 'defyInspect';   // 对抗审查 → 加重一档，不享受终局悔悟从轻

/** 锁定规则 id：a-d 为 v1.2 规则（c 实际置灰）；e-h 为 v3.2『承诺升级』锁定（不置灰，改写为『说不出口』） */
export type LockRuleId = 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h';

/** 选项效果：对状态向量的增量修改 */
export interface OptionEffect {
  /** 廉洁值增量（正=克制，负=妥协/深陷），初始 50（v3.1 口径），0~100 截断 */
  integrity?: number;
  /** 置位的 7 位关键标志 */
  setFlags?: FlagKey[];
  /**
   * 是否计入『收受礼品/礼金次数』。
   * 累计 >= 4 派生 receivedSevere，触发规则 c（退路焊死）。
   */
  received?: boolean;
  /**
   * 关系值变化（v2.0新增）。
   * 影响NPC行为与暗线触发。
   */
  relations?: Partial<Record<RelationKey, number>>;
}

/** 单个选项 */
export interface Option {
  /** 选项唯一标识（章节内唯一，如 'A' / 'B' / 'C' / '子A'） */
  id: string;
  /** 三档类型 */
  type: OptionType;
  /** 选项文本（展示给玩家） */
  text: string;
  /**
   * 内心独白（v3.0新增）：玩家做选择时『能说服自己』的自我辩护逻辑，
   * 纯展示文本，引擎不读取、不写入数值。
   */
  innerThought?: string;
  /**
   * 选项级后果说明（v3.0新增，字符串形式）。
   * 如 CP4-4.B『当场触发：交警执法记录仪记录……』。纯展示/审核留痕。
   */
  consequence?: string;
  /** 选项效果（可选——部分选项无数值效果） */
  effect?: OptionEffect;
  /**
   * 硬编码永不被锁定（如 CP4-4.A 叫代驾）。
   * alwaysAvailable 优先级最高，即使规则 c 激活也不置灰。
   */
  alwaysAvailable?: boolean;
  /**
   * 声明式：被哪些锁定规则命中。
   * 规则 c 实际置灰抽身类 A；e-h 不置灰，命中后改写为『说不出口』（见 locking.ts）。
   */
  lockedBy?: LockRuleId[];
  /** 关联的法规 id（指向 regulations.json，审计留痕） */
  regulationRefs?: string[];
}

/** 变体选项集（规则 b/d 切换用） */
export interface Variant {
  /** 变体说明（供编辑者理解切换原因） */
  note?: string;
  /** 该变体下的选项列表 */
  options: Option[];
}

// ============================================================================
// 阶段内心独白（P1-3，设计 §5.2「阶段性反馈 / 内心警钟」）
// 纯展示文本，依廉洁值分三档；引擎（state / storyRunner / endingJudge）不读取、
// 不写入，仅表现层在渲染当前 CP 时按当前廉洁值投影对应档位。零数值/零标志写入。
// ============================================================================

/** 阶段内心独白档位（按廉洁值由高到低） */
export type StageMonologueTier = 'clean' | 'flawed' | 'risk';

/** 单档独白（含触发阈值 min 与文本） */
export interface StageMonologueEntry {
  /** 该档触发所需的最低廉洁值；引擎取「min ≤ 当前廉洁值」的最高档 */
  min: number;
  /** 独白文本（第一人称·李明远，纯展示，不剧透结局） */
  text: string;
}

/** 选择点的阶段内心独白（三档自包含：阈值 + 文本同置于 CP 内，便于工程直接接入） */
export interface StageMonologue {
  clean: StageMonologueEntry;
  flawed: StageMonologueEntry;
  risk: StageMonologueEntry;
}

/** 选择点（Choice Point） */
export interface ChoicePoint {
  /** 选择点唯一标识（全局唯一，如 'CP1-1' / 'CP4-4'） */
  id: string;
  /** 所属章节号（用于规则 c 的 deepFall 统计：仅统计 chapter <= 3） */
  chapter?: number;
  /** 选择点标题 */
  title: string;
  /** 旁白/叙事文本 */
  narration: string;
  /**
   * 提示层文本（v3.0新增）：『你注意到……』式细节提示，
   * 帮助玩家察觉风险信号。纯展示，引擎不读取。
   */
  detail?: string;
  /**
   * 选择点后果说明（v3.0新增）：hint=伏笔后置说明；lockingImpact=锁定影响。
   * 纯展示/审核留痕，引擎不读取。
   */
  consequence?: { hint?: string; lockingImpact?: string };
  /** 默认选项列表（3 个：A/B/C） */
  options: Option[];
  /**
   * 规则 a：满足条件且本点选 after 中选项后，注入 nested 子选项。
   * 仅 kind='unlock' 的规则 a 使用。
   */
  nestedWhen?: { rule: 'a'; after: string[] };
  /** 规则 a 注入的嵌套子选项 */
  nested?: Option[];
  /**
   * 规则 b/d：指定规则激活时，切换为 variants[use] 选项集。
   * 列表按声明顺序匹配，首个命中的规则生效。
   * 注意：引擎（state.getEffectiveOptions）仅实现 b/d 变体切换——
   * 规则 a 走 nestedWhen/nested 注入、规则 c 走 lockedBy 置灰；
   * 故此处收窄为 'b' | 'd'，内容层若声明 a/c 将在类型/校验层报错，
   * 避免引擎静默忽略。
   */
  variantWhen?: Array<{ rule: 'b' | 'd'; use: string }>;
  /** 变体选项集 */
  variants?: Record<string, Variant>;
  /** 谓词 id：为真时整点跳过（S2.1 StoryRunner 使用，记录 '__SKIP__' 哨兵持久 +3） */
  skipIf?: string;
  /** 谓词 id：为假时整点不出现（S2.1 StoryRunner 使用） */
  presentIf?: string;
  /**
   * 路径分流：when 谓词为真用 variants[use]，否则用 variants[else]（均无则回退顶层 options）。
   * S2.1 StoryRunner 与 state.computeRaw 必须用同一逻辑解析（约束 3）。
   */
  branch?: { when: string; use: string; else: string };
  /** 关联的法规 id */
  regulationRefs?: string[];
  /**
   * 阶段内心独白（P1-3，设计 §5.2）。纯展示文本，依廉洁值分三档（clean/flawed/risk）。
   * 引擎不读取、不写入；仅表现层在渲染此 CP 时按当前廉洁值投影对应档位文本。
   */
  stageMonologue?: StageMonologue;
}

// ============================================================================
// 章节与规则
// ============================================================================

/** 单章内容 */
export interface ChapterContent {
  /** 内容版本号 */
  version: string;
  /** 章节号（1-5） */
  chapter: number;
  /** 章节标题 */
  title: string;
  /** 章节摘要（供编辑者理解本章定位） */
  summary?: string;
  /** 关联的结局 id（第5章使用，指向 endings.json） */
  endingRef?: string;
  /** 本章选择点列表 */
  choicePoints: ChoicePoint[];
}

/**
 * 规则表（声明式）。
 * 谓词以 id 引用引擎内置纯函数，内容层不写任意表达式，
 * 保证可测、可审计、可送审。
 */
export interface RuleDef {
  /** 规则 id（a-d 为 v1.2 规则；e-h 为 v3.2 承诺升级锁定） */
  id: LockRuleId;
  /** 规则类型 */
  kind: 'unlock' | 'lock' | 'variant';
  /** 谓词引用（引擎内置函数名；e-h 由 locking.ts 实现，此处为条件描述文本） */
  when: string;
  /** 规则描述（供编辑者理解） */
  description: string;
  /** 规则效果声明 */
  effect: {
    /** 解锁的嵌套选择点 id（规则 a） */
    nested?: string;
    /** 切换变体的选择点 id 列表（规则 b/d） */
    variantOf?: string[];
    /** 锁定的 [choicePointId, optionId] 对（规则 c） */
    locks?: Array<[string, string]>;
    /** 是否弱化陷阱选项（规则 d） */
    weakenTraps?: boolean;
  };
}

/** 结局判定矩阵内容（v3.1，对应 content/v3/rules/ending-matrix.json） */
export interface EndingMatrixEntry {
  /** 矩阵档位名（完美/轻微/警告/严重/开除/入刑） */
  name: string;
  /** 廉洁值区间（E6 为 null，仅酒驾一票否决） */
  integrityRange: [number, number] | null;
  /** 触发条件文本（审核用） */
  condition: string;
  /** 处理结果 */
  result: string;
  /** 关联法规 */
  regulationRefs: string[];
}

/** 结局判定矩阵文件内容 */
export interface EndingMatrixContent {
  version: string;
  note?: string;
  endingMatrix: Record<EndingId, EndingMatrixEntry>;
  /** 标志位规则（flagRules 节：封顶/降档/加重/悔悟） */
  flagRules: Record<string, string>;
  /** 数值设计（起始廉洁值等） */
  valueDesign: {
    initialIntegrity: number;
    integrityRange: [number, number];
    fullGreenMax?: number;
    note?: string;
  };
}

/** 暗线文件内容 */
export interface DarkLinesContent {
  version: string;
  note?: string;
  darklines: DarkLine[];
}

/** NPC 内心戏文件内容 */
export interface InnerVoicesContent {
  version: string;
  note?: string;
  innerVoices: InnerVoice[];
}

/** 规则表内容 */
export interface RulesContent {
  version: string;
  note?: string;
  rules: RuleDef[];
}

// ============================================================================
// 运行时状态
// ============================================================================

/**
 * 运行时状态向量（设计 §1.2）。
 * 由 createInitialState 创建，由 applyChoice 不可变更新，
 * 由 deriveState 定点迭代推导派生变量。
 */
export interface GameState {
  /** 廉洁值，初始 50（v3.1 ending-matrix 口径），范围 [0, 100] */
  integrity: number;
  /** 7 个关键标志位 + receivedSevere 派生标志 */
  flags: Record<FlagKey, boolean> & { receivedSevere: boolean };

  // —— 锁定规则派生变量 ——

  /** 规则 a：人情债务成立（CP1-3≠A 且 CP2-3=C） */
  humanDebt: boolean;
  /** 规则 b：钱芳线触发（CP3-3∈{B,C}） */
  qianfangTriggered: boolean;
  /** 规则 c：前三章 🟠 深陷次数（>=4 触发退路焊死） */
  deepFallCount: number;
  /** 收受礼品/礼金次数（>=4 派生 receivedSevere） */
  receivedCount: number;
  /**
   * 规则 d：清廉线。
   * 定义：!anyFlag && integrity >= 80 && !humanDebt
   * （spike 修复#2：加了 !humanDebt，解决 a/d 一致性反例）
   */
  cleanLine: boolean;

  /** 已做选择记录：CP id -> option id */
  choices: Record<string, string>;

  // —— v2.0 新增 ——

  /** 关系值（影响NPC行为与暗线触发） */
  relations: Relations;
  /** 周目状态 */
  playthrough: PlaythroughState;
}

/** 选项可用性判定结果 */
export interface Availability {
  /** 是否可用 */
  available: boolean;
  /** 被哪个规则锁定（仅当 available=false 时有值） */
  lockedBy?: LockRuleId;
}

// ============================================================================
// 结局定义（S2.3 新增）
// ============================================================================

/** 结局 id（E1=最轻 → E6=最重） */
export type EndingId = 'E1' | 'E2' | 'E3' | 'E4' | 'E5' | 'E6';

/**
 * 结局定义（设计 v1.2 §4）。
 * 每个结局对应一段警示教育文本和法规引用。
 */
export interface EndingDef {
  /** 结局唯一标识 */
  id: EndingId;
  /** 结局名称 */
  title: string;
  /** 严重程度（1=最轻, 6=最重） */
  severity: number;
  /** 结局描述/警示文本 */
  description: string;
  /** 关联法规引用 */
  regulationRefs?: string[];
}

// ============================================================================
// 警示总结数据（S2.3 新增）
// ============================================================================

/**
 * 警示总结数据（结局判定后展示给玩家的复盘信息）。
 * 包含最终状态、结局、关键选择回顾、法规引用。
 */
export interface SummaryData {
  /** 最终廉洁值 */
  finalIntegrity: number;
  /** 最终结局 */
  ending: EndingDef;
  /** 触发的关键标志位列表 */
  triggeredFlags: FlagKey[];
  /** 收受礼品/礼金次数 */
  receivedCount: number;
  /** 前三章深陷次数 */
  deepFallCount: number;
  /** 人情债务是否成立 */
  humanDebt: boolean;
  /** 钱芳线是否触发 */
  qianfangTriggered: boolean;
  /** 清廉线是否成立 */
  cleanLine: boolean;
  /** 全部选择记录 */
  choices: Record<string, string>;
  /** 涉及的法规引用（去重） */
  regulationRefs: string[];
}

// ============================================================================
// 存档数据（S2.3 新增）
// ============================================================================

/**
 * 存档数据结构。
 * 用于 localStorage 持久化（Sprint 3+）。
 */
export interface SaveState {
  /** 存档版本号 */
  version: string;
  /** 存档时间戳（ISO 8601） */
  savedAt: string;
  /** 当前游戏状态 */
  state: GameState;
  /** 当前所在章节号 */
  currentChapter: number;
  /** 当前选择点 id（null=章节间过渡） */
  currentChoicePointId: string | null;
}
