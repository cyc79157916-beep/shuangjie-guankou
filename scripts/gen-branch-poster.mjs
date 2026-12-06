#!/usr/bin/env node
/** 调用 yhlxj.ai 中转站 gpt-image-2 生成《双节·关口》剧情分支图海报（深蓝夜色电影感） */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const API_URL = 'https://api.yhlxj.ai/v1/images/generations';
const API_KEY = process.env.IMAGE_API_KEY;
if (!API_KEY) throw new Error('IMAGE_API_KEY is required');
const MODEL = 'gpt-image-2';
const OUT_DIR = 'output/posters';

const PROMPT = `竖版互动剧情导览海报，电影感写实插画风格，深沉神秘的氛围。主色调为藏青、墨蓝的深夜色调，辅以金色暖光点缀，不用任何红色。高品质电影海报构图，印刷级分辨率，所有中文文字必须准确无误、清晰可读。

【顶部】深蓝色夜空，一轮明月和几枝桂花，画面顶部居中是金色书法体大字标题「双节·关口」，标题下方一行白色小字副标题「剧情分支全图 · 每一次选择都改变命运」。

【中部主体】一幅发光的命运分支图，俯视与平视结合的超现实构图：画面左下方，一名穿白衬衫黑西裤的中年男子背影，手提公文包，站在唯一一条发光的石板路起点上；这条路向前不断分叉——沿途经过五道依次排列的中式门框节点，每道门框上方只挂一块牌匾（不要任何其他小招牌、竖匾或装饰性文字牌），五块牌匾从左下到右上依次写着「① 节前·日常」「② 中秋·人情」「③ 空档·暗涌」「④ 国庆·深陷」「⑤ 节后·代价」，文字为端正的金色楷书，清晰准确；每穿过一道门，道路就分出两三条更细的蜿蜒发光小径，小径旁悬挂着几盏竖长的米白色灯笼，灯笼上只写两个字加一个问号，分别为「月饼？」「红包？」「饭局？」「来电？」「酒杯？」「诱惑？」；最终所有小径汇聚向画面右侧一座中式塔楼，塔楼有且仅有六层，每层一扇门、每扇门楣只有一块牌匾，六块牌匾自上而下依次为「完美结局」「警钟长鸣」「党内警告」「撤职察看」「开除党籍」「醉驾追责」，不重复、不多不少；最顶层「完美结局」的大门散发耀眼金光，其余各层依次更加昏暗、半掩在雾气中，神秘莫测。

【底部】画面最下方约五分之一区域：一块纯净的深藏青色（接近 #0F1F38）平整面板区域，仅有极淡的暗纹，没有任何图案元素或文字，这是留白区域，后续用于放置二维码信息卡片；面板上方边缘有一行居中的金色小字「36 个抉择点 · 23 个成就 · 8 条暗线 · 15 段内心戏 · 多周目才看得清全貌」。

整体氛围：深夜、月光、雾气、发光的路径，神秘深沉而庄重，无水印。`;

mkdirSync(OUT_DIR, { recursive: true });

console.log('[branch] 调用 yhlxj gpt-image-2 生成中（约 1-3 分钟）...');
const res = await fetch(API_URL, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${API_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ model: MODEL, prompt: PROMPT, size: '1024x1536', n: 1 }),
});

if (!res.ok) {
  const text = await res.text();
  console.error(`[branch] API 错误 ${res.status}: ${text}`);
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
  console.error('[branch] 响应中无图片数据:', JSON.stringify(data).slice(0, 500));
  process.exit(1);
}

const file = path.join(OUT_DIR, 'branch-base-v3.png');
writeFileSync(file, buffer);
console.log(`[branch] 底图已保存: ${file} (${(buffer.length / 1024).toFixed(0)}KB)`);
