/**
 * scenes.ts —— 场景视觉配置
 * 
 * 第二期图画+微动效方案：场景背景图与氛围配置
 * 与一期引擎解耦，纯表现层配置
 */

/** 资源根（模块7：配合 vite base './' 相对路径，适配任意托管子路径；HashRouter 下恒从站点根解析） */
const ASSET_BASE = import.meta.env.BASE_URL;

// ============================================================================
// 类型定义
// ============================================================================

/** 场景氛围动效类型 */
export type AmbientAnimation = 'none' | 'subtle' | 'dramatic';

/** 场景视觉配置 */
export interface SceneVisual {
  /** 场景唯一标识 */
  sceneId: string;
  /** 场景名称（调试用） */
  name: string;
  /** 背景底色（美术圣经§5） */
  backgroundColor: string;
  /** 背景渐变（可选） */
  backgroundGradient?: string;
  /** 背景图路径（SVG/PNG） */
  backgroundImage?: string;
  /** 氛围动效 */
  ambientAnimation: AmbientAnimation;
  /** 章节关联 */
  chapters: number[];
  /** 情绪关键词 */
  mood: string;
}

/** 角色表情状态 */
export type ExpressionState =
  | 'neutral'      // 平静
  | 'hesitant'     // 犹豫
  | 'anxious'      // 焦虑
  | 'regretful'    // 悔恨
  | 'warm'         // 温和
  | 'suggestive'   // 暗示
  | 'questioning'  // 质问
  | 'disappointed' // 失望
  | 'threatening'  // 威胁
  | 'stern';       // 严肃

/** 角色视觉配置 */
export interface CharacterVisual {
  /** 角色ID */
  characterId: string;
  /** 角色名称 */
  name: string;
  /** 视觉色锚 */
  colorAnchor: string;
  /** 表情状态映射 */
  expressions: Record<ExpressionState, string>;
}

// ============================================================================
// 场景配置
// ============================================================================

