// src/presentation/StageMonologue.tsx
// StageMonologue（P1-3，设计 §5.2「阶段性反馈 / 内心警钟」）。
// 纯展示组件：渲染当前廉洁值对应档位的李明远第一人称内心独白。
//
// 红线（美术 §1.4 + revealType=false 默认不染色）：
//   不按档位染色（clean/flawed/risk 共用中性样式）、不娱乐化、不剧透结局。
//   仅以中性底色 + 细左边框 + 衬线斜体做阅读层区隔（见 presentation.css）。
//   档位仅经 data-tier 透出，供调试 / 可访问性，CSS 不据此着色。
import type { StageMonologueTier } from '../core/types';
import { StoryVoice } from '../audio/StoryVoice';

export interface StageMonologueProps {
  tier: StageMonologueTier;
  text: string;
  voiceClipId?: string;
}

export function StageMonologue({ tier, text, voiceClipId }: StageMonologueProps) {
  return (
    <aside className="stage-monologue" role="note" aria-label="阶段内心独白" data-tier={tier}>
      <span className="stage-monologue__label" aria-hidden="true">
        内心独白
      </span>
      <p className="stage-monologue__text">{text}</p>
      {voiceClipId && <StoryVoice clipId={voiceClipId} label="播放李明远独白" />}
    </aside>
  );
}

