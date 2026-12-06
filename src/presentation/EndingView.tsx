// src/presentation/EndingView.tsx
// EndingView（S3.2 §3.4 / S4）：终局视图。消费 EndingSummary 渲染结局与关键选择回顾。
//
// 区分版着色（休眠开关）：
//   - 默认 revealType=false → section 不挂 .reveal-type → 选项/结局统一中性，不染色
//     （守美术圣经 §1.4 + 文策渊裁定 default=OFF）。
//   - 仅当 revealType=true（结局界面/调试 ?reveal=type / 可访问性场景）时，section 挂
//     .reveal-type，此时 .ending-view__choice[data-type=...] 按三档着色（presentation.css）。
//   - 各 .ending-view__choice 始终携带 data-type（由选项 type 字段提供），
//     但仅在 .reveal-type 挂载时 CSS 才对其生效——满足「接通开关能力，默认不启用」。
//
// P1-2 结局总结四板块（设计 §5.3 + 美术 §4.4）：风险曲线 / 因果链 / 法规对照 / 反思与重来。
// 新增板块一律使用中性令牌或规范强调色（品牌蓝/党建红），不引入运行时三档语义染色，
// 故 revealType=false 默认行为完全不变（不染色）。
//
// 结局解释增强（2026-09-13 试玩反馈「完全没看出来是哪里出现了问题」）：
//   ① 判定理由板块：judgeEnding 的 reason/baseTier/adjustments 结构化投影，
//      逐条列出「触发 X → 封顶 E4 / 加重一档 / 一票否决」；
//   ② 因果链升级：选择 → flag → 对结局的具体影响（不再只到 flag 为止）；
//   ③ 风险曲线逐步 ±Δ 标注（哪一步扣了多少分）；
//   ④ 法规对照接入 ending-matrix.json 的结局处理结果（outcome prop，由 ResultPage 解析）；
//   ⑤ 结局视觉：按结局匹配已有场景位图。
import type { EndingSummary } from './types';
import type { EndingId, FlagKey } from '../core/types';
import type { EndingAdjustment } from '../core/endingJudge';
import { ENDINGS } from '../core/endingJudge';
import { useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ExperienceHero, ENDING_SCENES, sceneAsset } from './ExperienceShell';
import { IntegrityChart } from './IntegrityChart';
import { loadContent } from '../content/loader';
import { REGULATION_INDEX } from './regulations';
import { StoryVoice } from '../audio/StoryVoice';

/** 违纪标志 → 中文标签（因果链回溯展示用）；含派生 flag receivedSevere（state.ts：receivedCount>=4 置位） */
const FLAG_LABELS: Record<FlagKey | 'receivedSevere', string> = {
  drunkDriving: '酒驾（醉驾）',
  gambling: '赌博',
  collusion: '串供',
  leak: '泄密',
  lifeStyle: '生活作风',
  defyInspect: '对抗审查',
  receivedSevere: '多次收受礼品礼金',
};

/** 调整类型 → 对结局的具体影响文案（与 endingJudge 的 kind 一一对应） */
const ADJUSTMENT_EFFECT_TEXT: Record<EndingAdjustment['kind'], string> = {
  floor: '结局封顶 E4（严重度下限锁定）',
  plusOne: '结局加重一档',
  comboE5: '多项违纪标志 + 对抗审查，直判 E5',
};

/** 调整条目的触发源标签（multiDefyInspect 为组合规则，非单一标志） */
function adjustmentSourceLabel(adj: EndingAdjustment): string {
  if (adj.flag === 'multiDefyInspect') return '多项违纪标志 + 对抗审查';
  return FLAG_LABELS[adj.flag];
}

const ENDING_IDS: EndingId[] = ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'];

function asEndingId(id: string): EndingId {
  return (ENDING_IDS as string[]).includes(id) ? (id as EndingId) : 'E2';
}

/** ending-matrix.json 的结局处理结果（由 ResultPage 经 loadContent().endingMatrix 解析后传入） */
export interface EndingOutcome {
  /** 矩阵档位名（完美/轻微/警告/严重/开除/入刑） */
  name: string;
  /** 处理结果（如「危险驾驶罪（拘役+吊销驾照5年）+开除党籍公职」） */
  result: string;
  /** 触发条件文本 */
  condition: string;
}

