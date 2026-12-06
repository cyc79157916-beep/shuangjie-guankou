import { audioManager } from '../audio/audioManager';
import { endingMusic, CHAPTER_MUSIC, type AudioSfx } from '../audio/audioManifest';
import { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { EndingView } from '../presentation/EndingView';
import { ExperienceDialog, ExperienceHero, ExperienceShell, sceneAsset } from '../presentation/ExperienceShell';
import { STAGE_SUMMARY_TIER_COPY, selectIntegrityTier } from '../presentation/components/ChapterTransition';
import { clearRunState, loadFinalResult, loadStageSummary } from '../utils/runStateStore';
import { useUser } from '../hooks/useUser';
import { loadPlaythroughState } from '../utils/playthroughStore';
import { loadContent } from '../content/loader';
import { DarkLineView } from '../components/DarkLineView';
import { InnerVoiceView } from '../components/InnerVoiceView';
import { recordCurveView, recordRegulationView, type UnlockRecord } from '../utils/achievementStore';
import { getAchievementDef } from '../core/achievements';
import { isOfflinePackage } from '../utils/cloudConfig';

const STAGE_SCENES = ['office-ch1', 'mid-autumn', 'balcony-night', 'club-entrance'];

export function ResultPage() {
  const { chapterId } = useParams<{ chapterId: string }>();
  const navigate = useNavigate();
  const { search } = useLocation();
  const chapterNum = Number(chapterId);
  const { user } = useUser();
  const [content] = useState(() => {
    try { return loadContent(); } catch { return null; }
  });
  const [passiveUnlocks, setPassiveUnlocks] = useState<UnlockRecord[]>([]);
  const [evidenceRead, setEvidenceRead] = useState(false);
  const final = chapterNum === 5 ? loadFinalResult() : null;
  const stage = chapterNum >= 1 && chapterNum <= 4 ? loadStageSummary(chapterNum) : null;
  const resolveDarklines = (ids?: string[]) => (ids ?? []).flatMap(id => content?.darklines.filter(dl => dl.id === id) ?? []);
  const finalDarklines = resolveDarklines(final?.summary.darklineIds);
  const chapter = content?.chapters.find(c => c.chapter === chapterNum);

  const showingEvidence = !!final && finalDarklines.length > 0 && !evidenceRead;
  const resultScene = showingEvidence ? 'interrogation' : content ? (final ? endingMusic(final.summary.id) : stage ? CHAPTER_MUSIC[chapterNum - 1] : null) : null;
  const resultCue: AudioSfx = showingEvidence ? 'darkline' : final ? endingMusic(final.summary.id) as AudioSfx : 'stage';
  useEffect(() => {
    audioManager.playScene(resultScene ?? null);
    const timer = resultScene ? setTimeout(() => audioManager.playSfx(resultCue), 150) : null;
    return () => { if (timer) clearTimeout(timer); audioManager.playScene(null); };
  }, [resultScene, resultCue, chapterNum]);

  if (!content || (!stage && !final)) return <ExperienceShell screen="empty">
    <ExperienceHero image={sceneAsset('study-final')}><p className="experience-eyebrow">双节 · 关口</p><h1>故事仍待继续。</h1></ExperienceHero>
    <section className="experience-empty-state"><h2 className="error-page__title">{!content ? '内容暂时无法加载' : chapterNum === 5 ? '暂无终局结果' : '暂无章节小结'}</h2>
      <p>请返回首页，继续你的双节历程。</p><button className="experience-primary" onClick={() => navigate('/')}>返回首页</button></section>
  </ExperienceShell>;

  if (final) {
    const entry = content.endingMatrix?.endingMatrix[final.summary.id as keyof typeof content.endingMatrix.endingMatrix];
    const newAchievements = [...(final.newAchievements ?? []), ...passiveUnlocks].filter((r, i, all) => all.findIndex(item => item.id === r.id) === i);
    const darklineReview = <section className="darkline-review" aria-label="本章暗线回顾"><h3>本章暗线回顾</h3>
      {finalDarklines.map(dl => <DarkLineView key={dl.id} darkline={dl} />)}</section>;
    return <ExperienceShell screen="ending">
      <EndingView key={final.completedAt} summary={final.summary} score={final.score}
        revealType={new URLSearchParams(search).get('reveal') === 'type'}
        outcome={entry ? { name: entry.name, result: entry.result, condition: entry.condition } : undefined}
        onRestart={() => { clearRunState(); navigate('/chapter/1'); }} onHome={() => navigate('/')}
        onReviewTab={tab => {
          const assist = loadPlaythroughState().assistMode;
          const unlocked = tab === 'risk' ? recordCurveView(user, assist) : tab === 'regulations'
            ? recordRegulationView(final.summary.branchReview?.regulationRefs ?? [], user, assist) : [];
          if (unlocked.length) setPassiveUnlocks(prev => [...prev, ...unlocked]);
        }}
        extra={<>
          {!!newAchievements.length && <details className="experience-details"><summary>本次解锁成就 · {newAchievements.length}</summary>
            <ul className="achievement-banner__list">{newAchievements.map(r => <li key={r.id}>{getAchievementDef(r.id)?.name ?? r.id}{r.assistMode ? '（辅助完成）' : ''}</li>)}</ul></details>}
          {!!finalDarklines.length && <details className="experience-details" onToggle={e => { if (e.currentTarget.open) audioManager.playSfx('darkline'); }}><summary>暗线证据回顾</summary>{darklineReview}</details>}
          {final.summary.endingInnerVoice && <details className="experience-details" onToggle={e => { if (e.currentTarget.open) audioManager.playSfx('reflection'); }}><summary>结局内心戏</summary><InnerVoiceView innerVoice={final.summary.endingInnerVoice} /></details>}
          <div className="experience-review-links"><button className="experience-quiet" onClick={() => navigate('/achievements')}>我的成就</button>
            {!isOfflinePackage() && <button className="experience-quiet" onClick={() => navigate('/stats')}>查看统计</button>}</div>
        </>} />
      {!!finalDarklines.length && !evidenceRead && <ExperienceDialog title="结局之前 · 证据汇总" onClose={() => setEvidenceRead(true)}>
        {darklineReview}<button className="experience-primary" onClick={() => setEvidenceRead(true)}>查看结局</button>
      </ExperienceDialog>}
    </ExperienceShell>;
  }

  const delta = stage!.integrity - stage!.chapterStartIntegrity;
  const darklines = resolveDarklines(stage!.darklineIds);
  return <ExperienceShell screen="stage">
    <ExperienceHero image={sceneAsset(STAGE_SCENES[chapterNum - 1])} className="experience-stage-hero">
      <p className="experience-eyebrow">第 {chapterNum} 章 / 已完成</p><h1>{chapter?.title}</h1><p className="experience-lead">这一章落幕，选择仍在延续。</p>
    </ExperienceHero>
    <section className="experience-stage-body stage-summary result-card">
      <div className="experience-stage-scroll">
        <p className="experience-eyebrow">阶段小结</p><h2>故事未完，<br />守住下一道关口。</h2>
        <p className="stage-summary__narrative" data-tier={selectIntegrityTier(stage!.integrity)}>{STAGE_SUMMARY_TIER_COPY[selectIntegrityTier(stage!.integrity)]}</p>
        <div className="experience-stage-score" aria-live="polite"><strong>{stage!.integrity}</strong><span>当前廉洁值</span><em>本章 {delta > 0 ? '+' : ''}{delta}</em></div>
        {!!stage!.lockDescriptions.length && <details className="experience-details"><summary>承诺升级回顾 · {stage!.lockDescriptions.length}</summary>
          <ul>{stage!.lockDescriptions.map((desc, i) => <li key={i}>{desc}</li>)}</ul></details>}
        {!!darklines.length && <details className="experience-details" onToggle={e => { if (e.currentTarget.open) audioManager.playSfx('darkline'); }}><summary>本章暗线回顾 · {darklines.length}</summary>
          <section className="darkline-review" aria-label="本章暗线回顾">{darklines.map(dl => <DarkLineView key={dl.id} darkline={dl} />)}</section></details>}
        <p className="experience-stage-note">你的选择已被记录，将带入后续章节。<br />结局将在第五章终局揭晓。</p>
      </div>
      <div className="result-actions experience-stage-actions">
        <button onClick={() => navigate(`/chapter/${chapterNum + 1}`)} className="btn-primary experience-primary">继续第 {chapterNum + 1} 章</button>
        <button onClick={() => navigate('/')} className="experience-quiet">返回首页</button>
      </div>
    </section>
  </ExperienceShell>;
}
