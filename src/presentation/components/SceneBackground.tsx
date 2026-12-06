/**
 * SceneBackground.tsx —— 场景背景组件
 *
 * 第二期图画+微动效方案：渲染场景背景 + 氛围动效。
 *
 * 渲染优先级（自上而下覆盖）：
 *   1. 底色/渐变（最底层，永远存在，作为加载中与失败兜底）
 *   2. AI 生成背景图（加载成功后淡入，并隐藏 CSS 模拟层，避免双重渲染）
 *   3. CSS 模拟层（仅当无图或图加载失败时显示，作为降级方案）
 *   4. 氛围动效层
 *   5. 内容层（children）
 *
 * 可访问性：尊重 prefers-reduced-motion，并通过媒体监听响应系统设置变更。
 */

import { useEffect, useState } from 'react';
import type { SceneVisual } from '../scenes';

// ============================================================================
// 类型定义
// ============================================================================

export interface SceneBackgroundProps {
  /** 场景配置 */
  scene: SceneVisual;
  /** 关键帧覆盖图（2026-09-14 试点：CP 内逐拍图片，优先于场景底图） */
  imageOverride?: string;
  /** 是否启用动效（尊重prefers-reduced-motion） */
  enableAnimation?: boolean;
  /** 子组件（叙事内容） */
  children?: React.ReactNode;
}

// ============================================================================
// Hooks
// ============================================================================

/**
 * 监听系统「减少动效」偏好（含运行时变更）。
 * 初始值在挂载时读取，避免 SSR / 首帧闪烁问题。
 */
function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

// ============================================================================
// 组件实现
// ============================================================================

/**
 * 场景背景组件
 */
export function SceneBackground({
  scene,
  imageOverride,
  enableAnimation = true,
  children,
}: SceneBackgroundProps) {
  // 有效图片：关键帧覆盖图优先，其次场景底图
  const effectiveImage = imageOverride ?? scene.backgroundImage;

  // 双层交叉淡化：current 为当前展示图，previous 在切换期间垫在下方；
  // 新图预加载完成后再切换，避免"闪到底色"的断裂感
  const [current, setCurrent] = useState<string | undefined>(undefined);
  const [previous, setPrevious] = useState<string | null>(null);
  const [initialFailed, setInitialFailed] = useState(false);

  useEffect(() => {
    if (effectiveImage === current) return;
    if (!effectiveImage) {
      setCurrent(undefined);
      setInitialFailed(false);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      setPrevious(current ?? null);
      setCurrent(effectiveImage);
      setInitialFailed(false);
      // 旧层在新图淡入后卸载（时长对齐 CSS 淡入动画）
      setTimeout(() => {
        if (!cancelled) setPrevious(null);
      }, 600);
    };
    img.onerror = () => {
      if (cancelled) return;
      // 关键帧加载失败：静默回退到当前图/场景底图，不打断游玩
      if (!current) setInitialFailed(true);
    };
    img.src = effectiveImage;
    return () => {
      cancelled = true;
      img.onload = null;
      img.onerror = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveImage]);

  // 检查是否减少动效（含系统设置运行时变更）
  const prefersReducedMotion = usePrefersReducedMotion();
  const shouldAnimate = enableAnimation && !prefersReducedMotion;

  // 是否存在可用的真实背景图（加载失败且无任何图时走降级）
  const hasRealImage = !!current && !initialFailed;

  // 构建背景样式（底色 + 渐变，永远兜底）
  const backgroundStyle: React.CSSProperties = {
    backgroundColor: scene.backgroundColor,
    backgroundImage: scene.backgroundGradient,
  };

  return (
    <div
      className={`scene-background${hasRealImage ? '' : ' scene-background--no-image'}`}
      data-scene={scene.sceneId}
      data-ambient={scene.ambientAnimation}
      data-animate={shouldAnimate}
      style={backgroundStyle}
    >
      {/* 背景图层：真实图双层交叉淡化（关键帧切换/场景切换共用） */}
      {previous && (
        <div
          className="scene-background__image scene-background__image--previous"
          style={{ backgroundImage: `url(${previous})`, opacity: 1 }}
          aria-hidden="true"
        />
      )}
      {current && (
        <div
          key={current}
          className="scene-background__image scene-background__image--current"
          style={{ backgroundImage: `url(${current})` }}
          aria-hidden="true"
        />
      )}

      {/* CSS 模拟层：仅在没有真实图可用时渲染（降级方案），避免与 AI 图双重渲染 */}
      {!hasRealImage && (
        <div className="scene-background__simulation" aria-hidden="true">
          {scene.sceneId === 'office-ch1' && (
            <div className="scene-sim-office">
              <div className="sim-desk" />
              <div className="sim-gifts" />
              <div className="sim-window" />
            </div>
          )}
          {scene.sceneId === 'mid-autumn' && (
            <div className="scene-sim-mid-autumn">
              <div className="sim-table" />
              <div className="sim-mooncake" />
              <div className="sim-lantern" />
            </div>
          )}
          {scene.sceneId === 'car-drunk' && (
            <div className="scene-sim-car-drunk">
              <div className="sim-steering" />
              <div className="sim-dashboard" />
              <div className="sim-police-lights" />
            </div>
          )}
        </div>
      )}

      {/* 离线包防呆提示（2026-09-18）：file:// 直开且图片 404 时，大概率是
          在压缩软件里直接双击 index.html（assets/ 未一并解压），给出明确指引 */}
      {initialFailed && window.location.protocol === 'file:' && (
        <p className="scene-background__asset-hint" role="alert">
          图片资源未能加载：请先将压缩包<b>完整解压</b>，再打开解压后文件夹里的
          index.html（不要在压缩软件里直接双击打开）。
        </p>
      )}

      {/* 氛围动效层 */}
      {shouldAnimate && scene.ambientAnimation !== 'none' && (
        <div
          className={`scene-background__ambient scene-background__ambient--${scene.ambientAnimation}`}
          aria-hidden="true"
        />
      )}

      {/* 内容层 */}
      <div className="scene-background__content">
        {children}
      </div>
    </div>
  );
}

// ============================================================================
// 场景过渡包装器
// ============================================================================

export interface SceneTransitionProps {
  /** 当前场景ID */
  sceneId: string;
  /** 子组件 */
  children: React.ReactNode;
}

/**
 * 场景过渡包装器
 *
 * 场景切换时添加淡入淡出效果。
 * 注：使用 rAF 双帧触发，确保过渡类名变化被浏览器合成器捕获，
 * 比固定 setTimeout(50) 更可靠（低端机上 50ms 可能落在掉帧窗口内）。
 */
export function SceneTransition({ sceneId, children }: SceneTransitionProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // 场景切换时重置可见性
    setIsVisible(false);

    // 双 rAF：等浏览器完成一帧布局后再添加可见类，稳定触发过渡
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setIsVisible(true));
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [sceneId]);

  return (
    <div
      className={`scene-transition ${isVisible ? 'scene-transition--visible' : ''}`}
      data-scene={sceneId}
    >
      {children}
    </div>
  );
}

export default SceneBackground;