export const SCENE_VISUALS: Record<string, SceneVisual> = {
  'office-ch1': {
    sceneId: 'office-ch1',
    name: '公司办公室',
    backgroundColor: '#FAF7F0',
    backgroundGradient: 'linear-gradient(180deg, #FAF7F0 0%, #F9F5ED 100%)',
    // AI 生成场景图（模块3 统一接入 image2 插画风 PNG，九场景全覆盖）
    backgroundImage: `${ASSET_BASE}assets/scenes/office-ch1-image2.webp`,
    ambientAnimation: 'subtle',
    chapters: [1],
    mood: '平稳日常',
  },
  'car-evening': {
    sceneId: 'car-evening',
    name: '傍晚车内',
    backgroundColor: '#F9F5ED',
    backgroundGradient: 'linear-gradient(180deg, #F9F5ED 0%, #F5E6D3 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/car-evening-image2.webp`,
    ambientAnimation: 'subtle',
    chapters: [1, 2],
    mood: '私密空间',
  },
  'home-warm': {
    sceneId: 'home-warm',
    name: '家·客厅',
    backgroundColor: '#F7F1E2',
    backgroundGradient: 'linear-gradient(180deg, #F7F1E2 0%, #F5E6D3 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/home-warm-image2.webp`,
    ambientAnimation: 'subtle',
    chapters: [1, 2, 5],
    mood: '温暖',
  },
  'mid-autumn': {
    sceneId: 'mid-autumn',
    name: '中秋家宴',
    backgroundColor: '#F7F1E2',
    backgroundGradient: 'linear-gradient(180deg, #F7F1E2 0%, #F0E6D0 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/mid-autumn-image2.webp`,
    ambientAnimation: 'subtle',
    chapters: [2],
    mood: '团圆温暖',
  },
  'balcony-night': {
    sceneId: 'balcony-night',
    name: '阳台夜色',
    backgroundColor: '#2C3E50',
    backgroundGradient: 'linear-gradient(180deg, #2C3E50 0%, #1A252F 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/balcony-night-image2.webp`,
    ambientAnimation: 'subtle',
    chapters: [2],
    mood: '暧昧试探',
  },
  'club-luxury': {
    sceneId: 'club-luxury',
    name: '高档会所',
    backgroundColor: '#E6EAEF',
    backgroundGradient: 'linear-gradient(180deg, #E6EAEF 0%, #D5DBE0 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/club-luxury-image2.webp`,
    ambientAnimation: 'dramatic',
    chapters: [4],
    mood: '奢华危险',
  },
  'car-drunk': {
    sceneId: 'car-drunk',
    name: '酒驾车内',
    backgroundColor: '#0E0F12',
    backgroundGradient: 'linear-gradient(180deg, #0E0F12 0%, #000000 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/car-drunk-image2.webp`,
    ambientAnimation: 'dramatic',
    chapters: [4],
    mood: '侥幸→毁灭',
  },
  'interrogation': {
    sceneId: 'interrogation',
    name: '纪检约谈室',
    backgroundColor: '#E0E0E0',
    backgroundGradient: 'linear-gradient(180deg, #E0E0E0 0%, #D0D0D0 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/interrogation-image2.webp`,
    ambientAnimation: 'none',
    chapters: [5],
    mood: '压抑严肃',
  },
  'study-final': {
    sceneId: 'study-final',
    name: '书房终局',
    backgroundColor: '#E6EAEF', // 默认，实际按结局变化
    backgroundImage: `${ASSET_BASE}assets/scenes/study-final-image2.webp`,
    ambientAnimation: 'subtle',
    chapters: [5],
    mood: '沉思反省',
  },
  // ===== 2026-09-14 体验打磨：新增 8 场景，提升 CP 配图差异化 =====
  'gift-boxes': {
    sceneId: 'gift-boxes',
    name: '客厅礼盒',
    backgroundColor: '#F7F1E2',
    backgroundGradient: 'linear-gradient(180deg, #F7F1E2 0%, #F0E6D0 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/gift-boxes-image2.webp`,
    ambientAnimation: 'subtle',
    chapters: [2],
    mood: '人情堆积',
  },
  'car-passenger-night': {
    sceneId: 'car-passenger-night',
    name: '夜车副驾',
    backgroundColor: '#2C3E50',
    backgroundGradient: 'linear-gradient(180deg, #2C3E50 0%, #1A252F 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/car-passenger-night-image2.webp`,
    ambientAnimation: 'subtle',
    chapters: [2],
    mood: '私密试探',
  },
  'family-visit': {
    sceneId: 'family-visit',
    name: '走亲客厅',
    backgroundColor: '#F5E6D3',
    backgroundGradient: 'linear-gradient(180deg, #F5E6D3 0%, #EDDCC3 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/family-visit-image2.webp`,
    ambientAnimation: 'subtle',
    chapters: [2],
    mood: '人情压力',
  },
  'package-delivery': {
    sceneId: 'package-delivery',
    name: '办公室快递',
    backgroundColor: '#FAF7F0',
    backgroundGradient: 'linear-gradient(180deg, #FAF7F0 0%, #F2EDE2 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/package-delivery-image2.webp`,
    ambientAnimation: 'subtle',
    chapters: [3],
    mood: '日常异样',
  },
  'bistro-dinner': {
    sceneId: 'bistro-dinner',
    name: '小馆饭局',
    backgroundColor: '#E8D5B5',
    backgroundGradient: 'linear-gradient(180deg, #E8D5B5 0%, #DCC49E 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/bistro-dinner-image2.webp`,
    ambientAnimation: 'subtle',
    chapters: [3],
    mood: '热络试探',
  },
  'club-entrance': {
    sceneId: 'club-entrance',
    name: '会所门口',
    backgroundColor: '#1A252F',
    backgroundGradient: 'linear-gradient(180deg, #1A252F 0%, #101820 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/club-entrance-image2.webp`,
    ambientAnimation: 'dramatic',
    chapters: [4],
    mood: '迟疑边缘',
  },
  'card-table': {
    sceneId: 'card-table',
    name: '牌局',
    backgroundColor: '#24343C',
    backgroundGradient: 'linear-gradient(180deg, #24343C 0%, #16212A 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/card-table-image2.webp`,
    ambientAnimation: 'dramatic',
    chapters: [4],
    mood: '市井危险',
  },
  'living-room-late': {
    sceneId: 'living-room-late',
    name: '深夜客厅',
    backgroundColor: '#4A4238',
    backgroundGradient: 'linear-gradient(180deg, #4A4238 0%, #332E28 100%)',
    backgroundImage: `${ASSET_BASE}assets/scenes/living-room-late-image2.webp`,
    ambientAnimation: 'subtle',
    chapters: [2, 4, 5],
    mood: '沉默对峙',
  },
};

