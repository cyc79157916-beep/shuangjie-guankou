import { environmentForCP } from '../audio/sceneTracks';
/**
 * ChapterPage.tsx —— 章节页（模块3）
 *
 * 职责：游戏互动 + 场景背景/过渡，章末分流：
 *   - 第 1-4 章结束 → 保存阶段小结（不计结局分）→ 结果页；
 *   - 第 5 章结束 → 终局结算（judgeEnding 记分 + 周目推进 + 清进行态）→ 结果页。
 *
 * 跨章状态贯通由 useGame + runStateStore 完成（修复「路由模式跨章状态断裂」）。
 * 场景/过渡表现层移植自 Sprint 3 的 App.tsx（场景映射见 presentation/scenes.ts）。
 */
import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useGame } from '../hooks/useGame';
import { useScore } from '../hooks/useScore';
import { useUser } from '../hooks/useUser';
import { loadContent } from '../content/loader';
import { ChapterView } from '../presentation/ChapterView';
import { toFrameViewModel } from '../presentation/renderAdapter';
import type { FrameViewModel, EndingSummary } from '../presentation/types';
import { SceneBackground, SceneTransition } from '../presentation/components/SceneBackground';
import { ChapterTransition, getChapterTimeAnchor } from '../presentation/components/ChapterTransition';
import {
  DrunkDrivingTransition,
  isDrunkDrivingTriggered,
} from '../presentation/DrunkDrivingTransition';
import { getSceneForCP, getDefaultSceneForChapter, getBeatImageForCP, getOutcomeImageForChoice } from '../presentation/scenes';
import { getLockDescription } from '../core/locking';
import { getTriggeredDarklines } from '../core/darklines';
import type { ChapterContent, DarkLine, EndingId, GameState, InnerVoice } from '../core/types';
import { DarkLineView } from '../components/DarkLineView';
import { completeCurrentPlaythrough } from '../utils/playthroughStore';
import { archiveRunState, clearPendingResult, pendingResultChapter, markPendingResult, clearRunState, saveFinalResult, saveStageSummary } from '../utils/runStateStore';
import { syncChapterProgress } from '../utils/syncProgress';
import { completeRun, recordChapterEnd } from '../utils/achievementStore';
import { ABSENT_SENTINEL } from '../core/state';
import { audioManager } from '../audio/audioManager';
import { CHAPTER_MUSIC } from '../audio/audioManifest';
import { DialogueVoice } from '../audio/DialogueVoice';
import { dialogueIds } from '../audio/voiceCatalog';
import { voiceManager } from '../audio/voiceManager';
import { GameControls } from '../presentation/GameControls';

/** 终局记分规则（仅第 5 章结局结算，v3.1 口径） */
const SCORE_BY_ENDING: Record<string, number> = {
  E1: 20,
  E2: 15,
  E3: 10,
  E4: 5,
  E5: 2,
  E6: 0,
};

/** 章末结算后停留时长（ms）：让玩家看到最后一步选择的画面再跳转 */
const FINISH_DELAY_MS = 1200;

