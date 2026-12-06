import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioManager, AUDIO_STORAGE_KEY } from '../../src/audio/audioManager';

class Param {
  value = 0;
  setValueAtTime(value: number) { this.value = value; }
  linearRampToValueAtTime(value: number) { this.value = value; }
  exponentialRampToValueAtTime(value: number) { this.value = value; }
  setTargetAtTime(value: number) { this.value = value; }
  cancelScheduledValues() {}
}
class Gain {
  gain = new Param();
  connect() { return this; }
  disconnect = vi.fn();
}
class Osc {
  frequency = new Param();
  type = 'sine';
  onended: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  disconnect = vi.fn();
  connect(gain: Gain) { return gain; }
}
class Context {
  static instances: Context[] = [];
  currentTime = 0;
  state = 'suspended';
  destination = {};
  gains: Gain[] = [];
  oscillators: Osc[] = [];
  onstatechange: (() => void) | null = null;
  constructor() { Context.instances.push(this); }
  createGain() { const n = new Gain(); this.gains.push(n); return n; }
  createOscillator() { const n = new Osc(); this.oscillators.push(n); return n; }
  resume = vi.fn(async () => { this.state = 'running'; this.onstatechange?.(); });
  suspend = vi.fn(async () => { this.state = 'suspended'; });
  close = vi.fn(async () => { this.state = 'closed'; });
}
let manager: AudioManager;
let storage: Map<string, string>;
beforeEach(() => {
  vi.useFakeTimers();
  Context.instances = [];
  storage = new Map();
  vi.stubGlobal('window', { AudioContext: Context });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  manager = new AudioManager();
});
afterEach(() => { manager.dispose(); vi.useRealTimers(); vi.unstubAllGlobals(); });
const unlock = async () => { manager.unlock(); await Promise.resolve(); return Context.instances[0]; };

