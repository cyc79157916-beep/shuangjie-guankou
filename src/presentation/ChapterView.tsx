// src/presentation/ChapterView.tsx
// ChapterView（S3.2 §3.2）：渲染章节头 + narration + 选项列表。
// 2026-09-14 沉浸感改造：CP 内多拍叙事——narration 按段落 + detail 逐拍推进
//（点击/回车/空格继续），末拍后选项区才淡入；避免"一句话就选择题"的问卷感。
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CurrentCP } from './types';
import { audioManager } from '../audio/audioManager';
import { beatCue } from '../audio/audioManifest';
import { DialogueVoice } from '../audio/DialogueVoice';
import { dialogueIds, voiceUrl } from '../audio/voiceCatalog';
import { voiceManager } from '../audio/voiceManager';
import { OptionCard } from './OptionCard';
import { StageMonologue } from './StageMonologue';
import { InnerVoiceView } from '../components/InnerVoiceView';
import { CharacterPortrait } from './components/CharacterPortrait';
import { CHARACTER_VISUALS, getCharacterCueForCP, hasBeatImages } from './scenes';

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export interface ChapterViewProps {
  cp: CurrentCP;
  audioActive?: boolean;
  onChoose: (optId: string) => void;
  /** 拍索引变化回调（2026-09-14：ChapterPage 用来切换关键帧背景图；附总拍数供均匀分布映射） */
  onBeatChange?: (beat: number, totalBeats: number) => void;
}

