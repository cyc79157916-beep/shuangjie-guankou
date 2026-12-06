// src/presentation/DrunkDrivingTransition.tsx
// P1-1 酒驾即时反馈视觉转场（设计 §5.1 / §4.3 / 美术 §1.4）。
//
// 触发语义：CP4-4 选 B（置 drunkDriving）确认后，由组合根（App.tsx）经
// isDrunkDrivingTriggered 判定「酒驾标志首次置位」并挂载本组件。
// 本组件只负责「切黑→醉驾报告」的视觉呈现与可访问性播报，不读取/不修改任何
// 引擎判定逻辑（endingJudge 已处理 drunkDriving→E6，与此组件解耦）。
//
// 视觉基调：中性暗色黑屏过渡（守美术圣经 §1.4 默认不染色、不娱乐化），
// 一张「醉驾报告 / 调查通知」风格公文卡片 + 白色文字；不渲染任何娱乐化元素。
//
// 警笛由 ChapterPage 在选择成功后触发，避免弹层重挂载重复播放。
import { useEffect, useRef } from 'react';

/**
 * 酒驾转场触发判定（纯函数，可单测）。
 * 仅在「酒驾标志由 false 变为 true」的瞬间返回 true（保证转场只触发一次）。
 * @param prevDrunk 选择前的 drunkDriving 标志
 * @param nextDrunk 选择后的 drunkDriving 标志
 */
export function isDrunkDrivingTriggered(prevDrunk: boolean, nextDrunk: boolean): boolean {
  return !prevDrunk && nextDrunk;
}

/** 醉驾报告卡片数据（设计 §5.1 指定数值；纯表现层脚本，非 content/*.json） */
export interface DrunkDrivingReport {
  title: string;
  time: string;
  bac: string;
  conclusion: string;
  disposition: string;
  dismissLabel: string;
}

const DEFAULT_REPORT: DrunkDrivingReport = {
  title: '涉嫌危险驾驶 · 调查通知',
  time: '10月3日 01:12',
  bac: '128 mg/100ml',
  conclusion: '达到醉酒驾驶标准，依法调查处理。',
  disposition: '是否构罪及如何处理，须结合驾驶情节和证据依法认定；不能仅凭128毫克的检测值断定必然判刑。',
  dismissLabel: '继续',
};

export interface DrunkDrivingTransitionProps {
  /** 是否激活（由 App.tsx 在酒驾标志首次置位时置 true） */
  active: boolean;
  /** 关闭转场、继续后续剧情 */
  onDismiss: () => void;
  /** 报告文案（可选覆盖，默认取设计 §5.1 指定脚本） */
  report?: Partial<DrunkDrivingReport>;
}

export function DrunkDrivingTransition({ active, onDismiss, report }: DrunkDrivingTransitionProps) {
  const r: DrunkDrivingReport = { ...DEFAULT_REPORT, ...report };
  const dismissRef = useRef<HTMLButtonElement>(null);

  // 激活时自动聚焦关闭按钮（键盘可达）。
  useEffect(() => {
    if (!active) return;
    dismissRef.current?.focus();
  }, [active]);

  if (!active) return null;

  return (
    <div
      className="drunk-driving-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-live="assertive"
      aria-labelledby="drunk-driving-title"
      aria-describedby="drunk-driving-body"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onDismiss();
        }
      }}
    >
      <div className="drunk-driving-overlay__card">
        <p className="drunk-driving-overlay__kicker">调查通知</p>
        <h2 id="drunk-driving-title" className="drunk-driving-overlay__title">
          {r.title}
        </h2>
        <dl id="drunk-driving-body" className="drunk-driving-overlay__body">
          <div className="drunk-driving-overlay__row">
            <dt>时间</dt>
            <dd className="drunk-driving-overlay__mono">{r.time}</dd>
          </div>
          <div className="drunk-driving-overlay__row">
            <dt>血液酒精含量</dt>
            <dd className="drunk-driving-overlay__mono">{r.bac}</dd>
          </div>
          <div className="drunk-driving-overlay__row">
            <dt>结论</dt>
            <dd>{r.conclusion}</dd>
          </div>
          <div className="drunk-driving-overlay__row">
            <dt>处置</dt>
            <dd>{r.disposition}</dd>
          </div>
        </dl>
        <button
          ref={dismissRef}
          type="button"
          className="drunk-driving-overlay__dismiss"
          onClick={onDismiss}
        >
          {r.dismissLabel}
        </button>
      </div>
    </div>
  );
}