export interface EndingViewProps {
  summary: EndingSummary;
  onRestart: () => void;
  /**
   * 区分版三档着色开关。默认 OFF（美术圣经 §1.4 + 文策渊裁定 default=OFF）。
   * 仅结局界面 / 调试（?reveal=type）/ 可访问性场景启用。
   */
  revealType?: boolean;
  /** 结局处理结果（ending-matrix.json result/condition），可选 */
  outcome?: EndingOutcome;
  score?: number;
  onHome?: () => void;
  onReviewTab?: (tab: 'choices' | 'risk' | 'regulations') => void;
  extra?: ReactNode;
}

/** 判定理由（结构化）：基础档 → 标志调整（封顶/加重/一票否决）→ 最终结局 */
function JudgementExplanation({ summary }: { summary: EndingSummary }) {
  const j = summary.judgement;
  if (!j) return null;

  return (
    <div className="ending-view__judgement">
      <h2 className="ending-view__branch-title">判定理由</h2>
      {j.baseTier === null ? (
        // E6 酒驾一票否决：不经廉洁值分段，专属理由完整展示
        <p className="ending-view__judgement-veto">{j.reason}</p>
      ) : (
        <ol className="ending-view__judgement-steps">
          <li className="ending-view__judgement-step">
            廉洁值基础档：{j.baseTier}（{ENDINGS[j.baseTier].title}）
          </li>
          {j.adjustments.map((adj, i) => (
            <li key={`adj-${adj.flag}-${i}`} className="ending-view__judgement-step">
              触发{adjustmentSourceLabel(adj)} → {ADJUSTMENT_EFFECT_TEXT[adj.kind]}
            </li>
          ))}
          {j.repented && (
            <li className="ending-view__judgement-step">终局悔悟 → 结局提升一档</li>
          )}
          <li className="ending-view__judgement-step ending-view__judgement-final">
            最终判定 → {summary.id}（{summary.title}）
          </li>
        </ol>
      )}
      <p className="ending-view__judgement-reason">{j.reason}</p>
    </div>
  );
}

/** 因果链回溯（关键选择 → 触发标志 → 对结局的具体影响） */
function CausalityChain({ summary }: { summary: EndingSummary }) {
  const kcs = summary.branchReview?.keyChoices ?? [];
  const flagged = kcs.filter((kc) => kc.flags && kc.flags.length > 0);
  const j = summary.judgement;

  /** 某标志对结局的影响（从结构化判定调整中查得；未命中说明被其他规则覆盖） */
  const effectOf = (flag: FlagKey | 'receivedSevere'): string | undefined => {
    const adj = j?.adjustments.find((a) => a.flag === flag);
    return adj ? ADJUSTMENT_EFFECT_TEXT[adj.kind] : undefined;
  };

  // 派生 flag：receivedSevere 不由选项直接置位（state.ts：receivedCount>=4 派生），
  // 单独补一行因果链，否则玩家看不到「多次收受」如何影响结局。
  const showReceivedSevere = (j?.receivedCount ?? 0) >= 4;
  const receivedSevereEffect = effectOf('receivedSevere');

  return (
    <div className="ending-view__causality">
      <h2 className="ending-view__branch-title">因果链回溯</h2>
      {flagged.length === 0 && !showReceivedSevere ? (
        <p className="ending-view__causality-empty">本次未触发关键违纪标志，选择基本守住底线。</p>
      ) : (
        <ol className="ending-view__causality-list">
          {flagged.map((kc, i) => (
            <li
              key={`${kc.cpId}-${kc.optionId}-${i}`}
              className="ending-view__causality-item"
            >
              <span className="ending-view__causality-choice">{kc.label}</span>
              <span className="ending-view__causality-arrow" aria-hidden="true"> → </span>
              <span className="ending-view__causality-flag">
                {(kc.flags ?? []).map((f) => FLAG_LABELS[f]).join('、')}
              </span>
              {(kc.flags ?? []).map((f) =>
                effectOf(f) ? (
                  <span key={`eff-${f}`} className="ending-view__causality-effect">
                    {effectOf(f)}
                  </span>
                ) : null,
              )}
            </li>
          ))}
          {showReceivedSevere && (
            <li className="ending-view__causality-item">
              <span className="ending-view__causality-choice">
                累计收受礼品礼金 {j!.receivedCount} 次
              </span>
              <span className="ending-view__causality-arrow" aria-hidden="true"> → </span>
              <span className="ending-view__causality-flag">{FLAG_LABELS.receivedSevere}</span>
              {receivedSevereEffect && (
                <span className="ending-view__causality-effect">{receivedSevereEffect}</span>
              )}
            </li>
          )}
        </ol>
      )}
      <p className="ending-view__causality-result">
        上述选择叠加，最终导向：<strong>{summary.title}</strong>
      </p>
    </div>
  );
}

