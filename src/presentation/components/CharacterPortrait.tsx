/**
 * CharacterPortrait.tsx —— 角色头像组件
 * 
 * 第二期图画+微动效方案：渲染角色头像与表情变化
 * 支持表情状态切换动画
 */

import { useEffect, useState } from 'react';
import type { CharacterVisual, ExpressionState } from '../scenes';
import { getCharacterExpression } from '../scenes';

// ============================================================================
// 类型定义
// ============================================================================

export interface CharacterPortraitProps {
  /** 角色配置 */
  character: CharacterVisual;
  /** 当前表情状态 */
  expression: ExpressionState;
  /** 头像尺寸 */
  size?: 'small' | 'medium' | 'large' | 'cinematic';
  /** 是否显示名称标签 */
  showName?: boolean;
  /** 自定义类名 */
  className?: string;
}

// ============================================================================
// 尺寸映射
// ============================================================================

const SIZE_MAP = {
  small: 48,
  medium: 80,
  large: 120,
  cinematic: 240, // 2026-09-14 电影化场景模式：视觉小说式半身像
};

// ============================================================================
// 组件实现
// ============================================================================

/**
 * 角色头像组件
 * 
 * 功能：
 * 1. 显示角色头像（SVG）
 * 2. 表情状态切换动画
 * 3. 可选名称标签
 */
export function CharacterPortrait({
  character,
  expression,
  size = 'medium',
  showName = false,
  className = '',
}: CharacterPortraitProps) {
  const [currentExpression, setCurrentExpression] = useState(expression);
  const [isTransitioning, setIsTransitioning] = useState(false);

  // 表情变化时触发过渡动画
  useEffect(() => {
    if (expression !== currentExpression) {
      setIsTransitioning(true);
      
      const timer = setTimeout(() => {
        setCurrentExpression(expression);
        setIsTransitioning(false);
      }, 150); // 半过渡时间

      return () => clearTimeout(timer);
    }
  }, [expression, currentExpression]);

  const expressionPath = getCharacterExpression(character.characterId, currentExpression);
  const dimension = SIZE_MAP[size];

  return (
    <div
      className={`character-portrait character-portrait--${size} ${className}`}
      data-character={character.characterId}
      data-expression={currentExpression}
      style={{ '--character-color': character.colorAnchor } as React.CSSProperties}
    >
      {/* 头像容器 */}
      <div
        className={`character-portrait__avatar ${isTransitioning ? 'character-portrait__avatar--transitioning' : ''}`}
        style={{ width: dimension, height: dimension }}
      >
        {expressionPath ? (
          <img
            src={expressionPath}
            alt={`${character.name} - ${currentExpression}`}
            className="character-portrait__image"
            width={dimension}
            height={dimension}
            loading="lazy"
          />
        ) : (
          /* 占位符：首字母 */
          <div
            className="character-portrait__placeholder"
            style={{
              width: dimension,
              height: dimension,
              backgroundColor: character.colorAnchor,
              fontSize: dimension * 0.4,
            }}
          >
            {character.name.charAt(0)}
          </div>
        )}
      </div>

      {/* 名称标签 */}
      {showName && (
        <span className="character-portrait__name">
          {character.name}
        </span>
      )}
    </div>
  );
}

// ============================================================================
// 角色对话指示器
// ============================================================================

export interface CharacterSpeakerProps {
  /** 角色配置 */
  character: CharacterVisual;
  /** 当前表情 */
  expression?: ExpressionState;
  /** 是否正在说话 */
  isSpeaking?: boolean;
}

/**
 * 角色对话指示器
 * 
 * 在叙事文本中标识当前说话角色
 */
export function CharacterSpeaker({
  character,
  expression = 'neutral',
  isSpeaking = false,
}: CharacterSpeakerProps) {
  return (
    <div
      className={`character-speaker ${isSpeaking ? 'character-speaker--speaking' : ''}`}
      data-character={character.characterId}
    >
      <CharacterPortrait
        character={character}
        expression={expression}
        size="small"
        showName={true}
      />
      {isSpeaking && (
        <span className="character-speaker__indicator" aria-hidden="true">
          ▶
        </span>
      )}
    </div>
  );
}

export default CharacterPortrait;
