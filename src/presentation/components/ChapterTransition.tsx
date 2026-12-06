/**
 * ChapterTransition.tsx —— 章节过渡组件
 * 
 * 第二期图画+微动效方案：章节切换时的全屏过渡动画
 * 严肃克制，符合政务视觉风格
 */

import { useEffect, useRef, useState } from 'react';
import { selectStageMonologueTier } from '../renderAdapter';
import type { StageMonologue, StageMonologueTier } from '../../core/types';

// ============================================================================
// 类型定义
// ============================================================================

export interface ChapterTransitionProps {
  /** 章节号 */
  chapter: number;
  /** 章节标题 */
  title: string;
  /** 时间锚点（如"9月25日 中秋夜"） */
  timeAnchor?: string;
  /** 章节场景背景图（模块3：过渡页全屏场景图，提升沉浸感） */
  backgroundImage?: string;
  /**
   * 当前廉洁值（P4 状态化转场，2026-09-13 拍板）。
   * 传入时按 clean/flawed/risk 三档渲染过渡叙事句；缺席时不渲染（向后兼容）。
   */
  integrity?: number;
  /**
   * 关键标志摘要（6 关键 flag + receivedSevere 任一为真）。
   * 与 CP5-1 分流谓词 integrityGe50AndNoFlags 同口径：已置位者不进入 clean 档。
   */
  hasKeyFlags?: boolean;
  /** 过渡完成回调 */
  onComplete?: () => void;
  /** 是否自动完成 */
  autoComplete?: boolean;
  /** 自动完成时长（ms） */
  duration?: number;
}

// ============================================================================
// 章节数据
// ============================================================================

/**
 * 三档过渡叙事句（P4）：随入章时廉洁值/关键标志分档，严肃的党建警示语境。
 * 阈值与内容层 stageMonologue 口径一致（CP5-1：clean.min=50 / flawed.min=30 / risk.min=0），
 * 选档复用 renderAdapter.selectStageMonologueTier，不另立阈值。
 * 第五章 flawed/risk 档须埋「组织已关注」暗示（目光/风声/名单意象，含蓄不点破），
 * 与 CP5-1 三档叙事（≥50 且无标志→廉洁提醒；否则→约谈通知）衔接自洽。
 */
const CHAPTER_DATA: Record<
  number,
  { title: string; subtitle: string; date: string; transitions: StageMonologue }
> = {
  1: {
    title: '第一章',
    subtitle: '节前·萌芽',
    date: '9月中下旬',
    transitions: {
      clean: { min: 50, text: '双节将至，单位党组的节前廉政提醒已发到每个人手上：节点即考点，过节莫失节。' },
      flawed: { min: 30, text: '双节将至，节前的提醒已经发下来了——话虽家常，分量不轻。' },
      risk: { min: 0, text: '双节将至，提醒如约而至。字字都是老话，落在不同的人心里，分量却不一样。' },
    },
  },
  2: {
    title: '第二章',
    subtitle: '中秋·收礼与围猎',
    date: '9月24日-27日',
    transitions: {
      clean: { min: 50, text: '节前的几份「心意」，你都一一挡了回去。中秋是团圆的节，越是人情浓时，越要守住这份清爽。' },
      flawed: { min: 30, text: '有几份「心意」留下了。你宽慰自己「不值几个钱」，可心里那点疙瘩，随着月亮一天天圆起来，也一天天沉。' },
      risk: { min: 0, text: '节还没正式开场，手边已堆起了不该收的东西。窗外月色渐满，你心里却头一次有些发虚。' },
    },
  },
  3: {
    title: '第三章',
    subtitle: '空档·暗涌',
    date: '9月28日-30日',
    transitions: {
      clean: { min: 50, text: '中秋过得干净，该退的退了、该还的还了。假期空档，工作群里的廉洁提醒读来坦然——越是无人处，越要站稳。' },
      flawed: { min: 30, text: '节里欠下的几笔「人情账」还没理清。假期空档，邀约和电话却不会停——你隐约觉得，有什么在水面下游动。' },
      risk: { min: 0, text: '收下的、应下的，一桩桩压在心里。夜深人静时你忽然惊醒，仿佛听见楼道里有脚步声——四下无人，那点慌却是真的。' },
    },
  },
  4: {
    title: '第四章',
    subtitle: '国庆·深陷',
    date: '10月1日-7日',
    transitions: {
      clean: { min: 50, text: '节前该清的都清了。国庆七天，宴请、出游、牌局纷至沓来——组织提醒你：越到长假，越要绷紧纪律这根弦。' },
      flawed: { min: 30, text: '节前没处理干净的事，被拖进了长假。七天里的每一场邀约，你都要多想一层——这层「多想」，正是底线在报警。' },
      risk: { min: 0, text: '你已有些分不清哪些是人情、哪些是交易。国庆的饭局一场接着一场，推杯换盏之间，退路正一寸寸变窄。' },
    },
  },
  5: {
    title: '第五章',
    subtitle: '节后·代价与终局',
    date: '10月8日起',
    transitions: {
      clean: { min: 50, text: '假期将尽，工作群里发来廉洁提醒：「节点过后，更要保持清醒。」你读完心里是安的——这是组织的关心，也是信任。' },
      flawed: { min: 30, text: '假期还没结束，你察觉办公室里落在自己身上的目光有些不一样了。节后第一份正式文件还没到，「有些情况需要了解核实」的风声，先传进了你的耳朵。' },
      risk: { min: 0, text: '假期尾声，手机安静得反常。平日热络的几个人忽然没了音讯；你听说，纪检组节后的谈话名单上要添几个名字——没有人知道，名单里有没有你。' },
    },
  },
};

