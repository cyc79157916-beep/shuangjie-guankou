// src/presentation/OptionCard.tsx
// OptionCard（S3.2 §3.3）：消费 OptionCardData + onSelect。
// 视觉呈现（S3.5）：卡片/悬停/焦点、📖N tooltip、锁定态（不渲染序号，2026-09-24 起）。
// 默认中性（不按 type 染色），符合 D1 裁定 default=OFF；区分版经 .reveal-type 开关（默认不挂）。
// 剧透红线（2026-09-13 试玩反馈拍板）：「✓ 合规项」角标与风险档徽章均直接暴露安全答案，
// 统一收敛到辅助模式开关（showTier = playthrough.assistMode）之下，一周目零提示。
import type { OptionCardData } from './types';

/** 锁卡恒定微文案（美术常量，不进 ViewModel；tone 已拍板维持，美术 S3.1 §9 #3） */
const LOCK_MICROCOPY = '此刻已无法回头';

/** 法规角标 v1 通用回退提示（规格 §8.1） */
const REG_TIP_FALLBACK = '本选项关联党纪法规，详见终局回顾';

/** 辅助模式风险档文字徽章（模块6）：仅文字标注，不染色（美术 §1.4） */
const TIER_BADGE_LABELS: Record<OptionCardData['type'], string> = {
  green: '稳妥',
  yellow: '斟酌',
  orange: '高危',
};

export interface OptionCardProps extends OptionCardData {
  onSelect: (id: string) => void;
}

export function OptionCard({
  id,
  type,
  text,
  locked,
  lockedReason,
  alwaysAvailable,
  onSelect,
  regulationRefs,
  showTier,
}: OptionCardProps) {
  const hasReg = !!regulationRefs && regulationRefs.length > 0;
  const tipId = `${id}-reg-tip`;
  return (
    <button
      type="button"
      className="option-card"
      aria-disabled={locked}
      aria-label={text}
      aria-describedby={hasReg ? tipId : undefined}
      data-type={type}
      data-locked={locked}
      data-always-available={alwaysAvailable}
      data-regulation-refs={regulationRefs?.join(',')}
      onClick={() => {
        if (!locked) onSelect(id);
      }}
    >
      <span className="option-card__text">{text}</span>
      {locked && (
        <span className="option-card__lock">
          <span className="option-card__lock-micro">{LOCK_MICROCOPY}</span>
          {lockedReason && <span className="option-card__lock-reason">{lockedReason}</span>}
        </span>
      )}
      {/* 保底角标「合规项」直接暴露安全答案（试玩反馈①），仅辅助模式渲染（与风险档徽章同一开关） */}
      {showTier && alwaysAvailable && (
        <span className="option-card__safe">
          <span aria-hidden="true">✓ </span>合规项
        </span>
      )}
      {/* 模块6：辅助模式风险标注（文字徽章，不染色） */}
      {showTier && (
        <span className="option-card__tier-badge" data-tier={type}>
          风险：{TIER_BADGE_LABELS[type]}
        </span>
      )}
      {hasReg && (
        <span className="option-card__regulation" title={REG_TIP_FALLBACK}>
          📖{regulationRefs!.length}
          <span role="tooltip" id={tipId} className="option-card__regulation-tip">
            {REG_TIP_FALLBACK}
          </span>
        </span>
      )}
    </button>
  );
}