// ============================================================================
// 章节-场景映射
// ============================================================================

/** 章节默认场景 */
export const CHAPTER_DEFAULT_SCENE: Record<number, string> = {
  1: 'office-ch1',
  2: 'mid-autumn',
  3: 'office-ch1',
  4: 'club-luxury',
  5: 'interrogation',
};

/** 选择点-场景映射（特定CP覆盖默认；2026-09-14 按当前 36 个 CP 重排，同章相邻 CP 尽量不同图） */
export const CP_SCENE_MAP: Record<string, string> = {
  // 第一章
  'CP1-1': 'office-ch1',
  'CP1-2': 'car-evening',
  'CP1-2B': 'living-room-late',
  'CP1-3': 'balcony-night',
  'CP1-4': 'office-ch1',
  'CP1-5': 'office-ch1',

  // 第二章
  'CP2-1': 'gift-boxes',
  'CP2-2A': 'mid-autumn',
  'CP2-2B': 'mid-autumn',
  'CP2-3': 'car-passenger-night',
  'CP2-4': 'family-visit',
  'CP2-5': 'bistro-dinner',
  'CP2-6': 'living-room-late',

  // 第三章
  'CP3-1': 'package-delivery',
  'CP3-2': 'office-ch1',
  'CP3-3': 'bistro-dinner',
  'CP3-3B': 'balcony-night',
  'CP3-4': 'office-ch1',
  'CP3-5': 'office-ch1',

  // 第四章
  'CP4-1A': 'club-entrance',
  'CP4-1B': 'club-entrance',
  'CP4-2A': 'club-luxury',
  'CP4-2B': 'club-luxury',
  'CP4-3': 'card-table',
  'CP4-4': 'car-drunk',
  'CP4-5': 'balcony-night',
  'CP4-5B': 'living-room-late',
  'CP4-6': 'home-warm',

  // 第五章
  'CP5-1': 'interrogation',
  'CP5-2': 'living-room-late',
  'CP5-2B': 'living-room-late',
  'CP5-3': 'home-warm',
  'CP5-4': 'balcony-night',
  'CP5-4B': 'interrogation',
  'CP5-5': 'study-final',
  'CP5-6': 'study-final',
};

// ============================================================================
// 角色配置
// ============================================================================

