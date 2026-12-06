import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const transitionSource = 'src/presentation/components/ChapterTransition.tsx';
const transitions = [...read(transitionSource).matchAll(/(clean|flawed|risk): \{ min: \d+, text: '([^']+)' \}/g)];
if (transitions.length !== 15) throw new Error('Chapter copy changed: review extraction before generating.');
const lines = [{
  id: 'opening', category: '开场', text: '走进李明远的双节。在人情与原则之间，作出你的选择。',
  source: 'src/pages/HomePage.tsx：开场导语（合并换行）', role: '纪实旁白',
}];
for (let i = 0; i < transitions.length; i++) {
  const [, tier, text] = transitions[i];
  lines.push({ id: 'chapter-' + (Math.floor(i / 3) + 1) + '-' + tier, category: '章间旁白',
    text, source: transitionSource + '：CHAPTER_DATA.' + (Math.floor(i / 3) + 1) + '.transitions.' + tier, role: '纪实旁白' });
}
for (let ch = 1; ch <= 5; ch++) {
  const source = 'content/v3/chapters/chapter' + ch + '.json';
  for (const cp of JSON.parse(read(source)).choicePoints) {
    if (!cp.stageMonologue) continue;
    for (const tier of ['clean', 'flawed', 'risk']) {
      lines.push({ id: 'monologue-' + cp.id + '-' + tier, category: '关键独白',
        text: cp.stageMonologue[tier].text, source: source + '：' + cp.id + '.stageMonologue.' + tier, role: '李明远内心独白' });
    }
  }
}
const endingSource = 'content/v3/rules/ending-matrix.json';
for (const [id, ending] of Object.entries(JSON.parse(read(endingSource)).endingMatrix)) {
  lines.push({ id: 'ending-' + id, category: '结局', text: ending.title + '。' + ending.description,
    source: endingSource + '：' + id + '.title/description', role: '纪实旁白' });
}
const sampleIds = ['opening', 'chapter-1-clean', 'monologue-CP5-1-clean'];
const catalog = {
  style: '沉稳纪实', status: '录音稿待审；系统合成样段待听感确认',
  voice: 'Microsoft Kangkang', rate: -1,
  clips: lines.map(line => ({ ...line, sample: sampleIds.includes(line.id),
    ...(sampleIds.includes(line.id) ? { file: line.id + '.wav' } : {}) })),
};
fs.mkdirSync(path.join(root, 'content/audio'), { recursive: true });
fs.writeFileSync(path.join(root, 'content/audio/voice-drafts.json'), JSON.stringify(catalog, null, 2) + '\n');
fs.writeFileSync(path.join(root, 'design/第二阶段配音稿-2026-09-22.md'),
  '# 第二阶段配音稿（待审）\n\n风格：沉稳纪实。原有可见文字仅合并换行，不改写处分结论。系统样段不是最终配音。\n\n' +
  catalog.clips.map(c => '## ' + c.id + ' · ' + c.category + '\n\n角色：' + c.role + '\n\n来源：' + c.source +
    '\n\n' + c.text + '\n\n状态：' + (c.sample ? '制作系统合成样段，待试听确认' : '稿件待审，暂不批量录制')).join('\n\n') + '\n');
console.log(JSON.stringify({ drafts: lines.length, samples: sampleIds }));
