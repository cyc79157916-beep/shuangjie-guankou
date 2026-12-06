import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { VoiceManager } from '../../src/audio/voiceManager';
import { audioManager } from '../../src/audio/audioManager';
class Media {
  static instances: Media[] = [];
  volume = 1;
  onplaying: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  play = vi.fn(async () => {});
  pause = vi.fn();
  load = vi.fn();
  removeAttribute = vi.fn();
  constructor(public src: string) { Media.instances.push(this); }
}
let voice: VoiceManager;
beforeEach(() => {
  Media.instances = [];
  vi.stubGlobal('Audio', Media);
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: vi.fn() });
  vi.spyOn(audioManager, 'unlock').mockResolvedValue(true);
  vi.spyOn(audioManager, 'getSettings').mockReturnValue({ enabled: true, musicVolume: 0.35, sfxVolume: 0.4 });
  vi.spyOn(audioManager, 'setVoiceActive').mockImplementation(() => {});
  voice = new VoiceManager();
});
afterEach(() => { voice.stop(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it('starts only on explicit play and restores music at the end', async () => {
  expect(Media.instances).toHaveLength(0);
  await voice.play('opening', 'opening.wav');
  expect(voice.getState().status).toBe('playing');
  expect(audioManager.setVoiceActive).toHaveBeenLastCalledWith(true);
  Media.instances[0].onended!();
  expect(voice.getState().status).toBe('idle');
  expect(audioManager.setVoiceActive).toHaveBeenLastCalledWith(false);
});
it('switching samples stops the old sample and ignores its late callbacks', async () => {
  await voice.play('one', 'one.wav');
  const old = Media.instances[0];
  const ended = old.onended!;
  await voice.play('two', 'two.wav');
  ended();
  expect(old.pause).toHaveBeenCalled();
  expect(old.removeAttribute).toHaveBeenCalledWith('src');
  expect(voice.getState().clipId).toBe('two');
  expect(voice.getState().status).toBe('playing');
});
it('late play resolution after stop cannot restart ducking', async () => {
  const pending = voice.play('one', 'one.wav');
  voice.stop(); await pending;
  expect(voice.getState().status).toBe('idle');
  expect(audioManager.setVoiceActive).toHaveBeenLastCalledWith(false);
});
it('load failure releases media and restores background music', async () => {
  await voice.play('bad', 'missing.wav');
  Media.instances[0].onerror!();
  expect(voice.getState().status).toBe('error');
  expect(audioManager.setVoiceActive).toHaveBeenLastCalledWith(false);
  expect(Media.instances[0].pause).toHaveBeenCalled();
});
it('disabled master or zero voice volume cannot start speech', async () => {
  vi.mocked(audioManager.getSettings).mockReturnValue({ enabled: false, musicVolume: 0.35, sfxVolume: 0.4 });
  await voice.play('one', 'one.wav');
  expect(Media.instances).toHaveLength(0);
  vi.mocked(audioManager.getSettings).mockReturnValue({ enabled: true, musicVolume: 0.35, sfxVolume: 0.4 });
  voice.setVolume(0); await voice.play('one', 'one.wav');
  expect(Media.instances).toHaveLength(0);
});
it('voice volume is independent and persisted; zero stops playback', async () => {
  await voice.play('one', 'one.wav');
  voice.setVolume(0.4);
  expect(Media.instances[0].volume).toBe(0.4);
  expect(localStorage.setItem).toHaveBeenCalledWith('shuangjie-voice-volume', '0.4');
  voice.setVolume(0);
  expect(voice.getState().status).toBe('idle');
});

it('a rejected browser play releases the sample and permits a successful retry', async () => {
  class BlockedMedia extends Media {
    play = vi.fn(async () => { throw new Error('NotAllowedError'); });
  }
  vi.stubGlobal('Audio', BlockedMedia);
  await voice.play('one', 'one.wav');
  expect(voice.getState().status).toBe('error');
  expect(Media.instances[0].pause).toHaveBeenCalled();
  expect(audioManager.setVoiceActive).toHaveBeenLastCalledWith(false);
  vi.stubGlobal('Audio', Media);
  await voice.play('one', 'one.wav');
  expect(voice.getState().status).toBe('playing');
});
it('only natural completion notifies a sequence; stop/error cannot advance it', async () => {
  const finished=vi.fn();voice.onFinished(finished);
  await voice.play('first','first.wav');Media.instances[0].onended!();
  expect(finished).toHaveBeenCalledWith('first');
  await voice.play('second','second.wav');voice.stop();
  await voice.play('bad','bad.wav');Media.instances[2].onerror!();
  expect(finished).toHaveBeenCalledTimes(1);
});
