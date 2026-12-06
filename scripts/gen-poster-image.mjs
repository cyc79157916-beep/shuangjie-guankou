#!/usr/bin/env node
/** 调用 token2u.ai 中转站 gpt-image-2 生成《双节·关口》宣传海报底图（竖版 1024x1536） */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const API_URL = 'https://token2u.ai/v1/images/generations';
const API_KEY = process.env.IMAGE_API_KEY;
if (!API_KEY) throw new Error('IMAGE_API_KEY is required');
const MODEL = 'gpt-image-2';
const OUT_DIR = 'output/posters';

const PROMPT = `竖版党建宣传海报，庄重大气的中国政务宣传画风格，扁平插画质感，印刷级分辨率。

主题：中秋国庆双节廉洁文化教育互动体验推广。

构图（自上而下）：
1. 画面上部中央：金色书法体大字标题「双节·关口」，笔触有力，带细微金箔质感；标题正下方一行较小的金色楷体副标题「中秋·国庆 廉洁警示教育」。
2. 画面中部主体插画：深蓝色渐变夜空中悬挂一轮明亮的金色满月，几颗淡星；满月周围环绕中式红灯笼与金色祥云；画面中下部是天安门城楼与华表的金色剪影轮廓，两三只白色和平鸽飞过，点缀几枝桂花。
3. 画面最下方约四分之一区域：纯粹的深红色（#9E1B1B 左右）平整色块，仅有极淡的金色祥云暗纹，没有任何图案、装饰元素或文字——这是留白区域，后续用于放置二维码信息卡片。

整体色调：中国红、金色、深蓝、米白；氛围喜庆而克制、庄重不喧闹；构图平衡对称；无水印。`;

mkdirSync(OUT_DIR, { recursive: true });

console.log('[poster] 调用 gpt-image-2 生成中（约 1-2 分钟）...');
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
  console.error(`[poster] API 错误 ${res.status}: ${text}`);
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
  console.error('[poster] 响应中无图片数据:', JSON.stringify(data).slice(0, 500));
  process.exit(1);
}

const file = path.join(OUT_DIR, 'poster-base.png');
writeFileSync(file, buffer);
console.log(`[poster] 底图已保存: ${file} (${(buffer.length / 1024).toFixed(0)}KB)`);
