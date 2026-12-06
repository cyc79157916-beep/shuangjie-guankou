import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import inventory from '../../content/audio/phase3-dialogue-inventory.json';
import assets from '../../content/audio/phase3-dialogue-assets.json';
import { dialogueIds } from '../../src/audio/voiceCatalog';
const chapters = [1,2,3,4,5].flatMap(n => JSON.parse(readFileSync(`content/v3/chapters/chapter${n}.json`, 'utf8')).choicePoints);
it('every reviewed line has an audible valid WAV and narration binds to its actual beat', () => {
  expect(inventory.items).toHaveLength(177);
  for (const item of inventory.items) {
    const asset = (assets.items as Record<string, {status:string;file:string;speaker:string}>)[item.id];
    expect(asset.status, item.id).toBe('generated');
    expect(asset.speaker).toBe(item.speaker);
    const wav=readFileSync('public/assets/audio/phase3/dialogue/'+asset.file);
    expect(wav.toString('ascii',0,4)).toBe('RIFF'); expect(wav.readUInt32LE(24)).toBe(24000);
    let data=Buffer.alloc(0);
    for(let o=12;o+8<=wav.length;){const size=wav.readUInt32LE(o+4);if(wav.toString('ascii',o,o+4)==='data')data=wav.subarray(o+8,o+8+size);o+=8+size+size%2;}
    let energy=0;for(let o=0;o+1<data.length;o+=2)energy+=(data.readInt16LE(o)/32768)**2;
    expect(data.length,item.id).toBeGreaterThan(1000);expect(Math.sqrt(energy/(data.length/2)),item.id).toBeGreaterThan(.001);
    if(item.source==='narration') {
      const cp=chapters.find(c=>c.id===item.choicePoint), beats=cp.narration.split('\n').filter(Boolean);
      expect(beats['beatIndex' in item ? item.beatIndex! : -1]).toContain(item.text);
    }
  }
});
it('wife, investigator and continuous NPC lines never use protagonist fallback', () => {
  for(const [cp,speaker] of [['CP5-2B','王雅芝'],['CP5-4B','陈组长'],['CP3-3B','钱芳']])
    expect(inventory.items.filter(i=>i.choicePoint===cp&&i.source==='narration').every(i=>i.speaker===speaker)).toBe(true);
});
it('matches current branch text and nested choice, without speaking unchosen or action-only variants', () => {
  expect(dialogueIds('CP2-2B','option','『行，到时候聊聊。』','A')).toEqual(['dialogue-ch2-CP2-2B-afterAccept-A-1']);
  expect(dialogueIds('CP4-1B','option','（进入包间）','A')).toEqual([]);
  expect(dialogueIds('CP4-1A','option','『老张，这事我真不方便，之前是客气。』当场划清','子A')).toHaveLength(1);
  expect(dialogueIds('CP1-3','narration','你点开文件，封面右上角印着『内部资料·注意保密』。')).toEqual([]);
});
