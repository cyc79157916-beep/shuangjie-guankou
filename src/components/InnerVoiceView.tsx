// src/components/InnerVoiceView.tsx
// NPC 内心戏展示（模块6，三周目解锁，设计《周目系统与成就系统-修订版》§1）。
//
// 以「内心气泡」形式呈现 NPC 表面行为（surfaceBehavior）与真实想法（content）的对比，
// 教育点：理解围猎手段与人性弱点。
//
// 红线（美术 §1.4 默认不染色）：中性气泡样式（虚线边框区隔于 StageMonologue 的
// 实线左边框），不按 NPC 染色、不娱乐化。
import { StoryVoice } from '../audio/StoryVoice';
import { innerVoiceId } from '../audio/voiceCatalog';
import type { InnerVoiceData } from '../presentation/types';

export interface InnerVoiceViewProps {
  /** 内心戏投影数据（由 renderAdapter 经 getInnerVoicesForCP 投影，本组件不判定解锁） */
  innerVoice: InnerVoiceData;
}

export function InnerVoiceView({ innerVoice }: InnerVoiceViewProps) {
  const clipId = innerVoiceId(innerVoice.content);
  return (
    <aside className="inner-voice" role="note" aria-label={`${innerVoice.npc}的内心戏`}>
      <header className="inner-voice__header">
        <span className="inner-voice__npc">{innerVoice.npc} · 内心戏</span>
        <span className="inner-voice__scene">{innerVoice.sceneTitle}</span>
      </header>
      <p className="inner-voice__surface">
        <span className="inner-voice__label">表面上：</span>
        {innerVoice.surfaceBehavior}
      </p>
      <p className="inner-voice__truth">
        <span className="inner-voice__label">实际上：</span>
        {innerVoice.content}
      </p>
      {clipId && <StoryVoice clipId={clipId} label={`播放${innerVoice.npc}的内心戏`} />}
    </aside>
  );
}
