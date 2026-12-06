import mix from '../../content/audio/phase3-mix-config.json';
export type EnvironmentScene = 'office' | 'home' | 'family-dinner' | 'club' | 'car-night' | 'interrogation';
export function environmentForCP(cp: string): EnvironmentScene {
  if (cp === 'CP5-4B') return 'interrogation';
  if (['CP1-2','CP2-3','CP4-4'].includes(cp)) return 'car-night';
  if (['CP2-2A','CP2-2B','CP2-4'].includes(cp)) return 'family-dinner';
  if (['CP2-5','CP3-3','CP4-1A','CP4-1B','CP4-2A','CP4-2B','CP4-3'].includes(cp)) return 'club';
  if (['CP1-2B','CP1-3','CP2-1','CP2-6','CP4-5','CP4-5B','CP4-6','CP5-2','CP5-2B','CP5-3','CP5-4','CP5-5','CP5-6'].includes(cp)) return 'home';
  return 'office';
}
export const mixBuses = mix.buses;
export const recordedMusic: Record<string, string> = {
  interrogation: 'interrogation.wav', 'ending-severe': 'ending-severe.wav',
};
/** HTML media works with file:// as well as HTTP, without fetch/decode CORS. */
export class SceneTrack {
  private media: HTMLAudioElement | null = null;
  private url: string | null = null;
  private target = 0;
  private fade: ReturnType<typeof setInterval> | null = null;
  private active = false;
  setSource(url: string | null) {
    if (this.url === url) return;
    this.dispose(); this.url = url;
  }
  setVolume(value: number) {
    this.target = Math.max(0, Math.min(1, value));
    if (!this.media || this.fade) return;
    this.fade = setInterval(() => {
      if (!this.media) return this.clearFade();
      const next = this.media.volume + (this.target - this.media.volume) * 0.4;
      this.media.volume = Math.abs(this.target - next) < 0.002 ? this.target : next;
      if (this.media.volume === this.target) this.clearFade();
    }, 30);
  }
  start() {
    if (!this.url || this.active || this.target === 0 || typeof Audio === 'undefined') return;
    try {
      if (!this.media) { this.media = new Audio(this.url); this.media.loop = true; this.media.volume = 0; }
      const media = this.media; this.active = true;
      media.onerror = () => { if (this.media === media) this.pause(); };
      void media.play().catch(() => { if (this.media === media) this.pause(); });
      this.setVolume(this.target);
    } catch { this.active = false; }
  }
  pause() { this.active = false; this.media?.pause(); this.clearFade(); }
  private clearFade() { if (this.fade) clearInterval(this.fade); this.fade = null; }
  dispose() {
    this.pause();
    if (this.media) { this.media.onerror = null; this.media.removeAttribute('src'); this.media.load(); }
    this.media = null; this.url = null;
  }
}