describe('audio playback lifecycle', () => {
  it('does not create or queue audio before a user gesture', () => {
    manager.playScene('office-ch1'); manager.playSfx('siren');
    expect(Context.instances).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('starts music on unlock and does not duplicate a loop on same scene', async () => {
    manager.playScene('office-ch1');
    const c = await unlock();
    expect(c.oscillators.length).toBeGreaterThan(0);
    const count = c.oscillators.length;
    manager.playScene('office-ch1'); manager.unlock();
    expect(c.oscillators.length).toBe(count);
    expect(vi.getTimerCount()).toBe(1);
  });
  it('mute, change chapter, then unmute restores the latest chapter', async () => {
    manager.playScene('office-ch1'); const c = await unlock();
    manager.setEnabled(false);
    const count = c.oscillators.length;
    manager.playScene('mid-autumn'); manager.playSfx('message');
    expect(c.oscillators.length).toBe(count);
    expect(vi.getTimerCount()).toBe(0);
    manager.setEnabled(true); await Promise.resolve();
    expect(c.oscillators.length).toBeGreaterThan(count);
    expect(c.oscillators[count].frequency.value).toBe(196);
    expect(vi.getTimerCount()).toBe(1);
  });
  it('background pauses scheduling, foreground restores it, leave scene stops it', async () => {
    manager.playScene('office-ch1'); const c = await unlock();
    manager.setHidden(true);
    expect(c.suspend).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    const count = c.oscillators.length;
    manager.playSfx('siren');
    expect(c.oscillators.length).toBe(count);
    manager.setHidden(false); await Promise.resolve();
    expect(vi.getTimerCount()).toBe(1);
    manager.playScene(null);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('independent music volume leaves SFX available and persists preferences', async () => {
    manager.playScene('office-ch1'); const c = await unlock();
    manager.setMusicVolume(0); manager.setSfxVolume(0.7);
    expect(c.gains[0].gain.value).toBe(0);
    expect(c.gains[1].gain.value).toBe(0.7);
    const count = c.oscillators.length;
    manager.playSfx('choice');
    expect(c.oscillators.length).toBeGreaterThan(count);
    expect(JSON.parse(storage.get(AUDIO_STORAGE_KEY)!)).toEqual({ enabled: true, musicVolume: 0, sfxVolume: 0.7 });
  });
  it('repeated effect calls cannot stack sirens and dismissal stops active SFX', async () => {
    const c = await unlock();
    manager.playSfx('siren'); const count = c.oscillators.length;
    manager.playSfx('siren');
    expect(c.oscillators.length).toBe(count);
    expect(count).toBe(2);
    manager.stopSfx();
    expect(c.oscillators[0].stop).toHaveBeenLastCalledWith(0.06);
  });
  it('handles corrupted preferences and blocked storage without breaking gameplay', () => {
    storage.set(AUDIO_STORAGE_KEY, 'null');
    manager = new AudioManager();
    expect(manager.getSettings().musicVolume).toBe(0.35);
    vi.stubGlobal('localStorage', { getItem: () => '{', setItem: () => { throw Error('denied'); } });
    manager = new AudioManager();
    expect(() => manager.setEnabled(false)).not.toThrow();
    expect(manager.getSettings().enabled).toBe(false);
  });
  it('ignores invalid volume input and clamps finite values', () => {
    manager.setMusicVolume(NaN); manager.setSfxVolume(Infinity);
    expect(manager.getSettings()).toEqual({ enabled: true, musicVolume: 0.35, sfxVolume: 0.4 });
    manager.setMusicVolume(5); manager.setSfxVolume(-2);
    expect(manager.getSettings().musicVolume).toBe(1);
    expect(manager.getSettings().sfxVolume).toBe(0);
  });
  it('unsupported AudioContext and failed resume remain nonfatal', async () => {
    vi.stubGlobal('window', {});
    expect(() => manager.unlock()).not.toThrow();
    vi.stubGlobal('window', { AudioContext: Context });
    await unlock();
    const c = Context.instances[0];
    c.state = 'suspended';
    c.resume.mockRejectedValueOnce(Error('denied'));
    expect(() => manager.unlock()).not.toThrow();
    await Promise.resolve(); await Promise.resolve();
  });
  it('disposes all timers and allows StrictMode lifecycle restart', async () => {
    manager.playScene('office-ch1'); const c = await unlock();
    manager.dispose();
    expect(c.close).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    await unlock();
    expect(Context.instances).toHaveLength(2);
    expect(vi.getTimerCount()).toBe(1);
  });
});

it('first preview waits for a suspended browser context to resume', async () => {
  manager.unlock();
  const c = Context.instances[0];
  c.state = 'suspended';
  let release!: () => void;
  c.resume.mockImplementationOnce(() => new Promise<void>(resolve => {
    release = () => { c.state = 'running'; resolve(); };
  }));
  const preview = manager.previewSfx('message');
  expect(c.oscillators).toHaveLength(0);
  release();
  expect(await preview).toBe(true);
  expect(c.oscillators).toHaveLength(2);
});
it('preview cancelled by mute or disposal cannot play stale sound', async () => {
  manager.unlock(); const c = Context.instances[0];
  c.state = 'suspended';
  let release!: () => void;
  c.resume.mockImplementationOnce(() => new Promise<void>(resolve => {
    release = () => { c.state = 'running'; resolve(); };
  }));
  const preview = manager.previewSfx('message');
  manager.setEnabled(false); manager.dispose(); release();
  expect(await preview).toBe(false);
  expect(c.oscillators).toHaveLength(0);
});
it('external browser suspension clears scheduler and running state restarts it', async () => {
  manager.playScene('office-ch1'); const c = await unlock();
  c.state = 'suspended'; c.onstatechange?.();
  expect(vi.getTimerCount()).toBe(0);
  c.state = 'running'; c.onstatechange?.();
  expect(vi.getTimerCount()).toBe(1);
});

it('voice ducks music to a quarter and restores the latest user volume and softens SFX', async () => {
  const c = await unlock();
  manager.setMusicVolume(0.8); manager.setSfxVolume(0.6);
  manager.setVoiceActive(true);
  expect(c.gains[0].gain.value).toBeCloseTo(0.2);
  expect(c.gains[1].gain.value).toBeCloseTo(0.45);
  manager.setMusicVolume(0.4);
  expect(c.gains[0].gain.value).toBeCloseTo(0.1);
  manager.setVoiceActive(false);
  expect(c.gains[0].gain.value).toBeCloseTo(0.4);
  expect(manager.getSettings().musicVolume).toBe(0.4);
});