/** 分档阈值常量化（与 CP5-1 stageMonologue 口径一致），供 selectIntegrityTier 复用 */
const TIER_THRESHOLDS: StageMonologue = {
  clean: { min: 50, text: '' },
  flawed: { min: 30, text: '' },
  risk: { min: 0, text: '' },
};

/**
 * 廉洁值 → 三档分档（P4，纯函数可单测）。
 * 阈值与内容层 stageMonologue 同一口径（clean≥50 / flawed 30~49 / risk<30，含边界）；
 * hasKeyFlags 为真时不进入 clean 档（与 CP5-1 分流谓词 integrityGe50AndNoFlags 同口径：
 * 关键标志已置位者，组织视角已是「关注」而非「提醒」）。
 */
export function selectIntegrityTier(integrity: number, hasKeyFlags = false): StageMonologueTier {
  const tier = selectStageMonologueTier(TIER_THRESHOLDS, integrity);
  return tier === 'clean' && hasKeyFlags ? 'flawed' : tier;
}

/** 章间小结卡的按档叙事句（P4，轻量；ResultPage 复用 selectIntegrityTier 选档） */
export const STAGE_SUMMARY_TIER_COPY: Record<StageMonologueTier, string> = {
  clean: '这一章你守住了底线——干净的记录，会陪你走进下一章。',
  flawed: '这一章有些选择留下了痕迹，它们不会消失，会跟着你走进下一章。',
  risk: '这一章底线退得有些远——身后的路在变窄，前方的目光在变多。',
};

/** 章节时间锚点（供页面层经 timeAnchor prop 显式传入） */
export function getChapterTimeAnchor(chapter: number): string {
  return (CHAPTER_DATA[chapter] || CHAPTER_DATA[1]).date;
}

// ============================================================================
// 组件实现
// ============================================================================

/**
 * 章节过渡组件
 * 
 * 功能：
 * 1. 全屏覆盖，展示章节信息
 * 2. 淡入淡出动画
 * 3. 自动或手动完成过渡
 */
