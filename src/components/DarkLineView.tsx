// src/components/DarkLineView.tsx
// 暗线片段展示（模块6，设计《周目系统与成就系统-修订版》§1）。
//
// 用途：
//   - 二周目章末「本章暗线回顾」（ResultPage 阶段小结 / 终局结局页）；
//   - D6 酒驾执法记录（unlockPlaythrough=1）酒驾置位当场的弹层展示（ChapterPage）。
//
// 红线（美术 §1.4 默认不染色）：视角仅经 data-perspective 透出供调试/可访问性，
// CSS 不据此着色；中性卡片 + 细左边框，与 StageMonologue 同款克制基调。
import type { DarkLine } from '../core/types';

/** 视角标签映射（纯展示文案，不进内容层） */
const PERSPECTIVE_LABELS: Record<DarkLine['perspective'], string> = {
  organization: '组织视角',
  wife: '妻子视角',
  qianfang: '钱芳视角',
  zhangwei: '张伟视角',
};

export interface DarkLineViewProps {
  /** 暗线内容（只读展示字段；触发判定在 core/darklines.ts，本组件不判定） */
  darkline: Pick<DarkLine, 'title' | 'perspective' | 'scene' | 'content'>;
}

export function DarkLineView({ darkline }: DarkLineViewProps) {
  return (
    <aside
      className="darkline-view"
      role="note"
      aria-label="暗线片段"
      data-perspective={darkline.perspective}
    >
      <header className="darkline-view__header">
        <span className="darkline-view__perspective">
          {PERSPECTIVE_LABELS[darkline.perspective]}
        </span>
        <span className="darkline-view__title">{darkline.title}</span>
      </header>
      <p className="darkline-view__scene">{darkline.scene}</p>
      <p className="darkline-view__content">{darkline.content}</p>
    </aside>
  );
}
