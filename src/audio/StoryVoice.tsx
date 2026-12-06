import { useEffect, useSyncExternalStore } from 'react';
import { voiceManager } from './voiceManager';
import { audioManager } from './audioManager';
import { voiceUrl } from './voiceCatalog';
import { useAudioSettings } from './useAudioSettings';
import './voice.css';

export function StoryVoice({ clipId, label = '播放旁白', autoPlay = false, onFinished }: {
  clipId: string; label?: string; autoPlay?: boolean; onFinished?: () => void;
}) {
  const state = useSyncExternalStore(voiceManager.subscribe, voiceManager.getState, voiceManager.getState);
  const { settings } = useAudioSettings();
  const url = voiceUrl(clipId);
  useEffect(() => {
    if (url) voiceManager.preload(clipId, url);
  }, [clipId, url]);
  useEffect(() => {
    if (!url) return;
    // Wait until route lifecycle cleanup has run; never replay on volume or settings changes.
    const timer = autoPlay ? setTimeout(() => {
      if (!document.hidden && audioManager.getSettings().enabled && voiceManager.getState().volume > 0)
        void voiceManager.play(clipId, url);
    }, 0) : undefined;
    return () => {
      clearTimeout(timer);
      if (voiceManager.getState().clipId === clipId) voiceManager.stop();
    };
  }, [clipId, url, autoPlay]);
  useEffect(() => voiceManager.onFinished(id => {
    if (id === clipId) onFinished?.();
  }), [clipId, onFinished]);
  if (!url) return null;
  const active = state.clipId === clipId;
  return <div className="story-voice" data-voice-id={clipId}
    onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
    <button type="button" disabled={!settings.enabled || state.volume === 0}
      onClick={() => active ? voiceManager.stop() : void voiceManager.play(clipId, url)}>
      {active ? '停止配音' : label}
    </button>
    {!settings.enabled && <small>声音已关闭</small>}
    {settings.enabled && state.volume === 0 && <small>请在声音设置中调高配音音量</small>}
    {state.status === 'error' && <small role="status">配音未能播放，请点击重试。</small>}
  </div>;
}