export const CHARACTER_VISUALS: Record<string, CharacterVisual> = {
  'li-mingyuan': {
    characterId: 'li-mingyuan',
    name: '李明远',
    colorAnchor: '#4A6FA5',
    expressions: {
      neutral: `${ASSET_BASE}assets/characters/li-mingyuan-neutral-real.webp`,
      hesitant: `${ASSET_BASE}assets/characters/li-mingyuan-hesitant-real.webp`,
      anxious: `${ASSET_BASE}assets/characters/li-mingyuan-anxious-real.webp`,
      regretful: `${ASSET_BASE}assets/characters/li-mingyuan-regretful-real.webp`,
      warm: `${ASSET_BASE}assets/characters/li-mingyuan-neutral-real.webp`,
      suggestive: `${ASSET_BASE}assets/characters/li-mingyuan-hesitant-real.webp`,
      questioning: `${ASSET_BASE}assets/characters/li-mingyuan-anxious-real.webp`,
      disappointed: `${ASSET_BASE}assets/characters/li-mingyuan-regretful-real.webp`,
      threatening: `${ASSET_BASE}assets/characters/li-mingyuan-anxious-real.webp`,
      stern: `${ASSET_BASE}assets/characters/li-mingyuan-neutral-real.webp`,
    },
  },
  'wang-yazhi': {
    characterId: 'wang-yazhi',
    name: '王雅芝',
    colorAnchor: '#D4A574',
    expressions: {
      neutral: `${ASSET_BASE}assets/characters/wang-yazhi-gentle-real.webp`,
      hesitant: `${ASSET_BASE}assets/characters/wang-yazhi-hinting-real.webp`,
      anxious: `${ASSET_BASE}assets/characters/wang-yazhi-questioning-real.webp`,
      regretful: `${ASSET_BASE}assets/characters/wang-yazhi-disappointed-real.webp`,
      warm: `${ASSET_BASE}assets/characters/wang-yazhi-gentle-real.webp`,
      suggestive: `${ASSET_BASE}assets/characters/wang-yazhi-hinting-real.webp`,
      questioning: `${ASSET_BASE}assets/characters/wang-yazhi-questioning-real.webp`,
      disappointed: `${ASSET_BASE}assets/characters/wang-yazhi-disappointed-real.webp`,
      threatening: `${ASSET_BASE}assets/characters/wang-yazhi-questioning-real.webp`,
      stern: `${ASSET_BASE}assets/characters/wang-yazhi-disappointed-real.webp`,
    },
  },
  'zhang-wei': {
    characterId: 'zhang-wei',
    name: '张伟',
    colorAnchor: '#8B4513',
    expressions: {
      neutral: `${ASSET_BASE}assets/characters/zhang-wei-warm-real.webp`,
      hesitant: `${ASSET_BASE}assets/characters/zhang-wei-hinting-real.webp`,
      anxious: `${ASSET_BASE}assets/characters/zhang-wei-threatening-real.webp`,
      regretful: `${ASSET_BASE}assets/characters/zhang-wei-warm-real.webp`,
      warm: `${ASSET_BASE}assets/characters/zhang-wei-warm-real.webp`,
      suggestive: `${ASSET_BASE}assets/characters/zhang-wei-hinting-real.webp`,
      questioning: `${ASSET_BASE}assets/characters/zhang-wei-threatening-real.webp`,
      disappointed: `${ASSET_BASE}assets/characters/zhang-wei-warm-real.webp`,
      threatening: `${ASSET_BASE}assets/characters/zhang-wei-threatening-real.webp`,
      stern: `${ASSET_BASE}assets/characters/zhang-wei-threatening-real.webp`,
    },
  },
  'qian-fang': {
    characterId: 'qian-fang',
    name: '钱芳',
    colorAnchor: '#8B0000',
    expressions: {
      neutral: `${ASSET_BASE}assets/characters/qian-fang-smiling-real.webp`,
      hesitant: `${ASSET_BASE}assets/characters/qian-fang-approaching-real.webp`,
      anxious: `${ASSET_BASE}assets/characters/qian-fang-threatening-real.webp`,
      regretful: `${ASSET_BASE}assets/characters/qian-fang-smiling-real.webp`,
      warm: `${ASSET_BASE}assets/characters/qian-fang-smiling-real.webp`,
      suggestive: `${ASSET_BASE}assets/characters/qian-fang-approaching-real.webp`,
      questioning: `${ASSET_BASE}assets/characters/qian-fang-threatening-real.webp`,
      disappointed: `${ASSET_BASE}assets/characters/qian-fang-smiling-real.webp`,
      threatening: `${ASSET_BASE}assets/characters/qian-fang-threatening-real.webp`,
      stern: `${ASSET_BASE}assets/characters/qian-fang-threatening-real.webp`,
    },
  },
  'chen-leader': {
    characterId: 'chen-leader',
    name: '陈组长',
    colorAnchor: '#4A4A4A',
    expressions: {
      neutral: `${ASSET_BASE}assets/characters/chen-zuzhang-serious-real.webp`,
      hesitant: `${ASSET_BASE}assets/characters/chen-zuzhang-questioning-real.webp`,
      anxious: `${ASSET_BASE}assets/characters/chen-zuzhang-questioning-real.webp`,
      regretful: `${ASSET_BASE}assets/characters/chen-zuzhang-serious-real.webp`,
      warm: `${ASSET_BASE}assets/characters/chen-zuzhang-serious-real.webp`,
      suggestive: `${ASSET_BASE}assets/characters/chen-zuzhang-questioning-real.webp`,
      questioning: `${ASSET_BASE}assets/characters/chen-zuzhang-questioning-real.webp`,
      disappointed: `${ASSET_BASE}assets/characters/chen-zuzhang-verdict-real.webp`,
      threatening: `${ASSET_BASE}assets/characters/chen-zuzhang-verdict-real.webp`,
      stern: `${ASSET_BASE}assets/characters/chen-zuzhang-serious-real.webp`,
    },
  },
};