/** 党纪法规对照（设计 §5.3 + 美术 §4.4「法规引用卡片」），含结局处理结果卡 */
function RegulationCompare({ summary, outcome }: { summary: EndingSummary; outcome?: EndingOutcome }) {
  const entries = summary.branchReview?.regulationEntries ?? [];
  return (
    <div className="ending-view__regulation">
      <h2 className="ending-view__branch-title">党纪法规对照</h2>
      {outcome && (
        <div className="ending-view__regulation-outcome">
          <span className="ending-view__regulation-outcome-label">剧情处理结果</span>
          <span className="ending-view__regulation-outcome-result">{outcome.result}</span>
          <span className="ending-view__regulation-outcome-condition">
            剧情分支条件：{outcome.condition}。游戏数值不作为执纪量纪标准，实际处理须依据事实、情节和法定程序。
          </span>
        </div>
      )}
      {entries.length === 0 ? (
        <p className="ending-view__regulation-empty">本次选择未直接关联具体党纪法规条款。</p>
      ) : (
        <ul className="ending-view__regulation-list">
          {entries.map((e) => (
            <li key={e.id} className="ending-view__regulation-card">
              <span className="ending-view__regulation-name">{e.name}</span>
              <span className="ending-view__regulation-article">
                {e.article} · {e.clauseTitle}
              </span>
              <span className="experience-verification">{REGULATION_INDEX[e.id]?.verifyStatus ?? '待纪检/法务核实'}</span>
              {e.sourceUrl && <a href={e.sourceUrl} target="_blank" rel="noreferrer">查看官方原文</a>}
              {e.applicableOutcome && (
                <span className="ending-view__regulation-summary">{e.applicableOutcome}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const TABS = [['choices', '选择回顾'], ['risk', '风险曲线'], ['regulations', '法规对照']] as const;

export function EndingView({ summary, onRestart, revealType = false, outcome, score, onHome, onReviewTab, extra }: EndingViewProps) {
  const [tab, setTab] = useState<'choices' | 'risk' | 'regulations'>('choices');
  const [choice, setChoice] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const choices = summary.branchReview?.keyChoices ?? [];
  const chapters = loadContent().chapters;
  const endingId = asEndingId(summary.id);
  const [title, subtitle] = summary.title.split('·');
  const track = summary.integrityTrack;
  const integrity = track?.length ? track[track.length - 1].integrity : undefined;
  const selectTab = (value: typeof tab) => {
    setTab(value); onReviewTab?.(value);
    if (panel.current) panel.current.scrollTop = 0;
  };
  return <section className={`ending-view${revealType ? ' reveal-type' : ''} experience-ending`} data-ending={endingId}>
    <ExperienceHero image={sceneAsset(ENDING_SCENES[endingId])} className="experience-ending-hero">
      <div className="experience-ending-heading"><p className="experience-eyebrow">终章 / 你的双节结局</p>
        <h1 className="ending-view__title">{title}</h1><p className="experience-lead">{subtitle}</p></div>
      <div className="experience-ending-summary">
        <p className="ending-view__body">{summary.body}</p>
        <div className="experience-ending-score"><strong>{integrity ?? '-'}</strong><span>本次廉洁值 / 100{score !== undefined && <small>结局得分 {score}</small>}</span></div>
        <StoryVoice clipId={"ending-" + endingId} label="播放结局旁白" />
        <div className="experience-ending-actions"><button className="experience-secondary ending-view__restart" onClick={onRestart}>重新开始</button>
          {onHome && <button className="experience-quiet" onClick={onHome}>返回首页</button>}</div>
      </div>
    </ExperienceHero>
    <section className="experience-review" aria-label="本次体验复盘">
      <div className="experience-tabs" role="tablist" aria-label="结局复盘">
        {TABS.map(([id, label], i) => <button key={id} id={`review-tab-${id}`} role="tab"
          aria-selected={tab === id} aria-controls={`review-panel-${id}`} tabIndex={tab === id ? 0 : -1}
          onClick={() => selectTab(id)} onKeyDown={e => {
            const next = e.key === 'ArrowRight' ? (i + 1) % 3 : e.key === 'ArrowLeft' ? (i + 2) % 3 : e.key === 'Home' ? 0 : e.key === 'End' ? 2 : -1;
            if (next < 0) return;
            e.preventDefault(); selectTab(TABS[next][0]); document.getElementById(`review-tab-${TABS[next][0]}`)?.focus();
          }}>{label}</button>)}
      </div>
      <div className="experience-review-scroll" ref={panel}>
        <div id="review-panel-choices" role="tabpanel" aria-labelledby="review-tab-choices" hidden={tab !== 'choices'} tabIndex={0}>
          <p className="experience-caption">关键选择 · 本次真实记录</p>
          {choices.length ? <>
            <ol className="experience-choices">{choices.map((kc, i) => {
              const chapter = chapters.find(c => c.choicePoints.some(cp => cp.id === kc.cpId));
              const cp = chapter?.choicePoints.find(c => c.id === kc.cpId);
              return <li key={`${kc.cpId}-${i}`} className={`ending-view__choice ${i === choice ? 'is-current' : ''}`} data-type={kc.type}>
                <span className="experience-choice-number">{String(i + 1).padStart(2, '0')}</span>
                <div><span className="experience-chapter-tag">{chapter?.title ?? '本次体验'}</span><h3>{cp?.title ?? '选择记录'}</h3>
                  <p>{kc.label}</p>{!!kc.flags?.length && <p className="experience-choice-flags">触发：{kc.flags.map(f => FLAG_LABELS[f]).join('、')}</p>}</div>
              </li>;
            })}</ol>
            <nav className="experience-choice-pager" aria-label="关键选择分页">
              <button className="experience-quiet" aria-label="上一条选择" disabled={choice === 0} onClick={() => setChoice(choice - 1)}><ChevronLeft size={18} /></button>
              <span aria-live="polite">{choice + 1} / {choices.length}</span>
              <button className="experience-quiet" aria-label="下一条选择" disabled={choice === choices.length - 1} onClick={() => setChoice(choice + 1)}><ChevronRight size={18} /></button>
            </nav>
          </> : <p className="experience-empty">这份历史记录没有保存具体选择。</p>}
          <details className="experience-details"><summary>判定理由与因果回溯</summary>
            <JudgementExplanation summary={summary} /><CausalityChain summary={summary} />
            {!!summary.branchReview?.sideLines.length && <section><h3>支线回顾</h3><ul>{summary.branchReview.sideLines.map(sl => <li key={sl.name}>{sl.name}：{sl.status}</li>)}</ul></section>}
          </details>
          <div className="ending-view__reflection"><h3>如果重来，哪一步你会作出不同的选择？</h3>
            {summary.reflection && <p>{summary.reflection}</p>}</div>
          {extra}
        </div>
        <div id="review-panel-risk" role="tabpanel" aria-labelledby="review-tab-risk" hidden={tab !== 'risk'} tabIndex={0}><IntegrityChart summary={summary} /></div>
        <div id="review-panel-regulations" role="tabpanel" aria-labelledby="review-tab-regulations" hidden={tab !== 'regulations'} tabIndex={0}><RegulationCompare summary={summary} outcome={outcome} /></div>
      </div>
    </section>
  </section>;
}
