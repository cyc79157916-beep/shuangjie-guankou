import { audioManager } from './audioManager';
const STORAGE_KEY = 'shuangjie-voice-volume';
function readVolume() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const n = saved === null ? 0.8 : Number(saved);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.8;
  } catch { return 0.8; }
}
type VoiceState = { clipId: string | null; status: 'idle' | 'loading' | 'playing' | 'error'; volume: number };
export class VoiceManager {
  private element: HTMLAudioElement | null = null;
  private generation = 0;
  private state: VoiceState = { clipId: null, status: 'idle', volume: readVolume() };
  private listeners = new Set<() => void>();
  private finishListeners = new Set<(clipId: string) => void>();
  private preloaded = new Map<string, HTMLAudioElement>();
  getState = () => this.state;
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
  onFinished = (fn: (clipId: string) => void) => { this.finishListeners.add(fn); return () => { this.finishListeners.delete(fn); }; };
  private publish(update: Partial<VoiceState>) {
    this.state = { ...this.state, ...update };
    this.listeners.forEach(fn => fn());
  }
  setVolume(volume: number) {
    if (!Number.isFinite(volume)) return;
    const next = Math.max(0, Math.min(1, volume));
    try { localStorage.setItem(STORAGE_KEY, String(next)); } catch { /* session fallback */ }
    if (this.element) this.element.volume = next;
    this.publish({ volume: next });
    if (next === 0) this.stop();
  }
  /** 提前缓冲配音；play 时复用已缓冲的元素，消除切拍后的加载等待。 */
  preload(clipId: string, url: string) {
    if (typeof Audio === 'undefined') return;
    if (this.preloaded.has(clipId) || this.state.clipId === clipId) return;
    try {
      const element = new Audio();
      element.preload = 'auto';
      element.src = url;
      element.load();
      this.preloaded.set(clipId, element);
      while (this.preloaded.size > 12) {
        const oldest = this.preloaded.keys().next().value;
        if (oldest === undefined) break;
        const stale = this.preloaded.get(oldest);
        if (stale) { stale.removeAttribute('src'); stale.load(); }
        this.preloaded.delete(oldest);
      }
    } catch { /* 预加载失败不影响播放时重新加载 */ }
  }
  async play(clipId: string, url: string) {
    this.stop();
    if (!audioManager.getSettings().enabled || this.state.volume === 0) return;
    const version = this.generation;
    this.publish({ clipId, status: 'loading' });
    try {
      const cached = this.preloaded.get(clipId) ?? null;
      this.preloaded.delete(clipId);
      const element = cached ?? new Audio(url);
      if (cached) element.currentTime = 0;
      this.element = element;
      element.volume = this.state.volume;
      const finish = (failed: boolean) => {
        if (version !== this.generation) return;
        this.stop();
        if (!failed) this.finishListeners.forEach(fn => fn(clipId));
        if (failed) this.publish({ status: 'error' });
      };
      element.onended = () => finish(false);
      element.onerror = () => finish(true);
      element.onplaying = () => {
        if (version !== this.generation) return;
        audioManager.setVoiceActive(true);
        this.publish({ status: 'playing' });
      };
      // Invoke within the click gesture; do not wait for WebAudio before HTML media play.
      const playing = element.play();
      void audioManager.unlock();
      await playing;
      if (version !== this.generation) return;
      audioManager.setVoiceActive(true);
      this.publish({ status: 'playing' });
    } catch {
      if (version !== this.generation) return;
      this.stop();
      this.publish({ status: 'error' });
    }
  }
  stop() {
    this.generation++;
    const element = this.element;
    this.element = null;
    if (element) {
      element.onplaying = null; element.onended = null; element.onerror = null;
      element.pause(); element.removeAttribute('src'); element.load();
    }
    audioManager.setVoiceActive(false);
    this.publish({ clipId: null, status: 'idle' });
  }
}
export const voiceManager = new VoiceManager();