export function ChapterTransition({
  chapter,
  title,
  timeAnchor,
  backgroundImage,
  integrity,
  hasKeyFlags = false,
  onComplete,
  autoComplete = true,
  duration = 2000,
}: ChapterTransitionProps) {
  const [isVisible, setIsVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  // 双触发守卫：自动完成与点击跳过可能叠加触发 onComplete；
  // 用 ref 而非 state（state 闭包在自动完成的定时器中可能过期）
  const exitingRef = useRef(false);
  // 退场定时器：卸载时清理，避免组件销毁后仍回调 onComplete
  const completeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const chapterData = CHAPTER_DATA[chapter] || CHAPTER_DATA[1];
  // P4 状态化转场：传入廉洁值时按档选过渡叙事句（阈值与 stageMonologue 同口径）
  const transitionTier =
    integrity !== undefined ? selectIntegrityTier(integrity, hasKeyFlags) : undefined;
  const transitionText = transitionTier
    ? chapterData.transitions[transitionTier].text
    : undefined;
  // 有叙事句时按字数延长停留（约 15 字/秒），避免没读完就自动切走；点击/回车仍可随时跳过
  const effectiveDuration = transitionText
    ? Math.max(duration, 2600 + transitionText.length * 65)
    : duration;

  useEffect(() => {
    // 入场动画
    const enterTimer = setTimeout(() => {
      setIsVisible(true);
    }, 100);

    // 自动完成
    let exitTimer: ReturnType<typeof setTimeout>;
    if (autoComplete) {
      exitTimer = setTimeout(() => {
        handleComplete();
      }, effectiveDuration);
    }

    return () => {
      clearTimeout(enterTimer);
      if (exitTimer) clearTimeout(exitTimer);
      if (completeTimerRef.current) clearTimeout(completeTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoComplete, effectiveDuration]);

  const handleComplete = () => {
    if (exitingRef.current) return; // 已进入退场流程，忽略重复触发
    exitingRef.current = true;
    setIsExiting(true);
    completeTimerRef.current = setTimeout(() => {
      onComplete?.();
    }, 500); // 等待退场动画完成
  };

  // 点击跳过
  const handleClick = () => {
    if (!isExiting) {
      handleComplete();
    }
  };

  // 有场景图时：图上叠压暗色渐变，保证标题文字可读
  const bgStyle: React.CSSProperties | undefined = backgroundImage
    ? {
        backgroundImage: `linear-gradient(rgba(20, 24, 28, 0.55), rgba(20, 24, 28, 0.65)), url(${backgroundImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }
    : undefined;

  return (
    <div
      className={`chapter-transition ${backgroundImage ? 'chapter-transition--has-image' : ''} ${isVisible ? 'chapter-transition--visible' : ''} ${isExiting ? 'chapter-transition--exiting' : ''}`}
      data-chapter={chapter}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      aria-label={`进入${chapterData.title}：${chapterData.subtitle}`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          handleComplete();
        }
      }}
    >
      {/* 背景装饰（模块3：支持章节场景图） */}
      <div className="chapter-transition__bg" style={bgStyle} aria-hidden="true" />

      {/* 内容 */}
      <div className="chapter-transition__content">
        {/* 章节号 */}
        <span className="chapter-transition__number">
          {chapterData.title}
        </span>

        {/* 分隔线 */}
        <div className="chapter-transition__divider" aria-hidden="true" />

        {/* 章节标题 */}
        <h1 className="chapter-transition__title">
          {title || chapterData.subtitle}
        </h1>

        {/* 时间锚点 */}
        <p className="chapter-transition__date">
          {timeAnchor || chapterData.date}
        </p>

        {/* P4 状态化铺垫：按廉洁值/关键标志分档的过渡叙事句（严肃克制，不剧透结局） */}
        {transitionText && (
          <p className="chapter-transition__narrative" data-tier={transitionTier}>
            {transitionText}
          </p>
        )}

        {/* 提示 */}
        <p className="chapter-transition__hint">
          点击继续
        </p>
      </div>

      {/* 进度指示 */}
      <div className="chapter-transition__progress" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((ch) => (
          <span
            key={ch}
            className={`chapter-transition__dot ${ch === chapter ? 'chapter-transition__dot--active' : ''} ${ch < chapter ? 'chapter-transition__dot--completed' : ''}`}
          />
        ))}
      </div>
    </div>
  );
}

// ============================================================================
// 章节过渡管理器
// ============================================================================

export interface ChapterTransitionManagerProps {
  /** 当前章节 */
  currentChapter: number;
  /** 是否显示过渡 */
  showTransition: boolean;
  /** 过渡完成回调 */
  onTransitionComplete: () => void;
  /** 子组件 */
  children: React.ReactNode;
}

/**
 * 章节过渡管理器
 * 
 * 管理章节切换时的过渡动画
 */
export function ChapterTransitionManager({
  currentChapter,
  showTransition,
  onTransitionComplete,
  children,
}: ChapterTransitionManagerProps) {
  if (showTransition) {
    return (
      <ChapterTransition
        chapter={currentChapter}
        title={CHAPTER_DATA[currentChapter]?.subtitle || ''}
        onComplete={onTransitionComplete}
      />
    );
  }

  return <>{children}</>;
}

export default ChapterTransition;
