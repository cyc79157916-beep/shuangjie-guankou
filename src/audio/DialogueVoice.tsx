import { useEffect } from 'react';
import { voiceManager } from './voiceManager';
import { voiceUrl } from './voiceCatalog';
import { audioManager } from './audioManager';

/** 自动播放剧情对白；控制统一放在声音设置中，剧情画面不再插入按钮。 */
export function DialogueVoice({ ids, autoPlay = true }: {
  ids: string[]; autoPlay?: boolean;
}) {
  const key = ids.join('|');
  useEffect(() => {
    const clips = key.split('|').filter(Boolean);
    if (!clips.length) return;
    clips.forEach(id => {
      const url = voiceUrl(id);
      if (url) voiceManager.preload(id, url);
    });
    const unsubscribe = voiceManager.onFinished(id => {
      const index = clips.indexOf(id);
      if (index < 0 || index + 1 >= clips.length) return;
      const next = clips[index + 1], url = voiceUrl(next);
      if (url && !document.hidden) void voiceManager.play(next, url);
    });
    const timer = autoPlay ? setTimeout(() => {
      const url = voiceUrl(clips[0]);
      if (url && !document.hidden && audioManager.getSettings().enabled) void voiceManager.play(clips[0], url);
    }, 0) : undefined;
    return () => {
      clearTimeout(timer);
      unsubscribe();
      if (clips.includes(voiceManager.getState().clipId ?? '')) voiceManager.stop();
    };
  }, [key, autoPlay]);
  return null;
}