// ============================================================================
// 选择点-角色映射（2026-09-14 体验打磨：立绘接线）
// ============================================================================

/** CP 角色出场提示：当前叙事互动方 + 其表情 */
export interface CPCharacterCue {
  characterId: string;
  expression: ExpressionState;
}

/**
 * 每个 CP 的出场角色与表情（依 narration 对话方与情绪定）。
 * 无对应立绘资源的角色（老周、刘总、赵刚、副部长、周老）回退为主角李明远的反应镜头。
 */
export const CP_CHARACTER_MAP: Record<string, CPCharacterCue> = {
  // 第一章
  'CP1-1': { characterId: 'li-mingyuan', expression: 'neutral' },      // 老周报销单
  'CP1-2': { characterId: 'wang-yazhi', expression: 'warm' },          // 妻子电话
  'CP1-2B': { characterId: 'wang-yazhi', expression: 'questioning' },  // 妻子看到会议资料
  'CP1-3': { characterId: 'zhang-wei', expression: 'suggestive' },     // 张伟的"请教"
  'CP1-4': { characterId: 'li-mingyuan', expression: 'neutral' },      // 领导的"顺便"
  'CP1-5': { characterId: 'li-mingyuan', expression: 'neutral' },      // 周末前的平静

  // 第二章
  'CP2-1': { characterId: 'wang-yazhi', expression: 'warm' },          // 家里的礼盒
  'CP2-2A': { characterId: 'zhang-wei', expression: 'warm' },          // 家宴试探（上）
  'CP2-2B': { characterId: 'zhang-wei', expression: 'suggestive' },    // 家宴试探（下）
  'CP2-3': { characterId: 'zhang-wei', expression: 'suggestive' },     // 送你回家
  'CP2-4': { characterId: 'li-mingyuan', expression: 'hesitant' },     // 刘总压岁钱
  'CP2-5': { characterId: 'li-mingyuan', expression: 'hesitant' },     // 老周的聚会
  'CP2-6': { characterId: 'wang-yazhi', expression: 'questioning' },   // 妻子的发现

  // 第三章
  'CP3-1': { characterId: 'li-mingyuan', expression: 'hesitant' },     // 快递"办公用品"
  'CP3-2': { characterId: 'li-mingyuan', expression: 'hesitant' },     // 赵刚传话
  'CP3-3': { characterId: 'qian-fang', expression: 'warm' },           // 认识钱芳
  'CP3-3B': { characterId: 'qian-fang', expression: 'suggestive' },    // 钱芳第二次联系
  'CP3-4': { characterId: 'li-mingyuan', expression: 'hesitant' },     // 老周敲边鼓
  'CP3-5': { characterId: 'li-mingyuan', expression: 'neutral' },      // 空档期的平静

  // 第四章
  'CP4-1A': { characterId: 'zhang-wei', expression: 'warm' },          // 会所到场
  'CP4-1B': { characterId: 'zhang-wei', expression: 'suggestive' },    // 会所留下
  'CP4-2A': { characterId: 'zhang-wei', expression: 'suggestive' },    // 酒桌透底（上）
  'CP4-2B': { characterId: 'zhang-wei', expression: 'threatening' },   // 酒桌透底（下）
  'CP4-3': { characterId: 'zhang-wei', expression: 'suggestive' },     // 牌局彩头
  'CP4-4': { characterId: 'li-mingyuan', expression: 'anxious' },      // 酒后驾车
  'CP4-5': { characterId: 'qian-fang', expression: 'suggestive' },     // 钱芳国庆邀约
  'CP4-5B': { characterId: 'wang-yazhi', expression: 'questioning' },  // 妻子发现凌晨回家
  'CP4-6': { characterId: 'li-mingyuan', expression: 'neutral' },      // 假期最后一天

  // 第五章
  'CP5-1': { characterId: 'chen-leader', expression: 'stern' },        // 约谈通知/廉洁提醒
  'CP5-2': { characterId: 'wang-yazhi', expression: 'questioning' },   // 妻子发现贵重物品
  'CP5-2B': { characterId: 'wang-yazhi', expression: 'disappointed' }, // 妻子摊牌
  'CP5-3': { characterId: 'li-mingyuan', expression: 'anxious' },      // 老领导的提醒
  'CP5-4': { characterId: 'qian-fang', expression: 'threatening' },    // 钱芳线呼应
  'CP5-4B': { characterId: 'chen-leader', expression: 'questioning' }, // 组织谈话深化
  'CP5-5': { characterId: 'li-mingyuan', expression: 'regretful' },    // 最后抉择
  'CP5-6': { characterId: 'li-mingyuan', expression: 'regretful' },    // 终局独白
};

