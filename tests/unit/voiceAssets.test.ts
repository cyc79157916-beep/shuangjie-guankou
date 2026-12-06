import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import catalog from '../../content/audio/voice-drafts.json';
import endings from '../../content/v3/rules/ending-matrix.json';
import phase3 from '../../content/audio/phase3-voice-samples.json';
import phase3Plan from '../../content/audio/phase3-voice-plan.json';
import phase3Inventory from '../../content/audio/phase3-dialogue-inventory.json';
import phase3Mix from '../../content/audio/phase3-mix-config.json';
it('includes sourced opening, 15 chapter branches, 3 monologues and six endings', () => {
  expect(catalog.clips).toHaveLength(25);
  expect(new Set(catalog.clips.map(c => c.id)).size).toBe(25);
  expect(catalog.clips.filter(c => c.sample)).toHaveLength(25);
  for (const [id, ending] of Object.entries(endings.endingMatrix)) {
    expect(catalog.clips.find(c => c.id === 'ending-' + id)?.text).toBe(ending.title + '。' + ending.description);
  }
});
it('sample WAVs contain audible nonclipped PCM rather than silent placeholders', () => {
  for (const clip of catalog.clips.filter(c => c.sample)) {
    const wav = readFileSync('public/assets/audio/voice/' + clip.file);
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.toString('ascii', 8, 12)).toBe('WAVE');
    const sampleRate = wav.readUInt32LE(24);
    let offset = 12, data: Buffer | undefined;
    while (offset + 8 <= wav.length) {
      const size = wav.readUInt32LE(offset + 4);
      if (wav.toString('ascii', offset, offset + 4) === 'data') data = wav.subarray(offset + 8, offset + 8 + size);
      offset += 8 + size + (size % 2);
    }
    expect(data).toBeDefined();
    let peak = 0, energy = 0;
    for (let i = 0; i + 1 < data!.length; i += 2) {
      const sample = data!.readInt16LE(i);
      peak = Math.max(peak, Math.abs(sample)); energy += sample * sample;
    }
    expect(data!.length / (sampleRate * 2)).toBeGreaterThan(3);
    expect(peak).toBeGreaterThan(300);
    expect(peak).toBeLessThanOrEqual(32768);
    expect(Math.sqrt(energy / (data!.length / 2))).toBeGreaterThan(50);
  }
});

it('includes six phase-three character voice samples with valid WAV assets', () => {
  expect(phase3.samples).toHaveLength(6);
  for (const sample of phase3.samples) {
    expect(sample.status).toBe('generated');
    const wav = readFileSync('public/assets/audio/phase3/' + sample.file);
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.toString('ascii', 8, 12)).toBe('WAVE');
    expect(wav.readUInt32LE(24)).toBe(24000);
    expect(wav.readUInt16LE(22)).toBe(1);
  }
});

it('has complete phase-three role, dialogue and mix configuration', () => {
  expect(phase3Plan.speakers).toHaveLength(10);
  expect(phase3Inventory.items.length).toBeGreaterThan(150);
  expect(phase3Inventory.items.every(item => item.speakerId && item.text && item.trigger)).toBe(true);
  expect(phase3Mix.scenes).toHaveLength(7);
  expect(phase3Mix.buses.dialogue.exclusive).toBe(true);
});