export function ChapterView({ cp, onChoose, onBeatChange, audioActive = true }: ChapterViewProps) {
  // 关键帧 CP 的图片里已有人物，隐藏独立立绘避免"两张脸"；其余 CP 照旧显示立绘
  const beatImagesActive = hasBeatImages(cp.id);
  const cue = beatImagesActive ? null : getCharacterCueForCP(cp.id);
  const character = cue ? CHARACTER_VISUALS[cue.characterId] : undefined;

  // 多拍叙事：narration 按换行拆拍，detail 作为末拍
  const beats = useMemo(() => {
    const parts = (cp.narration || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (cp.detail?.trim()) parts.push(cp.detail.trim());
    return parts.length > 0 ? parts : [''];
  }, [cp.narration, cp.detail]);

  const [beat, setBeat] = useState(0);
  const narrationRef = useRef<HTMLDivElement>(null);
  const playedCues = useRef(new Set<string>());

  useEffect(() => {
    setBeat(0);
  }, [cp.id, cp.isNestedStep]);

  // 只滚动字幕内部，不移动整张场景。长段落对齐开头，避免直接滚到底漏掉新段开头。
  useIsomorphicLayoutEffect(() => {
    const element = narrationRef.current;
    if (!element) return;
    const reveal = (animate: boolean) => {
      const newest = element.lastElementChild as HTMLElement | null;
      const top = beat === 0 ? 0 : Math.max(0,
        Math.min(newest?.offsetTop ?? 0, element.scrollHeight - element.clientHeight));
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (typeof element.scrollTo === 'function') {
        element.scrollTo({ top, behavior: animate && !reduced ? 'smooth' : 'auto' });
      } else {
        element.scrollTop = top;
      }
    };
    reveal(beat > 0);
    // 观察器注册时也会回调；尺寸未变时不能用 auto 打断刚开始的平滑滚动。
    // 切方向或全屏确实改变尺寸后再重新定位，手动回看前文不会触发。
    let width = element.clientWidth;
    let height = element.clientHeight;
    const observer = typeof ResizeObserver === 'undefined' ? null :
      new ResizeObserver(() => {
        if (element.clientWidth === width && element.clientHeight === height) return;
        width = element.clientWidth;
        height = element.clientHeight;
        reveal(false);
      });
    observer?.observe(element);
    return () => observer?.disconnect();
  }, [beat, cp.id, cp.isNestedStep]);

  // 拍索引上报（ChapterPage 切换关键帧背景图；附总拍数）
  useEffect(() => {
    onBeatChange?.(beat, beats.length);
  }, [beat, beats.length, onBeatChange]);

  const spokenIds = cp.isNestedStep ? [] : dialogueIds(cp.id, 'narration', beats[beat] || '');
  const isLastBeat = beat >= beats.length - 1;
  // 预加载下一拍与各选项后果的配音，切拍/选择后立即出声
  useEffect(() => {
    if (!audioActive || cp.isNestedStep) return;
    const preload = (ids: string[]) => ids.forEach((id) => {
      const url = voiceUrl(id);
      if (url) voiceManager.preload(id, url);
    });
    const nextBeat = beats[beat + 1];
    if (nextBeat) preload(dialogueIds(cp.id, 'narration', nextBeat));
    if (isLastBeat) cp.options.forEach((o) => preload(dialogueIds(cp.id, 'option', o.text, o.id)));
  }, [audioActive, cp, beat, beats, isLastBeat]);
  useEffect(() => {
    if (!audioActive) return;
    const cue = beatCue(cp.id, beat, cp.isNestedStep) ??
      (isLastBeat && (cp.stageMonologue || cp.innerVoices?.length) ? 'reflection' : null);
    const key = cp.id + ':' + cp.isNestedStep + ':' + beat + ':' + cue;
    if (cue && !playedCues.current.has(key)) {
      playedCues.current.add(key);
      audioManager.playSfx(cue);
    }
  }, [audioActive, cp.id, cp.isNestedStep, beat, isLastBeat, cp.stageMonologue, cp.innerVoices]);
  const advanceBeat = () => {
    if (!isLastBeat) { voiceManager.stop(); audioManager.playSfx('advance'); setBeat((b) => b + 1); }
  };

  return (
    <section className="chapter-view">
      <header className="chapter-view__header">
        <span className="chapter-view__chapter">第 {cp.chapter} 章</span>
        <h1 className="chapter-view__title">{cp.title}</h1>
      </header>
      {character && cue && (
        <div className="chapter-view__speaker">
          <CharacterPortrait character={character} expression={cue.expression} size="cinematic" showName />
        </div>
      )}
      <div
        className={`chapter-view__narration${isLastBeat ? '' : ' chapter-view__narration--continuable'}`}
        onClick={advanceBeat}
        onKeyDown={(e) => {
          if (!isLastBeat && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            advanceBeat();
          }
        }}
        role={isLastBeat ? undefined : 'button'}
        tabIndex={isLastBeat ? undefined : 0}
        aria-label={isLastBeat ? undefined : '继续'}
      >
        <div ref={narrationRef} className="chapter-view__text" aria-live="polite" aria-relevant="additions">
          {beats.slice(0, beat + 1).map((text, i) => (
            <p key={i} className="chapter-view__beat">{text}</p>
          ))}
        </div>
        {!isLastBeat && (
          <span className="chapter-view__continue-hint" aria-hidden="true">
            ▼ 继续
          </span>
        )}
      </div>
      {audioActive && <DialogueVoice ids={spokenIds} />}
      {/* 末拍后才浮现：独白 / 内心戏 / 暗线角标 / 选项 */}
      {isLastBeat && (
        <div className="chapter-view__choices">
          {cp.isNestedStep && <p className="chapter-view__nested-hint">（嵌套选择）</p>}
          {cp.stageMonologue && (
            <StageMonologue tier={cp.stageMonologue.tier} text={cp.stageMonologue.text} voiceClipId={cp.id === 'CP5-1' ? 'monologue-CP5-1-' + cp.stageMonologue.tier : undefined} />
          )}
          {/* 模块6：三周目 NPC 内心戏气泡（narration 与选项之间；同一 CP 可挂多条） */}
          {cp.innerVoices?.map((iv, i) => <InnerVoiceView key={i} innerVoice={iv} />)}
          {/* 模块6：二周目暗线提示角标（当前章条件已成立的暗线，透出审定标题） */}
          {cp.darklineHints && cp.darklineHints.length > 0 && (
            <div className="darkline-hints" role="note" aria-label="暗线提示">
              {cp.darklineHints.map((h) => (
                <span key={h.id} className="darkline-hint">
                  暗线 · {h.title}
                </span>
              ))}
            </div>
          )}
          <ul className="chapter-view__options">
            {cp.options.map((o) => (
              <li key={o.id}>
                <OptionCard {...o} onSelect={onChoose} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
