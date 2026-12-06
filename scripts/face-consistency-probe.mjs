// 脸模一致性探测：用已生成角色肖像做参考图编辑，验证面部保持一致
// 用法：node scripts/face-consistency-probe.mjs
import fs from 'node:fs';

const API = 'https://api.yhlxj.ai/v1/images/edits';
const KEY = process.env.IMAGE_API_KEY;
if (!KEY) throw new Error('IMAGE_API_KEY is required');

async function edit(refPath, prompt, out) {
  const form = new FormData();
  form.append('model', 'gpt-image-2.5');
  form.append('image', new Blob([fs.readFileSync(refPath)]), path2name(refPath));
  form.append('prompt', prompt);
  form.append('size', '1536x1024');
  const res = await fetch(API, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}` },
    body: form,
  });
  if (!res.ok) throw new Error(`${res.status}: ${await res.text()}`);
  const data = await res.json();
  fs.writeFileSync(out, Buffer.from(data.data[0].b64_json, 'base64'));
  console.log('✅', out);
}
function path2name(p) { return p.split(/[\\/]/).pop(); }

await edit(
  'assets-src/characters/zhang-wei-warm-real.png',
  '保持参考照片中男子的面部特征、发型、体型完全不变（同一个人），生成新场景：中秋家宴上，他端着酒杯凑到身边人耳边低声说话，笑容热络带讨好，写实摄影质感，电视剧剧照风格，暖黄灯光，无文字无水印。',
  'test-results/face-probe-zhangwei.png',
);
console.log('done');