// ============================================================================
// 工具函数
// ============================================================================

/**
 * 获取选择点对应的场景配置
 */
export function getSceneForCP(cpId: string, chapter: number): SceneVisual {
  const sceneId = CP_SCENE_MAP[cpId] || CHAPTER_DEFAULT_SCENE[chapter] || 'office-ch1';
  return SCENE_VISUALS[sceneId];
}

/**
 * 获取 CP 出场角色提示（嵌套子步沿用父 CP 的配置；无映射返回 null）
 */
export function getCharacterCueForCP(cpId: string): CPCharacterCue | null {
  const baseId = cpId.split('#')[0];
  return CP_CHARACTER_MAP[baseId] ?? null;
}

// ============================================================================
// CP 关键帧图片（2026-09-14 试点：对标互动影游，每拍一张"人物在场景中"的写实图）
// ============================================================================

/** CP → 关键帧图片列表（按拍序；首拍用帧0，超出帧数后定格末帧）。2026-09-14 全量覆盖 36 CP。 */
export const CP_BEAT_IMAGES: Record<string, string[]> = {
  // 第一章（2 帧/CP）
  'CP1-1': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP1-1-${i}-real.webp`),
  'CP1-2': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP1-2-${i}-real.webp`),
  'CP1-2B': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP1-2B-${i}-real.webp`),
  'CP1-3': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP1-3-${i}-real.webp`),
  'CP1-4': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP1-4-${i}-real.webp`),
  'CP1-5': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP1-5-${i}-real.webp`),

  // 第二章（CP2-1/CP2-2A 为 3 帧，其余 2 帧）
  'CP2-1': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP2-1-${i}-real.webp`),
  'CP2-2A': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP2-2A-${i}-real.webp`),
  'CP2-2B': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP2-2B-${i}-real.webp`),
  'CP2-3': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP2-3-${i}-real.webp`),
  'CP2-4': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP2-4-${i}-real.webp`),
  'CP2-5': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP2-5-${i}-real.webp`),
  'CP2-6': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP2-6-${i}-real.webp`),

  // 第三章（CP3-3 为 3 帧，其余 2 帧）
  'CP3-1': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP3-1-${i}-real.webp`),
  'CP3-2': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP3-2-${i}-real.webp`),
  'CP3-3': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP3-3-${i}-real.webp`),
  'CP3-3B': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP3-3B-${i}-real.webp`),
  'CP3-4': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP3-4-${i}-real.webp`),
  'CP3-5': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP3-5-${i}-real.webp`),

  // 第四章（CP4-1A/CP4-2A/CP4-4 为 3 帧，其余 2 帧）
  'CP4-1A': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP4-1A-${i}-real.webp`),
  'CP4-1B': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP4-1B-${i}-real.webp`),
  'CP4-2A': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP4-2A-${i}-real.webp`),
  'CP4-2B': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP4-2B-${i}-real.webp`),
  'CP4-3': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP4-3-${i}-real.webp`),
  'CP4-4': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP4-4-${i}-real.webp`),
  'CP4-5': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP4-5-${i}-real.webp`),
  'CP4-5B': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP4-5B-${i}-real.webp`),
  'CP4-6': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP4-6-${i}-real.webp`),

  // 第五章（CP5-2B 为 3 帧，其余 2 帧）
  'CP5-1': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP5-1-${i}-real.webp`),
  'CP5-2': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP5-2-${i}-real.webp`),
  'CP5-2B': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP5-2B-${i}-real.webp`),
  'CP5-3': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP5-3-${i}-real.webp`),
  'CP5-4': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP5-4-${i}-real.webp`),
  'CP5-4B': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP5-4B-${i}-real.webp`),
  'CP5-5': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP5-5-${i}-real.webp`),
  'CP5-6': [0, 1, 2].map((i) => `${ASSET_BASE}assets/beats/CP5-6-${i}-real.webp`),
};

/**
 * 获取 CP 当前拍的关键帧图片（无映射返回 null）。
 * 2026-09-14 优化：拍→帧均匀分布（说话人/内容推进处必有换图），
 * 取代原"前面挤帧0、后面全挤末帧"的 clamp；totalBeats 未知时退化为末帧封顶。
 * 关键帧均有人物入镜——调用方应隐藏独立立绘避免"两张脸"。
 */
export function getBeatImageForCP(cpId: string, beatIndex: number, totalBeats?: number): string | null {
  const frames = CP_BEAT_IMAGES[cpId.split('#')[0]];
  if (!frames || frames.length === 0) return null;
  if (totalBeats && totalBeats > 1) {
    // 均匀分布：拍 i ∈ [0, B) → 帧 floor(i * F / B)，末拍恒为末帧
    const idx = Math.min(Math.floor((beatIndex * frames.length) / totalBeats), frames.length - 1);
    return frames[idx];
  }
  return frames[Math.min(beatIndex, frames.length - 1)];
}

/** 该 CP 是否有关键帧图片（用于立绘隐藏判断） */
export function hasBeatImages(cpId: string): boolean {
  return !!CP_BEAT_IMAGES[cpId.split('#')[0]];
}

// ============================================================================
// 选项后果图（2026-09-14：选择后的"后果时刻"，按 CP+选项档位约定命名，选不同图不同）
// ============================================================================

/**
 * 获取选项后果图路径（约定：public/assets/outcomes/{cpId}-{type}.webp）。
 * 嵌套子步沿用父 CP；图不存在时调用方按无图处理（展示纯文案收拍）。
 */
export function getOutcomeImageForChoice(cpId: string, optionType: string): string {
  const baseId = cpId.split('#')[0];
  // Normal reimbursement assistance: keep the paperwork scene, never show a gift exchange.
  if (baseId === 'CP1-1') return CP_BEAT_IMAGES[baseId][optionType === 'yellow' ? 1 : 2];
  return `${ASSET_BASE}assets/outcomes/${baseId}-${optionType}.webp`;
}

/**
 * 获取章节默认场景
 */
export function getDefaultSceneForChapter(chapter: number): SceneVisual {
  const sceneId = CHAPTER_DEFAULT_SCENE[chapter] || 'office-ch1';
  return SCENE_VISUALS[sceneId];
}

/**
 * 获取角色表情图路径
 */
export function getCharacterExpression(
  characterId: string,
  expression: ExpressionState
): string {
  const character = CHARACTER_VISUALS[characterId];
  return character?.expressions[expression] || character?.expressions.neutral || '';
}

/**
 * 根据廉洁值推导主角表情状态
 */
export function getProtagonistExpression(integrity: number): ExpressionState {
  if (integrity >= 80) return 'neutral';
  if (integrity >= 60) return 'hesitant';
  if (integrity >= 40) return 'anxious';
  return 'regretful';
}
