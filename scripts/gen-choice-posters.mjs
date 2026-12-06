#!/usr/bin/env node
/** 调用 yhlxj.ai gpt-image-2（edits 接口，二维码作为输入图）生成三张不同风格的《双节·关口》海报 */
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const API_URL = 'https://api.yhlxj.ai/v1/images/edits';
const API_KEY = process.env.IMAGE_API_KEY;
if (!API_KEY) throw new Error('IMAGE_API_KEY is required');
const MODEL = 'gpt-image-2';
const OUT_DIR = 'output/posters';
const QR_FILE = path.join(OUT_DIR, 'poster-qr.png');

const COMMON_TOP = `画面顶部：金色书法体大字标题「双节·关口」，标题下方一行白色小字「这一次，结局由你决定」，再下方一行更小的金色小字「五章故事 · 多重结局 · 每一次选择都是关口」。`;
const COMMON_BOTTOM = `画面底部：一条简洁的深藏青色半透明信息条，信息条左侧的白色圆角小卡片上，原样嵌入我提供的这张二维码图片（黑白方块图案必须保持完全不变、不得重绘、不得裁切、不得模糊，清晰可扫描）；二维码右侧三行文字：金色加粗「扫码开启你的抉择」、白色「解锁 20 个以上成就 + 达成完美结局」、金色「即可领取小礼品一份」。`;
const COMMON_STYLE = `主色调为藏青墨蓝的夜色与金色暖光，不用大面积红色；电影海报级构图与光影，印刷级分辨率；所有中文文字必须准确无误、清晰可读；无水印。`;

const POSTERS = [
  {
    file: 'poster-choice-A.png',
    prompt: `竖版写实电影感海报。中秋国庆双节期间的夜晚，一名穿白衬衫黑西裤的中年男子背影，手提公文包，站在城市中一个灯火通明的十字路口正中央，脚下路面泛着微光。四条发光的道路向不同方向延伸：左侧道路通向一栋亮着温暖灯光的居民楼，窗边可见一家人团圆吃饭的剪影；右侧道路通向一处觥筹交错、灯光暧昧的饭局包间剪影；正前方道路笔直通向旭日东升的金色城市天际线，充满希望；左后方一条幽暗湿滑的小路尽头隐约有红蓝警灯闪烁。天空悬挂一轮明亮的中秋满月，道路两旁点缀桂花树，夜空中薄雾流动。${COMMON_TOP}${COMMON_BOTTOM}${COMMON_STYLE}`,
  },
  {
    file: 'poster-choice-B.png',
    prompt: `竖版超现实插画海报。深夜的节日广场，薄雾弥漫，五扇风格迥异的巨大中式门扉呈弧形并排矗立，一名手提公文包的中年男子背影站在五扇门前驻足仰望，正在抉择。每扇门透出截然不同的光色与场景剪影：第一扇门透出温暖的家宴灯光与团圆剪影；第二扇门透出酒桌饭局的热络暖光；第三扇门透出昏暗暧昧的会所灯光；第四扇门透出冰冷严肃的询问室白光；第五扇门散发耀眼的金色曙光，通向光明的城市。每扇门楣上各有一个金色小问号。天空悬挂中秋满月，桂花花瓣飘落。${COMMON_TOP}${COMMON_BOTTOM}${COMMON_STYLE}`,
  },
  {
    file: 'poster-choice-C.png',
    prompt: `竖版国风超现实夜色海报。一条宽阔的发光河流从画面下方奔流向前，在画面中部一名手持公文包的中年男子背影所立的礁石前分岔成多条溪流，每条溪流淌向光色迥异的远方：暖黄色的万家灯火港湾、喧嚣暧昧的灯火楼阁、幽深昏暗的漩涡暗流、以及最远处金色的日出地平线。河面上漂浮着微小的月饼礼盒、酒杯、红包等节日象征物，克制点缀。两岸是夜色中的桂花树与远山，天空明月高悬、星辰稀疏，薄雾在河面流动。${COMMON_TOP}${COMMON_BOTTOM}${COMMON_STYLE}`,
  },
];

mkdirSync(OUT_DIR, { recursive: true });
const qrBuffer = readFileSync(QR_FILE);

for (const p of POSTERS) {
  const form = new FormData();
  form.append('model', MODEL);
  form.append('image', new Blob([qrBuffer], { type: 'image/png' }), 'poster-qr.png');
  form.append('prompt', p.prompt);
  form.append('size', '1024x1536');
  form.append('n', '1');

  console.log(`[choice] 生成 ${p.file} ...`);
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${API_KEY}` },
      body: form,
    });
    if (!res.ok) {
      const text = await res.text();
      console.error(`[choice] ${p.file} API 错误 ${res.status}: ${text.slice(0, 300)}`);
      continue;
    }
    const data = await res.json();
    const item = data.data[0];
    let buffer;
    if (item.b64_json) buffer = Buffer.from(item.b64_json, 'base64');
    else if (item.url) buffer = Buffer.from(await (await fetch(item.url)).arrayBuffer());
    else { console.error(`[choice] ${p.file} 响应无图片`); continue; }
    writeFileSync(path.join(OUT_DIR, p.file), buffer);
    console.log(`[choice] ${p.file} 完成 (${(buffer.length / 1024).toFixed(0)}KB)`);
  } catch (err) {
    console.error(`[choice] ${p.file} 异常: ${err.message}`);
  }
}
console.log('[choice] 全部结束');
