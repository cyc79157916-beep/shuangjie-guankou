import inventory from '../../content/audio/phase3-dialogue-inventory.json';
import assets from '../../content/audio/phase3-dialogue-assets.json';
import catalog from '../../content/audio/voice-drafts.json';
import phase3Catalog from '../../content/audio/phase3-voice-samples.json';
export const dialogueClips = inventory.items.map(item => ({...item,
  category: item.source === 'innerVoice' ? '人物内心戏' : '第' + item.chapter + '章对白',
  role: item.speaker + (item.source === 'option' ? ' · 选中后对白' : ''),
  ...((assets.items as Record<string, { file: string; voice?: string; speed?: number; status: string }>)[item.id] || {}),
  voice: (assets.items as Record<string, {voice?: string}>)[item.id]?.voice || '',
  speed: (assets.items as Record<string, {speed?: number}>)[item.id]?.speed || 1,
}));
export function dialogueIds(cpId: string, source: string, text: string, optionId?: string) {
  return dialogueClips.filter(c => c.choicePoint === cpId && c.source === source &&
    (!optionId || ('optionId' in c && c.optionId === optionId)) && text.includes(c.text)).map(c => c.id);
}
export function innerVoiceId(text: string) {
  return dialogueClips.find(c => c.source === 'innerVoice' && c.text === text)?.id;
}
export const voiceClips = catalog.clips;
export const phase3VoiceClips = phase3Catalog.samples.filter(sample => sample.status === 'generated').map(sample => ({
  ...sample,
  category: '第三阶段角色',
  role: '人物对白样段',
}));
export const voiceNames: Record<string, string> = {
  'Chinese (Mandarin)_Reliable_Executive': '沉稳高管',
  'Chinese (Mandarin)_Gentleman': '温润男声',
  'Chinese (Mandarin)_Sincere_Adult': '真诚青年',
  'Chinese (Mandarin)_Radio_Host': '电台男主播',
  'Chinese (Mandarin)_Male_Announcer': '播报男声',
  'Chinese (Mandarin)_Lyrical_Voice': '抒情男声',
  'Chinese (Mandarin)_News_Anchor': '新闻女声',
  'Chinese (Mandarin)_Mature_Woman': '成熟女声',
  'Chinese (Mandarin)_Wise_Women': '阅历中年女声',
  'Chinese (Mandarin)_Warm_Girl': '年轻轻快女声',
};
export function voiceClip(id: string) { return voiceClips.find(c => c.id === id); }
export function phase3VoiceClip(id: string) { return phase3VoiceClips.find(c => c.id === id); }
export function voiceUrl(id: string) {
  const dialogue = dialogueClips.find(c => c.id === id);
  if (dialogue?.status === 'generated') return import.meta.env.BASE_URL + 'assets/audio/phase3/dialogue/' + dialogue.file;
  const clip = voiceClip(id);
  if (clip) return import.meta.env.BASE_URL + 'assets/audio/voice/' + clip.file;
  const phase3 = phase3VoiceClip(id);
  return phase3 ? import.meta.env.BASE_URL + 'assets/audio/phase3/' + phase3.file : null;
}
export function voiceTitle(id: string) {
  const dialogue = dialogueClips.find(c => c.id === id);
  if (dialogue) return dialogue.choicePoint + ' · ' + dialogue.speaker;
  if (id === 'opening') return '开场';
  const phase3 = phase3VoiceClip(id);
  if (phase3) return phase3.speaker + ' · 第三阶段样段';
  const tierNames: Record<string, string> = { clean: '清正', flawed: '有瑕疵', risk: '风险' };
  const chapter = id.match(/^chapter-(\d)-(clean|flawed|risk)$/);
  if (chapter) return '第' + chapter[1] + '章 · ' + tierNames[chapter[2]];
  const mono = id.match(/^monologue-CP5-1-(clean|flawed|risk)$/);
  if (mono) return '李明远独白 · ' + tierNames[mono[1]];
  return voiceClip(id)?.text.split('。')[0] || id;
}
