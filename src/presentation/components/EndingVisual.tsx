/**
 * EndingVisual.tsx —— 结局视觉组件
 * 
 * 第二期图画+微动效方案：六结局视觉化呈现
 * 每个结局有独特的视觉主题和动画
 */

import { useEffect, useState } from 'react';
import type { EndingId } from '../../core/types';

// ============================================================================
// 类型定义
// ============================================================================

export interface EndingVisualProps {
  /** 结局ID */
  endingId: EndingId;
  /** 结局标题（可选；结局页已有主标题时可省略，避免重复渲染） */
  title?: string;
  /** 结局描述（可选） */
  description?: string;
  /** 是否显示动画 */
  animate?: boolean;
}

/** 结局插画根（配合 vite base './'，与 scenes.ts 同源口径） */
const ENDING_ASSET_BASE = import.meta.env.BASE_URL;

/** 按结局 id 选图：public/assets/endings/e1~e6-ai.svg */
export function endingImageSrc(endingId: EndingId): string {
  return `${ENDING_ASSET_BASE}assets/endings/${endingId.toLowerCase()}-ai.svg`;
}

// ============================================================================
// 结局配置
// ============================================================================

interface EndingConfig {
  id: EndingId;
  color: string;
  bgColor: string;
  icon: string;
  animation: 'fade' | 'slide' | 'scale' | 'dramatic';
}

const ENDING_CONFIGS: Record<EndingId, EndingConfig> = {
  E1: {
    id: 'E1',
    color: '#1B7340',
    bgColor: '#E8F5E9',
    icon: '✓',
    animation: 'fade',
  },
  E2: {
    id: 'E2',
    color: '#8B6914',
    bgColor: '#FFF8E1',
    icon: '⚠',
    animation: 'fade',
  },
  E3: {
    id: 'E3',
    color: '#B5451B',
    bgColor: '#FBE9E7',
    icon: '!',
    animation: 'slide',
  },
  E4: {
    id: 'E4',
    color: '#9B1B1B',
    bgColor: '#FFEBEE',
    icon: '✗',
    animation: 'slide',
  },
  E5: {
    id: 'E5',
    color: '#7A0E0E',
    bgColor: '#EFEBE9',
    icon: '⚖',
    animation: 'scale',
  },
  E6: {
    id: 'E6',
    color: '#2C2C2C',
    bgColor: '#E0E0E0',
    icon: '🔒',
    animation: 'dramatic',
  },
};

// ============================================================================
// 组件实现
// ============================================================================

/**
 * 结局视觉组件
 * 
 * 功能：
 * 1. 根据结局ID显示对应视觉主题
 * 2. 入场动画
 * 3. 结局图标和色彩
 */
export function EndingVisual({
  endingId,
  title,
  description,
  animate = true,
}: EndingVisualProps) {
  const [isVisible, setIsVisible] = useState(!animate);
  const config = ENDING_CONFIGS[endingId];

  useEffect(() => {
    if (animate) {
      const timer = setTimeout(() => {
        setIsVisible(true);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [animate]);

  return (
    <div
      className={`ending-visual ending-visual--${endingId.toLowerCase()} ${isVisible ? 'ending-visual--visible' : ''}`}
      data-ending={endingId}
      data-animation={config.animation}
      style={{
        '--ending-color': config.color,
        '--ending-bg-color': config.bgColor,
      } as React.CSSProperties}
    >
      {/* 背景装饰 */}
      <div className="ending-visual__bg" aria-hidden="true" />

      {/* 结局插画（public/assets/endings/e1~e6-ai.svg，按结局 id 选图） */}
      <img
        className="ending-visual__image"
        src={endingImageSrc(endingId)}
        alt={title ? `${title} 结局插画` : `结局 ${endingId} 插画`}
      />

      {/* 结局图标 */}
      <div className="ending-visual__icon" aria-hidden="true">
        <span className="ending-visual__icon-symbol">{config.icon}</span>
      </div>

      {/* 结局内容（标题/描述可选，省略时仅渲染视觉层） */}
      {(title || description) && (
        <div className="ending-visual__content">
          {title && <h2 className="ending-visual__title">{title}</h2>}
          {description && <p className="ending-visual__description">{description}</p>}
        </div>
      )}

      {/* 装饰线条 */}
      <div className="ending-visual__decoration" aria-hidden="true">
        <span className="ending-visual__line" />
        <span className="ending-visual__line" />
        <span className="ending-visual__line" />
      </div>
    </div>
  );
}

// ============================================================================
// 结局全屏覆盖
// ============================================================================

export interface EndingOverlayProps {
  /** 结局ID */
  endingId: EndingId;
  /** 是否显示 */
  visible: boolean;
  /** 关闭回调 */
  onClose?: () => void;
  /** 子组件 */
  children?: React.ReactNode;
}

/**
 * 结局全屏覆盖组件
 * 
 * 用于结局揭示时的全屏视觉呈现
 */
export function EndingOverlay({
  endingId,
  visible,
  onClose,
  children,
}: EndingOverlayProps) {
  const [isAnimating, setIsAnimating] = useState(false);
  const config = ENDING_CONFIGS[endingId];

  useEffect(() => {
    if (visible) {
      setIsAnimating(true);
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      className={`ending-overlay ending-overlay--${endingId.toLowerCase()} ${isAnimating ? 'ending-overlay--visible' : ''}`}
      style={{
        '--ending-color': config.color,
        '--ending-bg-color': config.bgColor,
      } as React.CSSProperties}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ending-title"
    >
      {/* 背景 */}
      <div className="ending-overlay__bg" aria-hidden="true" />

      {/* 内容 */}
      <div className="ending-overlay__content">
        {children}
      </div>

      {/* 关闭按钮 */}
      {onClose && (
        <button
          type="button"
          className="ending-overlay__close"
          onClick={onClose}
          aria-label="关闭"
        >
          ×
        </button>
      )}
    </div>
  );
}

// ============================================================================
// 结局徽章
// ============================================================================

export interface EndingBadgeProps {
  /** 结局ID */
  endingId: EndingId;
  /** 尺寸 */
  size?: 'small' | 'medium' | 'large';
  /** 是否显示标签 */
  showLabel?: boolean;
}

/**
 * 结局徽章组件
 * 
 * 用于在UI中显示结局标识
 */
export function EndingBadge({
  endingId,
  size = 'medium',
  showLabel = true,
}: EndingBadgeProps) {
  const config = ENDING_CONFIGS[endingId];

  const sizeMap = {
    small: 24,
    medium: 40,
    large: 64,
  };

  const dimension = sizeMap[size];

  return (
    <div
      className={`ending-badge ending-badge--${size}`}
      data-ending={endingId}
      style={{
        '--ending-color': config.color,
        width: dimension,
        height: dimension,
      } as React.CSSProperties}
    >
      <span className="ending-badge__icon" style={{ fontSize: dimension * 0.5 }}>
        {config.icon}
      </span>
      {showLabel && (
        <span className="ending-badge__label">{endingId}</span>
      )}
    </div>
  );
}

export default EndingVisual;
