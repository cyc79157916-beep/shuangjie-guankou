export const MUSIC = {
  welcome: { notes: [146.83, 220, 293.66, 329.63, 293.66, 220], beat: 1.7 },
  'office-ch1': { notes: [146.83, 220, 293.66, 0, 261.63, 220, 164.81, 0], beat: 1.5 },
  'mid-autumn': { notes: [196, 246.94, 293.66, 392, 329.63, 293.66, 246.94, 0], beat: 1.6 },
  'balcony-night': { notes: [164.81, 0, 220, 246.94, 0, 196, 164.81, 0], beat: 1.9 },
  'club-entrance': { notes: [146.83, 0, 174.61, 220, 0, 164.81, 146.83, 0], beat: 1.4 },
  interrogation: { notes: [130.81, 0, 196, 0, 146.83, 0, 130.81, 0], beat: 2 },
  'ending-clean': { notes: [196, 246.94, 293.66, 392, 293.66, 246.94, 196, 0], beat: 1.8 },
  'ending-risk': { notes: [164.81, 196, 246.94, 0, 220, 196, 164.81, 0], beat: 1.8 },
  'ending-severe': { notes: [130.81, 0, 164.81, 0, 146.83, 0, 130.81, 0], beat: 2.2 },
} as const;
export type AudioScene = keyof typeof MUSIC;
export const CHAPTER_MUSIC: AudioScene[] = ['office-ch1', 'mid-autumn', 'balcony-night', 'club-entrance', 'interrogation'];
export type AudioSfx = 'advance' | 'choice' | 'message' | 'call' | 'chapter' | 'stage' | 'darkline' | 'reflection' | 'ending-clean' | 'ending-risk' | 'ending-severe' | 'siren';
export const CUES: Record<Exclude<AudioSfx, 'siren'>, readonly number[]> = {
  advance: [420], choice: [320, 400], message: [660, 880], call: [440, 660, 440, 660],
  chapter: [196, 293.66], stage: [220, 164.81], darkline: [146.83, 130.81],
  reflection: [196, 164.81], 'ending-clean': [196, 246.94, 293.66],
  'ending-risk': [164.81, 196, 146.83], 'ending-severe': [130.81, 146.83, 98],
};
// Explicit beat cues: only text which actually contains a received message.
export const MESSAGE_BEATS: Record<string, readonly number[]> = {
  'CP1-3': [0], 'CP1-5': [2, 3],
  'CP3-2': [0], 'CP3-3B': [0], 'CP3-5': [2, 3, 4],
  'CP4-4': [1], 'CP4-5': [0], 'CP4-6': [1, 2, 3],
  'CP5-1': [0], 'CP5-4': [0], 'CP5-5': [2, 3, 4],
};
export const CALL_BEATS: Record<string, readonly number[]> = {
  'CP1-2': [0], 'CP2-5': [0], 'CP5-3': [0],
};
export function beatCue(cpId: string, beat: number, nested = false): 'message' | 'call' | null {
  if (nested) return null;
  if (MESSAGE_BEATS[cpId]?.includes(beat)) return 'message';
  return CALL_BEATS[cpId]?.includes(beat) ? 'call' : null;
}
export function endingMusic(id: string): AudioScene {
  return id === 'E1' ? 'ending-clean' : ['E2', 'E3', 'E4'].includes(id) ? 'ending-risk' : 'ending-severe';
}
