import { SceneTrack, recordedMusic, mixBuses, type EnvironmentScene } from './sceneTracks';
import { CUES, MUSIC, type AudioScene, type AudioSfx } from './audioManifest';
export type { AudioScene, AudioSfx } from './audioManifest';
export type AudioSettings = { enabled: boolean; musicVolume: number; sfxVolume: number };
export const AUDIO_STORAGE_KEY = 'shuangjie-audio-settings';
const DEFAULTS: AudioSettings = { enabled: true, musicVolume: 0.35, sfxVolume: 0.4 };
const DEFAULT_ENVIRONMENT_VOLUME = 0.38;
const volume = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;

function readSettings(): AudioSettings {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(AUDIO_STORAGE_KEY) || '{}');
    const p = raw && typeof raw === 'object' ? raw as Partial<AudioSettings> : {};
    return { enabled: typeof p.enabled === 'boolean' ? p.enabled : DEFAULTS.enabled,
      musicVolume: volume(p.musicVolume, DEFAULTS.musicVolume), sfxVolume: volume(p.sfxVolume, DEFAULTS.sfxVolume) };
  } catch { return { ...DEFAULTS }; }
}

/** Procedural score and soft cues; no network, asset download or story-state mutation. */
export class AudioManager {
  private musicTrack = new SceneTrack();
  private environmentTrack = new SceneTrack();
  private environmentVolume = (() => {
    try {
      const raw = localStorage.getItem('shuangjie-environment-volume');
      if (raw === null || Number(raw) === 0.22) return DEFAULT_ENVIRONMENT_VOLUME;
      return volume(Number(raw), DEFAULT_ENVIRONMENT_VOLUME);
    } catch { return DEFAULT_ENVIRONMENT_VOLUME; }
  })();
  getEnvironmentVolume = () => this.environmentVolume;
  setEnvironmentVolume(value: number) {
    this.environmentVolume = volume(value, this.environmentVolume);
    try { localStorage.setItem('shuangjie-environment-volume', String(this.environmentVolume)); } catch { /* session only */ }
    this.applyVolumes(); this.startTracks(); this.listeners.forEach(fn => fn());
  }
  playEnvironment(scene: EnvironmentScene | null) {
    this.environmentTrack.setSource(scene ? import.meta.env.BASE_URL + 'assets/audio/phase3/environment/' + scene + '.wav' : null);
    this.applyVolumes(); this.startTracks();
  }
  private startTracks() {
    if (!this.unlocked || this.hidden || !this.settings.enabled) return;
    if (this.settings.musicVolume) this.musicTrack.start(); else this.musicTrack.pause();
    if (this.environmentVolume) this.environmentTrack.start(); else this.environmentTrack.pause();
  }
  private context: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private settings = readSettings();
  private scene: AudioScene | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextNote = 0;
  private noteIndex = 0;
  private unlocked = false;
  private hidden = false;
  private voiceActive = false;
  private nodes = new Map<OscillatorNode, { gain: GainNode; bus: 'music' | 'sfx' }>();
  private listeners = new Set<() => void>();
  private lastCue = new Map<string, number>();
  getSettings = () => this.settings;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private persist() {
    try { localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(this.settings)); } catch { /* private mode keeps session settings */ }
    this.listeners.forEach(listener => listener());
  }
  private ensureContext() {
    if (this.context) return this.context;
    try {
      if (typeof window === 'undefined') return null;
      const Ctx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.context = new Ctx();
      this.musicGain = this.context.createGain();
      this.sfxGain = this.context.createGain();
      this.musicGain.connect(this.context.destination);
      this.sfxGain.connect(this.context.destination);
      this.context.onstatechange = () => {
        if (this.context?.state === 'running') { this.applyVolumes(); this.startMusic(); }
        else { this.clearTimer(); this.musicTrack.pause(); this.environmentTrack.pause(); }
      };
      this.applyVolumes();
      return this.context;
    } catch {
      this.context = null;
      return null; // Sound must never prevent a choice or page transition.
    }
  }
  async unlock(): Promise<boolean> {
    if (!this.settings.enabled || this.hidden) return false;
    this.unlocked = true;
    this.applyVolumes(); this.startTracks();
    const c = this.ensureContext();
    if (!c) return false;
    try {
      if (c.state !== 'running') await c.resume();
      if (this.context !== c || !this.settings.enabled || this.hidden) return false;
      this.applyVolumes();
      this.startMusic();
      return c.state === 'running';
    } catch { return false; } // A later click may retry browser permission.
  }
  async previewSfx(id: AudioSfx): Promise<boolean> {
    if (!await this.unlock() || !this.settings.sfxVolume) return false;
    this.playSfx(id);
    return true;
  }
  setVoiceActive(active: boolean) {
    this.voiceActive = active;
    this.applyVolumes();
  }
  private applyVolumes() {
    const trackAudible = this.settings.enabled && !this.hidden;
    this.musicTrack.setVolume(trackAudible ? this.settings.musicVolume * (this.voiceActive ? mixBuses.music.duringDialogue : 1) : 0);
    this.environmentTrack.setVolume(trackAudible ? this.environmentVolume * (this.voiceActive ? mixBuses.environment.duringDialogue : 1) : 0);
    if (!this.context || !this.musicGain || !this.sfxGain) return;
    const audible = this.settings.enabled && !this.hidden;
    this.musicGain.gain.setTargetAtTime(audible ? this.settings.musicVolume * (this.voiceActive ? mixBuses.music.duringDialogue : 1) : 0, this.context.currentTime, 0.02);
    this.sfxGain.gain.setTargetAtTime(audible ? this.settings.sfxVolume * (this.voiceActive ? mixBuses.sfx.duringDialogue : 1) : 0, this.context.currentTime, 0.02);
  }
  setEnabled(enabled: boolean) {
    this.settings = { ...this.settings, enabled };
    this.applyVolumes();
    if (!enabled) { this.stopPlayback(); }
    else void this.unlock();
    this.persist();
  }
  setMusicVolume(value: number) {
    this.settings = { ...this.settings, musicVolume: volume(value, this.settings.musicVolume) };
    this.applyVolumes();
    if (!this.settings.musicVolume) { this.clearTimer(); this.stopNodes('music'); }
    else this.startMusic();
    this.startTracks();
    this.persist();
  }
  setSfxVolume(value: number) {
    this.settings = { ...this.settings, sfxVolume: volume(value, this.settings.sfxVolume) };
    this.applyVolumes();
    if (!this.settings.sfxVolume) this.stopNodes('sfx');
    this.persist();
  }
  setHidden(hidden: boolean) {
    this.hidden = hidden;
    this.applyVolumes();
    if (hidden) {
      this.stopPlayback();
      try { void this.context?.suspend().catch(() => {}); } catch { /* optional */ }
    } else if (this.unlocked && this.settings.enabled) void this.unlock();
  }
  playScene(scene: AudioScene | null) {
    if (scene === this.scene) { if (!scene) this.playEnvironment(null); this.startMusic(); return; }
    this.clearTimer();
    this.stopNodes();
    this.scene = scene;
    this.musicTrack.setSource(scene && recordedMusic[scene] ? import.meta.env.BASE_URL + 'assets/audio/phase3/music/' + recordedMusic[scene] : null);
    this.applyVolumes(); this.startTracks();
    if (!scene) this.playEnvironment(null);
    this.noteIndex = 0;
    this.startMusic();
  }
  private startMusic() {
    this.startTracks();
    if (this.scene && recordedMusic[this.scene]) return;
    const c = this.context;
    if (!c || c.state !== 'running' || !this.unlocked || this.hidden ||
        !this.settings.enabled || !this.settings.musicVolume || !this.scene || this.timer) return;
    this.nextNote = c.currentTime + 0.05;
    this.schedule();
    this.timer = setInterval(() => this.schedule(), 150);
  }
  private schedule() {
    const c = this.context;
    if (!c || !this.scene || c.state !== 'running') return;
    const profile = MUSIC[this.scene];
    if (this.nextNote < c.currentTime) this.nextNote = c.currentTime + 0.03;
    while (this.nextNote < c.currentTime + 0.3) {
      const frequency = profile.notes[this.noteIndex % profile.notes.length];
      if (frequency) {
        this.tone(frequency, this.nextNote, profile.beat * 1.8, 0.11, 'music');
        if (this.noteIndex % 4 === 0) this.tone(frequency / 2, this.nextNote, profile.beat * 3, 0.065, 'music');
      }
      this.noteIndex++;
      this.nextNote += profile.beat;
    }
  }
  private tone(frequency: number, start: number, duration: number, level: number, bus: 'music' | 'sfx', sweep?: number) {
    const c = this.context;
    const output = bus === 'music' ? this.musicGain : this.sfxGain;
    if (!c || !output) return;
    try {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, start);
      if (sweep) osc.frequency.linearRampToValueAtTime(sweep, start + duration * 0.5);
      const attack = bus === 'music' ? 0.18 : 0.025;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(level, start + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain).connect(output);
      this.nodes.set(osc, { gain, bus });
      osc.onended = () => { osc.disconnect(); gain.disconnect(); this.nodes.delete(osc); };
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch { /* audio unavailable: keep game usable */ }
  }
  playSfx(id: AudioSfx) {
    const c = this.context;
    if (!c || c.state !== 'running' || !this.unlocked || this.hidden || !this.settings.enabled || !this.settings.sfxVolume) return;
    const now = c.currentTime;
    // Effects can remount in StrictMode; repeated clicks must not create loud stacks.
    if (now - (this.lastCue.get(id) ?? -Infinity) < 0.35) return;
    this.lastCue.set(id, now);
    if (id === 'siren') {
      this.stopNodes('sfx');
      [0, 0.55].forEach(delay => this.tone(520, now + delay, 0.55, 0.16, 'sfx', 760));
      return;
    }
    CUES[id].forEach((frequency, i) => this.tone(frequency, now + i * 0.12,
      id === 'advance' ? 0.1 : 0.38, id === 'advance' ? 0.055 : 0.12, 'sfx'));
  }
  stopSfx() { this.stopNodes('sfx'); }
  private clearTimer() { if (this.timer) clearInterval(this.timer); this.timer = null; }
  private stopNodes(bus?: 'music' | 'sfx') {
    for (const [osc, item] of this.nodes) {
      if (bus && item.bus !== bus) continue;
      try {
        const now = this.context?.currentTime ?? 0;
        item.gain.gain.cancelScheduledValues(now);
        item.gain.gain.setTargetAtTime(0.0001, now, 0.015);
        osc.stop(now + 0.06);
      } catch { /* ended */ }
      this.nodes.delete(osc);
    }
  }
  private stopPlayback() { this.clearTimer(); this.stopNodes(); this.musicTrack.pause(); this.environmentTrack.pause(); }
  dispose() {
    this.stopPlayback();
    if (this.context) {
      this.context.onstatechange = null;
      try { void this.context.close().catch(() => {}); } catch { /* closed */ }
    }
    this.context = null; this.musicGain = null; this.sfxGain = null; this.unlocked = false;
    this.lastCue.clear(); this.musicTrack.dispose(); this.environmentTrack.dispose();
  }
}
export const audioManager = new AudioManager();
