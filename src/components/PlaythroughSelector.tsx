// src/components/PlaythroughSelector.tsx
// 周目状态卡（模块6，挂载于首页）。
//
// 职责：
//   - 展示当前周目（第X周目）+ 周目描述 + 已解锁内容（暗线片段/NPC内心戏/辅助模式）；
//   - 辅助模式入口：E4/E5/E6 失败 ≥2 次解锁（core/playthrough.canEnableAssistMode），
//     玩家手动开启后写入 playthroughStore，选项将标注风险档（OptionCard.showTier）。
//
// 边界：周目只进不退（通关终局自动推进，见 playthroughStore.completeCurrentPlaythrough），
// 本组件不提供回退选择；描述/解锁文案均来自 core/playthrough（单一事实来源）。
import { useState } from 'react';
import type { PlaythroughState } from '../core/types';
import {
  enableAssistMode,
  getPlaythroughDescription,
  getPlaythroughUnlocks,
} from '../core/playthrough';
import {
  assistModeAvailable,
  loadPlaythroughState,
  savePlaythroughState,
} from '../utils/playthroughStore';

/** 周目中文名（current: 1|2|3，类型收窄保证索引安全） */
const PLAYTHROUGH_NAMES = ['一', '二', '三'] as const;

export function PlaythroughSelector() {
  const [pt, setPt] = useState<PlaythroughState>(() => loadPlaythroughState());
  // 辅助模式可开启性由结局历史决定（本组件挂载时快照；开启动作会同步刷新 pt）
  const [assistAvailable] = useState(() => assistModeAvailable());

  const unlocks = getPlaythroughUnlocks(pt);

  const handleEnableAssist = () => {
    const next = enableAssistMode(pt);
    savePlaythroughState(next);
    setPt(next);
  };

  return (
    <section className="playthrough-selector" aria-label="周目状态">
      <div className="playthrough-selector__header">
        <span className="playthrough-selector__badge">
          第{PLAYTHROUGH_NAMES[pt.current - 1]}周目
        </span>
        {pt.assistMode && (
          <span className="playthrough-selector__assist-badge">辅助模式已开启</span>
        )}
      </div>

      <p className="playthrough-selector__desc">{getPlaythroughDescription(pt)}</p>

      {unlocks.length > 0 && (
        <ul className="playthrough-selector__unlocks" aria-label="已解锁内容">
          {unlocks.map((u) => (
            <li key={u} className="playthrough-selector__unlock">
              {u}
            </li>
          ))}
        </ul>
      )}

      {!pt.assistMode && assistAvailable && (
        <button
          type="button"
          className="btn-secondary playthrough-selector__assist-btn"
          onClick={handleEnableAssist}
        >
          开启辅助模式（选项将标注风险）
        </button>
      )}
      {!pt.assistMode && !assistAvailable && pt.current < 3 && (
        <p className="playthrough-selector__hint">通关终局后进入下一周目，解锁更多视角</p>
      )}
    </section>
  );
}
