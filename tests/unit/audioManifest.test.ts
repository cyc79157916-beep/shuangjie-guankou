import { describe, it, expect } from 'vitest';
import { loadContent } from '../../src/content/loader';
import { beatCue, MESSAGE_BEATS, CALL_BEATS, CHAPTER_MUSIC, MUSIC } from '../../src/audio/audioManifest';

describe('sound cues match the delivered script', () => {
  const chapters = loadContent().chapters;
  it('has distinct music and communication cues in all five chapters', () => {
    expect(new Set(CHAPTER_MUSIC).size).toBe(5);
    for (const ch of chapters) {
      expect(MUSIC[CHAPTER_MUSIC[ch.chapter - 1]].notes.length).toBeGreaterThan(0);
      expect(ch.choicePoints.some(cp => MESSAGE_BEATS[cp.id] || CALL_BEATS[cp.id])).toBe(true);
    }
  });
  it('each configured beat is an actual received message or incoming call', () => {
    const cps = chapters.flatMap(ch => ch.choicePoints);
    for (const [mapping, pattern] of [
      [MESSAGE_BEATS, /发来微信|发微信|群里发了个通知|手机在桌上震了一下/],
      [CALL_BEATS, /打来电话|打电话来/],
    ] as const) {
      for (const [id, indices] of Object.entries(mapping)) {
        const cp = cps.find(item => item.id === id);
        expect(cp, id).toBeDefined();
        const beats = cp!.narration.split('\n').map(s => s.trim()).filter(Boolean);
        for (const index of indices) expect(beats[index], id + ':' + index).toMatch(pattern);
      }
    }
  });
  it('covers all explicitly received messages/calls without triggering on mentions', () => {
    for (const cp of chapters.flatMap(ch => ch.choicePoints)) {
      cp.narration.split('\n').map(s => s.trim()).filter(Boolean).forEach((line, index) => {
        if (/发来微信|发微信|群里发了个通知|手机在桌上震了一下/.test(line)) expect(beatCue(cp.id, index)).toBe('message');
        if (/打来电话|打电话来/.test(line)) expect(beatCue(cp.id, index)).toBe('call');
      });
    }
    expect(beatCue('CP3-3', 3)).toBeNull(); // Adding a contact is not an incoming message.
    expect(beatCue('CP1-3', 0, true)).toBeNull(); // Nested dialogue is a different beat.
  });
});
