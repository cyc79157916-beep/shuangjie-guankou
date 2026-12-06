#!/usr/bin/env node
/** 调用 token2u.ai gpt-image-2（edits 接口），把真实二维码作为输入图，直接生成《双节·关口》剧情鱼骨图海报 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const API_URL = 'https://token2u.ai/v1/images/edits';
const API_KEY = process.env.IMAGE_API_KEY;
if (!API_KEY) throw new Error('IMAGE_API_KEY is required');
const MODEL = 'gpt-image-2';
const OUT_DIR = 'output/posters';

const QR_FILE = path.join(OUT_DIR, 'poster-qr.png');

const PROMPT = `竖版剧情导览海报，米白色宣纸质感背景，中国红与金色配色，政务宣传画质感与信息图结合，印刷级分辨率，排版整洁清晰，所有中文文字必须准确无误、清晰可读。

【顶部】深红色横幅，内嵌金色书法体大字标题「《双节·关口》剧情鱼骨图」，其下一行金色小字「每一次选择，都通向不同的结局」。

【中部主体】一幅横向金色鱼骨架信息图，鱼形为抽象锦鲤，鱼头朝右：
- 脊椎骨上有 5 个圆形骨节，从左到右依次标注章节名（每节 4-6 字）：「① 节前·日常」「② 中秋·人情」「③ 空档·暗涌」「④ 国庆·深陷」「⑤ 节后·代价」。
- 每个骨节向上或向下伸出一根鱼骨刺，刺尖挂小卷轴标签，标签上是一个悬念短问句（交替上下排布）：「月饼礼盒，收不收？」「饭局邀约，去不去？」「厚重红包，接不接？」「深夜来电，听不听？」「酒后动车，开不开？」「温柔陷阱，近不近？」。
- 右侧鱼头造型醒目，鱼头旁竖排金色小标题「6 种结局」，下列 6 行红色小字：「完美 · 清正廉洁」「提醒 · 警钟长鸣」「处分 · 党内警告」「严重 · 撤职察看」「开除 · 清除出党」「违法 · 醉驾追责」。

【鱼尾下方一行统计小字】「36 个抉择点 · 23 个成就 · 8 条暗线 · 15 段内心戏」，再下一行更小的字「二周目解锁暗线 · 三周目解锁 NPC 内心戏 · 多周目才看得清全貌」。

【底部】一张白色圆角卡片，卡片左半边原样完整放置我提供的这张二维码图片（保持黑白方块图案完全不变、不得重绘、不得模糊、不得加特效），右半边三行文字：红色加粗「扫码开启你的抉择」、黑色「集齐 20 个以上成就并解锁完美结局」、黑色「即可领取小礼品一份」。

整体构图平衡，留白充分，喜庆而克制，无水印。`;

mkdirSync(OUT_DIR, { recursive: true });

const qrBuffer = readFileSync(QR_FILE);
const form = new FormData();
form.append('model', MODEL);
form.append('image', new Blob([qrBuffer], { type: 'image/png' }), 'poster-qr.png');
form.append('prompt', PROMPT);
form.append('size', '1024x1536');
form.append('n', '1');

console.log('[fishbone] 调用 gpt-image-2 edits 生成中（约 1-3 分钟）...');
const res = await fetch(API_URL, {
  method: 'POST',
  headers: { Authorization: `Bearer ${API_KEY}` },
  body: form,
});

if (!res.ok) {
  const text = await res.text();
  console.error(`[fishbone] API 错误 ${res.status}: ${text}`);
  process.exit(1);
}

const data = await res.json();
const item = data.data[0];
let buffer;
if (item.b64_json) {
  buffer = Buffer.from(item.b64_json, 'base64');
} else if (item.url) {
  buffer = Buffer.from(await (await fetch(item.url)).arrayBuffer());
} else {
  console.error('[fishbone] 响应中无图片数据:', JSON.stringify(data).slice(0, 500));
  process.exit(1);
}

const file = path.join(OUT_DIR, 'fishbone-base.png');
writeFileSync(file, buffer);
console.log(`[fishbone] 底图已保存: ${file} (${(buffer.length / 1024).toFixed(0)}KB)`);