export function ChapterPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const chapterId = parseInt(id || '1', 10);

  const [chapters, setChapters] = useState<ChapterContent[]>([]);
  // 模块6：暗线/内心戏内容（随 loadContent 一次聚合，供投影与章末结算使用）
  const [darklines, setDarklines] = useState<DarkLine[]>([]);
  const [innerVoices, setInnerVoices] = useState<InnerVoice[]>([]);
  const [frame, setFrame] = useState<FrameViewModel | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // 内容加载失败时携带错误信息，供错误页展示与重试
  const [loadError, setLoadError] = useState<string>('');
  // 章节入场过渡（路由模式下每章独立页面，入场时播放一次）
  const [showIntro, setShowIntro] = useState(true);
  // 酒驾即时反馈转场：仅在「酒驾标志首次置位」的瞬间挂载一次
  const [drunkOverlay, setDrunkOverlay] = useState(false);
  // 模块6：D6 酒驾执法记录暗线（unlockPlaythrough=1）当场弹层——随酒驾转场触发，转场关闭后展示
  const [pendingDarkline, setPendingDarkline] = useState<DarkLine | null>(null);
  const [instantDarkline, setInstantDarkline] = useState<DarkLine | null>(null);
  // 章末结算守卫：防止连击导致重复记账/重复跳转（ref 同步生效，不等渲染）
  const finishingRef = useRef(false);
  // 章末跳转定时器：组件卸载时清理，避免用户中途导航被劫持回结果页
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 游玩时长计时（模块4：上报 playDuration；进章时打点，断点续玩从页面挂载起算）
  const chapterStartTimeRef = useRef<number>(Date.now());
  // 当前拍索引与总拍数（2026-09-14 关键帧背景图随拍切换；ChapterView 上报）
  const [beatIndex, setBeatIndex] = useState(0);
  const [beatTotal, setBeatTotal] = useState(0);
  // 后果时刻（2026-09-14：选择后先展示"后果图+内心独白"收拍，点击继续才推进；
  // action 为被挂起的后续动作——进下一 CP / 章末结算 / 终局结算）
  const [consequence, setConsequence] = useState<{
    image: string | null;
    text: string;
    action: () => void;
    dialogue: string[];
  } | null>(null);

  const { runner, currentChapter: runnerChapter, chapterStartIntegrity, initGame, choose } = useGame(chapters);
  const { addScore } = useScore();
  const { user } = useUser();

  /** 本章已游玩时长（秒） */
  const getPlayDuration = () =>
    Math.max(0, Math.round((Date.now() - chapterStartTimeRef.current) / 1000));

  // 加载内容（含异常捕获：内容聚合失败时进入错误页而非白屏）
  useEffect(() => {
    try {
      const content = loadContent();
      setChapters(content.chapters);
      setDarklines(content.darklines);
      setInnerVoices(content.innerVoices);
    } catch (err) {
      console.error('[ChapterPage] 内容加载失败:', err);
      setLoadError(err instanceof Error ? err.message : '章节内容加载失败');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // 卸载时清理章末跳转定时器（防止中途导航后仍被定时器劫持到结果页）
  useEffect(() => {
    return () => {
      if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
    };
  }, []);

  /** 第 1-4 章章末：保存阶段小结 + 记录完成（score 0，终局才记分） */
  const finishChapter = (state: GameState, startIntegrity: number, deferNavigation = false) => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    const now = new Date().toISOString();
    // 模块6：本章触发暗线（仅 unlockPlaythrough>=2 的章末回顾条目；D6 当场已展示不入回顾）
    const darklineIds = getTriggeredDarklines(darklines, state, chapterId)
      .filter((dl) => dl.unlockPlaythrough >= 2)
      .map((dl) => dl.id);
    saveStageSummary({
      chapterId,
      chapterStartIntegrity: startIntegrity,
      integrity: state.integrity,
      lockDescriptions: getLockDescription(state),
      darklineIds,
      completedAt: now,
    });
    addScore({ chapterId, score: 0, completedAt: now });
    // 模块5：章末成就采集（暗线/内心戏/已探索 CP/分章时长，累计入画像与本局快照）
    recordChapterEnd(chapterId, state, getPlayDuration());
    // 模块4：同步进度到后端（游玩容错，失败静默降级）
    syncChapterProgress(user, {
      chapterId,
      status: 'completed',
      score: 0,
      playDuration: getPlayDuration(),
    });
    // 进行态已在 choose() 中保存（currentChapter 指向下一章），此处只跳转
    markPendingResult(chapterId);
    if (!deferNavigation) finishTimerRef.current = setTimeout(() => navigate(`/result/${chapterId}`), FINISH_DELAY_MS);
  };

  /** 第 5 章终局：判定结局 → 记分 → 成就结算 → 推进周目 → 清进行态 */
  const finishGame = (summary: EndingSummary, finalState = runner?.getState(), deferNavigation = false) => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    const now = new Date().toISOString();
    const score = SCORE_BY_ENDING[summary.id] ?? 0;
    addScore({ chapterId: 5, score, endingId: summary.id, completedAt: now });
    // 模块5：第 5 章章末采集（含结局内心戏 ENDING）+ 局末成就结算（须在保存 FinalResult 前完成）
    let newAchievements: ReturnType<typeof completeRun> = [];
    if (finalState) {
      recordChapterEnd(5, finalState, getPlayDuration());
      newAchievements = completeRun(
        finalState,
        { endingId: summary.id as EndingId, assistMode: finalState.playthrough.assistMode },
        user,
      );
    }
    saveFinalResult({ endingId: summary.id, score, summary, completedAt: now, newAchievements });
    // 模块4：同步终局结果到后端（游玩容错；choices 过滤缺席哨兵，只上报真实选择）
    if (finalState) {
      const rawChoices = finalState.choices;
      const choices: Record<string, string> = {};
      for (const [cpId, optionId] of Object.entries(rawChoices)) {
        if (optionId !== ABSENT_SENTINEL) choices[cpId] = optionId;
      }
      syncChapterProgress(user, {
        chapterId: 5,
        status: 'completed',
        score,
        endingId: summary.id,
        choices,
        playDuration: getPlayDuration(),
        integrity: finalState?.integrity,
        playthrough: typeof finalState?.playthrough.current === 'number' ? finalState.playthrough.current : undefined,
      });
    }
    completeCurrentPlaythrough(summary.id as EndingId);
    if (finalState) archiveRunState(finalState);
    clearRunState();
    markPendingResult(5);
    if (!deferNavigation) finishTimerRef.current = setTimeout(() => navigate('/result/5'), FINISH_DELAY_MS);
  };

  // 初始化游戏（路由参数变化时重建：/chapter/2 直达 /chapter/3 组件不卸载，
  // runner 仍属旧章，必须按 runner 当前章与 chapterId 是否匹配决定重建）
  useEffect(() => {
    if (chapters.length === 0) return;
    if (runner && runnerChapter === chapterId) return;
    const pending = pendingResultChapter();
    if (pending === chapterId && !new URLSearchParams(location.search).has('replay')) {
      navigate(`/result/${chapterId}`, { replace: true });
      return;
    }
    clearPendingResult();
    // 消费重玩参数，保证随后刷新能识别新产生的待展示结算。
    if (location.search) navigate(location.pathname, { replace: true });

    if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
    // 换章重置：清掉旧章的渲染/过渡/结算状态，避免用旧章 runner 渲染新章
    finishingRef.current = false;
    setFrame(null);
    setShowIntro(true);
    setDrunkOverlay(false);
    setPendingDarkline(null);
    setInstantDarkline(null);
    setConsequence(null);

    chapterStartTimeRef.current = Date.now();
    const newRunner = initGame(chapterId, new URLSearchParams(location.search).has('replay'));
    if (newRunner) {
      const newFrame = toFrameViewModel(newRunner, chapters, { darklines, innerVoices });
      // 防御：本章 CP 全部被 presentIf/skipIf 越过，直接进入下一章
      if (!newFrame.endingSummary && newFrame.currentCP.chapter > chapterId) {
        const integrity = newRunner.getState().integrity;
        finishChapter(newRunner.getState(), integrity);
        return;
      }
      if (newFrame.endingSummary) finishGame(newFrame.endingSummary, newRunner.getState());
      setFrame(newFrame);
    } else {
      setLoadError('本章的前序选择记录不完整，请返回首页，从第一章重新开始。');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapters, chapterId, runner, runnerChapter, initGame]);

  // Sound follows visible chapters, never hidden scores or unselected options.
  const audioReady = !!frame && !loadError;
  useEffect(() => {
    audioManager.playScene(audioReady ? CHAPTER_MUSIC[chapterId - 1] ?? null : null);
    return () => audioManager.playScene(null);
  }, [audioReady, chapterId]);
  useEffect(() => {
    if (!audioReady || !showIntro) return;
    const timer = setTimeout(() => audioManager.playSfx('chapter'), 100);
    return () => clearTimeout(timer);
  }, [audioReady, chapterId, showIntro]);
  useEffect(() => {
    if (instantDarkline) audioManager.playSfx('darkline');
  }, [instantDarkline]);

  const environmentCP = frame?.currentCP.id;
  useEffect(() => {
    audioManager.playEnvironment(audioReady && !showIntro && !drunkOverlay && !instantDarkline && environmentCP ? environmentForCP(environmentCP) : null);
    return () => audioManager.playEnvironment(null);
  }, [audioReady, showIntro, drunkOverlay, instantDarkline, environmentCP]);

  // 处理选择
  const handleChoose = (optionId: string) => {
    if (!runner || finishingRef.current) return;

    // 后果时刻：选择前捕获所选项（档位/内心独白），选择后先收一拍再推进
    const chosen = frame?.currentCP.options.find((o) => o.id === optionId);
    const chosenCpId = frame?.currentCP.id ?? '';

    const prevDrunk = runner.getState().flags.drunkDriving;
    const result = choose(optionId);
    if (!result || !result.accepted) return;
    voiceManager.stop();

    // 酒驾一票否决的即时反馈（仅读标志，判定逻辑在 core）
    const drunkTriggered = isDrunkDrivingTriggered(prevDrunk, result.state.flags.drunkDriving);
    if (drunkTriggered) {
      audioManager.playSfx('siren');
      setDrunkOverlay(true);
      // 模块6：D6 酒驾执法记录（unlockPlaythrough=1）当场触发，随转场关闭后弹层展示
      const dl = getTriggeredDarklines(darklines, result.state, chapterId).find(
        (d) => d.unlockPlaythrough === 1,
      );
      setPendingDarkline(dl ?? null);
    }

    if (!drunkTriggered) audioManager.playSfx('choice');
    const newFrame = toFrameViewModel(runner, chapters, { darklines, innerVoices });

    // 结算同步落盘；最后一拍仅延后跳转，刷新也不会丢完成记录或重复推进周目。
    const completed = !!newFrame.endingSummary || newFrame.currentCP.chapter > chapterId;
    if (newFrame.endingSummary) finishGame(newFrame.endingSummary, result.state, true);
    else if (completed) finishChapter(result.state, chapterStartIntegrity, true);

    /** 被后果时刻挂起的后续动作 */
    const deferred = () => {
      if (completed) {
        finishTimerRef.current = setTimeout(() => navigate(`/result/${chapterId}`), FINISH_DELAY_MS);
        return;
      }
      // 终局（第 5 章走完）：endingSummary 由 renderAdapter 用全量章节回放生成
      if (newFrame.endingSummary) {
        finishGame(newFrame.endingSummary);
        return;
      }
      // 本章走完，runner 已接力进入下一章 → 章末结算（不更新 frame，保留最后画面）
      if (newFrame.currentCP.chapter > chapterId) {
        finishChapter(result.state, chapterStartIntegrity);
        return;
      }
      setFrame(newFrame);
      // 选项切换后回到场景顶部，避免长文本场景下停留在旧滚动位置
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // 酒驾走专属转场（DrunkDrivingTransition 即其后果呈现），不进通用后果时刻
    if (drunkTriggered || !chosen) {
      deferred();
      return;
    }

    const CONSEQUENCE_FALLBACK: Record<string, string> = {
      green: '你守住了这一寸。',
      yellow: '你含糊了过去。',
      orange: '这一步，迈出去了。',
    };
    setConsequence({
      image: getOutcomeImageForChoice(chosenCpId, chosen.type),
      text: chosen.innerThought ?? CONSEQUENCE_FALLBACK[chosen.type] ?? '',
      action: deferred,
      dialogue: chosen ? dialogueIds(chosenCpId, 'option', chosen.text, optionId) : [],
    });
  };

  if (isLoading) {
    return (
      <div className="loading-page" role="status" aria-live="polite">
        <div className="loading-spinner" aria-hidden="true" />
        <p>加载中...</p>
      </div>
    );
  }

  // 错误处理：内容加载失败 / 章节号非法（NaN、越界），统一进错误页
  const isInvalidChapter = !Number.isFinite(chapterId) || chapterId < 1 || chapterId > chapters.length;
  if (loadError || isInvalidChapter) {
    return (
      <div className="error-page">
        <h1 className="error-page__title">章节加载失败</h1>
        <p>
          {loadError || `章节「${id}」不存在，请从首页选择章节。`}
        </p>
        <div className="error-page__actions">
          <button onClick={() => window.location.reload()} className="btn-primary">
            重新加载
          </button>
          <button onClick={() => navigate('/')} className="btn-secondary">
            返回首页
          </button>
        </div>
      </div>
    );
  }

  // 初始化中（runner 尚未就绪）：沿用加载态，避免错误页闪烁
  if (!frame) {
    return (
      <div className="loading-page" role="status" aria-live="polite">
        <div className="loading-spinner" aria-hidden="true" />
        <p>正在进入章节...</p>
      </div>
    );
  }

  const chapterTitle =
    chapters.find((c) => c.chapter === chapterId)?.title ?? `第 ${chapterId} 章`;
  const currentScene = getSceneForCP(frame.currentCP.id, frame.currentCP.chapter || chapterId);
  // 关键帧：有逐拍配图的 CP 用当前拍的图片覆盖场景底图（人物入镜；拍→帧均匀分布）
  const beatImage = getBeatImageForCP(frame.currentCP.id, beatIndex, beatTotal) ?? undefined;
  // 章节入场过渡页使用该章默认场景图（沉浸感：全屏场景图 + 章节标题）
  const introImage = getDefaultSceneForChapter(chapterId).backgroundImage;

  // 后果时刻优先于关键帧（选择后果图即为此刻的画面）
  const activeImage = consequence ? (consequence.image ?? beatImage) : beatImage;

  return (
    <div className="chapter-page" data-chapter={chapterId}>
      <GameControls onHome={() => {
        // 已作选择已存盘；若停在章末后果画面，先完成记分与解锁再退出。
        consequence?.action();
        if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
        navigate('/');
      }} />
      {/* 章节入场过渡动画（P4 状态化：廉洁值/关键标志分档叙事 + timeAnchor 显式传入） */}
      {showIntro && (
        <ChapterTransition
          chapter={chapterId}
          title={chapterTitle}
          timeAnchor={getChapterTimeAnchor(chapterId)}
          backgroundImage={introImage}
          integrity={runner?.getState().integrity}
          hasKeyFlags={
            runner ? Object.values(runner.getState().flags).some(Boolean) : false
          }
          onComplete={() => setShowIntro(false)}
        />
      )}

      {/* 场景背景 + 场景切换过渡 + 叙事内容（SceneTransition 仍按场景 keyed，拍切换只交叉淡化背景图） */}
      <SceneBackground scene={currentScene} imageOverride={activeImage}>
        {consequence ? (
          /* 后果时刻：选择后果图 + 内心独白收拍，点击/回车继续 */
          <div
            className="consequence-beat"
            role="button"
            tabIndex={0}
            aria-label="继续"
            onClick={() => {
              audioManager.playSfx('advance');
              const action = consequence.action;
              setConsequence(null);
              action();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                audioManager.playSfx('advance');
                const action = consequence.action;
                setConsequence(null);
                action();
              }
            }}
          >
            <div className="consequence-beat__bar">
              <DialogueVoice ids={consequence.dialogue} />
              <p className="consequence-beat__text">{consequence.text}</p>
              <span className="chapter-view__continue-hint" aria-hidden="true">
                ▼ 继续
              </span>
            </div>
          </div>
        ) : (
          <SceneTransition sceneId={currentScene.sceneId}>
            <ChapterView
              key={frame.currentCP.id + (frame.currentCP.isNestedStep ? '#nested' : '')}
              cp={frame.currentCP}
              audioActive={!showIntro && !drunkOverlay && !instantDarkline}
              onChoose={handleChoose}
              onBeatChange={(b, total) => {
                setBeatIndex(b);
                setBeatTotal(total);
              }}
            />
          </SceneTransition>
        )}
      </SceneBackground>

      <DrunkDrivingTransition
        active={drunkOverlay}
        onDismiss={() => {
          audioManager.stopSfx();
          setDrunkOverlay(false);
          // 转场关闭后展示 D6 暗线弹层（若有）
          if (pendingDarkline) {
            setInstantDarkline(pendingDarkline);
            setPendingDarkline(null);
          }
        }}
      />

      {/* 模块6：D6 酒驾执法记录暗线当场弹层 */}
      {instantDarkline && (
        <div className="darkline-overlay" role="alertdialog" aria-modal="true" aria-label="暗线片段">
          <div className="darkline-overlay__card">
            <DarkLineView darkline={instantDarkline} />
            <button
              type="button"
              className="btn-primary darkline-overlay__close"
              onClick={() => setInstantDarkline(null)}
            >
              继续
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
