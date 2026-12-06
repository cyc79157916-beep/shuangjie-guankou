import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { voiceManager } from './voiceManager';
import { audioManager } from './audioManager';
export function AudioLifecycle() {
  const { pathname } = useLocation();
  useEffect(() => {
    const gesture = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, select, textarea, [data-audio-settings]')) return;
      if (event instanceof KeyboardEvent && !['Enter', ' '].includes(event.key)) return;
      void audioManager.unlock();
    };
    const visibility = () => {
      if (document.hidden) voiceManager.stop();
      audioManager.setHidden(document.hidden);
    };
    const pageHide = () => { voiceManager.stop(); audioManager.setHidden(true); };
    const unsubscribe = audioManager.subscribe(() => {
      if (!audioManager.getSettings().enabled) voiceManager.stop();
    });
    document.addEventListener('pointerdown', gesture);
    // Touch browsers may require the completed tap rather than pointerdown.
    document.addEventListener('click', gesture);
    document.addEventListener('keydown', gesture);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', pageHide);
    window.addEventListener('pageshow', visibility);
    visibility();
    return () => {
      document.removeEventListener('pointerdown', gesture);
      document.removeEventListener('click', gesture);
      document.removeEventListener('keydown', gesture);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', pageHide);
      window.removeEventListener('pageshow', visibility);
      unsubscribe();
      voiceManager.stop();
      audioManager.dispose();
    };
  }, []);
  useEffect(() => {
    voiceManager.stop();
    if (pathname === '/') audioManager.playScene('welcome');
    else if (pathname !== '/voice-preview' && !/^\/(chapter|result)\//.test(pathname)) audioManager.playScene(null);
  }, [pathname]);
  return null;
}
