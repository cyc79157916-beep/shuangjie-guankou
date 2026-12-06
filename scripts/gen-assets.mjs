/**
 * 批量生成AI美术资源脚本
 * 使用 gpt-image-2 模型生成 PNG 位图
 * 
 * 运行：node scripts/gen-assets.mjs
 */

import fs from 'node:fs';
import path from 'node:path';

const API_URL = 'https://api.yhlxj.ai/v1/images/generations';
const API_KEY = process.env.IMAGE_API_KEY;
if (!API_KEY) throw new Error('IMAGE_API_KEY is required');
const MODEL = 'gpt-image-2';

const OUT_DIR = 'public/assets';

// ============================================================================
// 资源清单
// ============================================================================

const STYLE_PREFIX = '沉浸式扁平插画风格，中国政务宣传画质感，严肃克制，色调柔和不鲜艳，无文字无水印。';

const SCENES = [
  {
    id: 'office-ch1',
    prompt: `${STYLE_PREFIX}现代办公室场景：一张深色木质办公桌位于画面中心，桌上整齐堆放文件和一台电脑显示器，旁边放着一盒月饼礼盒和茶叶盒。背景有窗户透进午后阳光，窗外是城市建筑轮廓。色调温暖，米白色和浅棕色为主。`,
  },
  {
    id: 'car-evening',
    prompt: `${STYLE_PREFIX}傍晚车内第一人称视角：方向盘和仪表盘位于画面下方，前挡风玻璃外是傍晚城市街景，路灯初上。副驾驶上放着手机，屏幕亮着来电显示。色调温暖偏暗，琥珀色和深蓝色为主。`,
  },
  {
    id: 'home-warm',
    prompt: `${STYLE_PREFIX}温馨家庭客厅夜晚场景：布艺沙发、茶几上放着茶具、电视机亮着新闻画面。窗外是夜晚万家灯火。色调温暖，暖黄色灯光为主，但氛围隐含一丝压抑。`,
  },
  {
    id: 'mid-autumn',
    prompt: `${STYLE_PREFIX}中秋家宴场景：圆形木桌位于画面中心，桌上摆放月饼、丰盛菜肴和酒杯。背景窗户可见满月，墙边有红色灯笼装饰。色调温暖，暖黄色和米色为主，团圆氛围。`,
  },
  {
    id: 'balcony-night',
    prompt: `${STYLE_PREFIX}深夜阳台场景：铁艺栏杆前景，背景是城市夜景万家灯火和远处高楼。一个中年男性的背影剪影靠在栏杆上，指尖烟头微光。色调深蓝夜色为主，氛围暧昧压抑。`,
  },
  {
    id: 'club-luxury',
    prompt: `${STYLE_PREFIX}高档会所包间场景：深色木质装修，圆桌上摆放高档餐具和名酒，皮质沙发，暖黄暧昧灯光，深色窗帘遮蔽。色调暗沉，奢华但隐含危险气息。`,
  },
  {
    id: 'car-drunk',
    prompt: `${STYLE_PREFIX}凌晨车内第一人称视角：方向盘和仪表盘位于画面下方微光显示，前挡风玻璃外是模糊夜景和路灯拖影，远处红蓝警灯闪烁。整体暗色调，近黑色背景，紧张压抑氛围。`,
  },
  {
    id: 'interrogation',
    prompt: `${STYLE_PREFIX}纪检约谈室场景：简洁白墙，一张简单木质长桌和两把对立的椅子，桌上有卷宗文件。侧面小窗透入有限光线。色调冷灰，严肃压抑氛围。`,
  },
  {
    id: 'study-final',
    prompt: `${STYLE_PREFIX}深夜书房场景：一张木质书桌，桌上台灯发出孤独暖光，桌后窗户可见窗外夜空。一把椅子对着书桌，暗示独坐沉思。色调冷静偏暗，沉思反省氛围。`,
  },
  // ===== 2026-09-14 体验打磨：新增场景，提升 CP 配图差异化 =====
  {
    id: 'gift-boxes',
    prompt: `${STYLE_PREFIX}家庭客厅一角场景：茶几和地上堆放着几个精致的月饼礼盒、茶叶盒和手提袋，礼盒丝带华丽。背景是家用沙发和电视柜，暖黄灯光。色调温暖但礼物堆积隐含不安，节日前夕氛围。`,
  },
  {
    id: 'car-passenger-night',
    prompt: `${STYLE_PREFIX}夜晚车内副驾驶视角：车窗外是流动的城市夜景灯光拖影，驾驶座上中年男性的侧脸剪影正在说话，仪表盘微光。色调深蓝夜色为主，氛围私密试探。`,
  },
  {
    id: 'family-visit',
    prompt: `${STYLE_PREFIX}中式家庭走亲戚场景：老式客厅，红木沙发上坐着长辈剪影，茶几上摆着果盘和茶杯，一只手正递出红包的局部特写。色调暖黄，节日走亲氛围，隐含人情压力。`,
  },
  {
    id: 'package-delivery',
    prompt: `${STYLE_PREFIX}办公室桌面特写：一个拆开的快递纸箱，里面是一套高档钢笔礼盒，黑色丝绒衬底。背景虚化的办公隔断和文件。色调米白偏冷，日常办公氛围中透出一丝异样。`,
  },
  {
    id: 'bistro-dinner',
    prompt: `${STYLE_PREFIX}中小饭馆包间饭局场景：圆桌上家常菜和白酒杯，几双筷子交错，一只女性的手端着酒杯敬酒的局部。灯光暖黄偏暗，墙面简单装修。氛围热络但隐含试探。`,
  },
  {
    id: 'club-entrance',
    prompt: `${STYLE_PREFIX}高档会所大门夜景：气派的门头和石柱，门口暖黄射灯，一辆黑色轿车停在旁边，一个人影站在门口犹豫未进。色调暗沉，夜色中门头灯光暧昧，门前徘徊的迟疑感。`,
  },
  {
    id: 'card-table',
    prompt: `${STYLE_PREFIX}牌桌场景特写：绿色台呢桌面上散落扑克牌和几叠现金筹码，旁边有烟灰缸和茶杯，几只手正在摸牌的局部。灯光集中在桌面，四周昏暗。氛围市井但隐含赌博危险。`,
  },
  {
    id: 'living-room-late',
    prompt: `${STYLE_PREFIX}深夜家庭客厅场景：茶几上摊开摆着购物卡、文件材料和一部亮屏手机，落地灯发出昏黄孤光，沙发上坐着一个女性背影剪影。色调暗暖偏压抑，对峙前的沉默氛围。`,
  },
];

const ENDINGS = [
  {
    id: 'e1-peaceful',
    prompt: `${STYLE_PREFIX}平安喜乐主题画面：清晨阳光透过窗户洒进书房，桌上一杯清茶冒着热气，窗外绿树成荫。色调清新绿色和暖黄，宁静祥和氛围。`,
  },
  {
    id: 'e2-warning',
    prompt: `${STYLE_PREFIX}警钟警示主题画面：黄昏时分办公室，桌上一份文件和一支笔，窗外夕阳西下。色调暖黄偏橙，提醒警示氛围。`,
  },
  {
    id: 'e3-caution',
    prompt: `${STYLE_PREFIX}诫勉谈话主题画面：简洁办公室，两人对坐谈话场景剪影，桌上一杯茶。色调橙黄偏暗，严肃但留有挽回余地氛围。`,
  },
  {
    id: 'e4-demotion',
    prompt: `${STYLE_PREFIX}处分降职主题画面：空荡办公室，桌上一个纸箱装着个人物品，窗外阴天。色调暗红偏灰，失落沉重氛围。`,
  },
  {
    id: 'e5-expulsion',
    prompt: `${STYLE_PREFIX}开除党籍主题画面：深夜独坐，桌上散落文件，窗外雨夜。色调深红近黑，绝望悔恨氛围。`,
  },
  {
    id: 'e6-detention',
    prompt: `${STYLE_PREFIX}留置逮捕主题画面：冷色调房间，一把椅子对着白墙，小窗透入微光。色调冷灰近黑，身陷囹圄氛围。`,
  },
];

// 写实人像风格（2026-09-14 体验打磨：扁平插画风 → 写实电影感肖像，文件名带 -real 后缀）
const REALISTIC_PREFIX = '写实摄影质感，电影感半身肖像，深色纯色背景，影棚柔光，中景居中构图，无文字无水印。';

const CHARACTERS = [
  {
    id: 'li-mingyuan',
    name: '李明远',
    desc: '42岁中国男性中层干部，短发整洁，面容端正略显疲态，穿深色商务休闲衬衫',
    expressions: {
      neutral: '表情平静，眼神正视前方',
      hesitant: '表情犹豫，眉头微皱，眼神游移',
      anxious: '表情焦虑，眉头紧锁，眼睛睁大，有眼袋',
      regretful: '表情悔恨，眉毛下垂，眼神低垂，嘴角下拉',
    },
  },
  {
    id: 'wang-yazhi',
    name: '王雅芝',
    desc: '40岁中国女性中学教师，知性温和，面容清秀，齐肩发，着装朴素大方',
    expressions: {
      gentle: '表情温和微笑，眼神柔软',
      hinting: '表情欲言又止，眼神意味深长',
      questioning: '表气质问，眉头微皱，目光直视',
      disappointed: '表情失望，眼神黯淡，嘴角下沉',
    },
  },
  {
    id: 'zhang-wei',
    name: '张伟',
    desc: '38岁中国男性商人，微胖，圆脸，穿polo衫，笑容热络',
    expressions: {
      warm: '笑容热络，眼神讨好',
      hinting: '表情暗示，眼神闪烁，嘴角带笑',
      threatening: '笑容收敛，眼神带压迫感，身体前倾',
    },
  },
  {
    id: 'qian-fang',
    name: '钱芳',
    desc: '35岁中国女性，齐肩直发，淡妆，穿米色针织衫配简约西装外套，气质知性温婉（2026-09-14 去妖艳，改克制）',
    expressions: {
      smiling: '微笑妩媚，眼神带钩子',
      approaching: '身体微倾，表情亲昵试探',
      threatening: '笑容消失，眼神冷峻戒备',
    },
  },
  {
    id: 'chen-zuzhang',
    name: '陈组长',
    desc: '50岁中国男性纪检干部，国字脸，短发花白，穿深色夹克，不怒自威',
    expressions: {
      serious: '表情严肃，目光沉稳直视',
      questioning: '目光锐利审视，眉头微锁',
      verdict: '表情凝重宣判，目光下沉',
    },
  },
];

// ============================================================================
// 生成函数
// ============================================================================

async function generateImage(prompt, size = '1536x1024') {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      prompt,
      size,
      n: 1,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`API error ${response.status}: ${text}`);
  }

  const data = await response.json();
  const b64 = data.data[0].b64_json;
  return Buffer.from(b64, 'base64');
}

async function generateWithRetry(prompt, size, maxRetries = 2) {
  for (let i = 0; i <= maxRetries; i++) {
    try {
      return await generateImage(prompt, size);
    } catch (err) {
      console.error(`  重试 ${i + 1}/${maxRetries}: ${err.message}`);
      if (i === maxRetries) throw err;
      await new Promise(r => setTimeout(r, 5000)); // 等待5秒重试
    }
  }
}

function saveImage(buffer, category, filename) {
  const dir = path.join(OUT_DIR, category);
  fs.mkdirSync(dir, { recursive: true });
  const filepath = path.join(dir, `${filename}.png`);
  fs.writeFileSync(filepath, buffer);
  return filepath;
}

// ============================================================================
// 主流程
// ============================================================================

const LOG_FILE = 'scripts/gen-assets.log';

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  fs.appendFileSync(LOG_FILE, line + '\n');
}

async function main() {
  const startTime = Date.now();
  const mode = process.argv[2] || 'all'; // all | scenes | endings | characters

  log('========================================');
  log(`开始生成 AI 美术资源（模式: ${mode}）`);
  log('========================================');

  let success = 0;
  let failed = 0;

  // 场景
  if (mode === 'all' || mode === 'scenes') {
    log('\n--- 场景图片（9个）---');
    for (const scene of SCENES) {
      const filepath = path.join(OUT_DIR, 'scenes', `${scene.id}-image2.png`);
      if (fs.existsSync(filepath)) {
        log(`⏭ 跳过已存在: ${scene.id}`);
        continue;
      }
      try {
        log(`⏳ 生成场景: ${scene.id}...`);
        const buffer = await generateWithRetry(scene.prompt, '1536x1024');
        const saved = saveImage(buffer, 'scenes', `${scene.id}-image2`);
        log(`✅ 完成: ${saved} (${(buffer.length / 1024).toFixed(0)}KB)`);
        success++;
      } catch (err) {
        log(`❌ 失败: ${scene.id} - ${err.message}`);
        failed++;
      }
    }
  }

  // 结局
  if (mode === 'all' || mode === 'endings') {
    log('\n--- 结局视觉（6个）---');
    for (const ending of ENDINGS) {
      const filepath = path.join(OUT_DIR, 'endings', `${ending.id}.png`);
      if (fs.existsSync(filepath)) {
        log(`⏭ 跳过已存在: ${ending.id}`);
        continue;
      }
      try {
        log(`⏳ 生成结局: ${ending.id}...`);
        const buffer = await generateWithRetry(ending.prompt, '1536x1024');
        const saved = saveImage(buffer, 'endings', ending.id);
        log(`✅ 完成: ${saved} (${(buffer.length / 1024).toFixed(0)}KB)`);
        success++;
      } catch (err) {
        log(`❌ 失败: ${ending.id} - ${err.message}`);
        failed++;
      }
    }
  }

  // 角色
  if (mode === 'all' || mode === 'characters') {
    log('\n--- 角色表情（写实人像，-real 后缀）---');
    for (const char of CHARACTERS) {
      for (const [expr, exprDesc] of Object.entries(char.expressions)) {
        const filename = `${char.id}-${expr}-real`;
        const filepath = path.join(OUT_DIR, 'characters', `${filename}.png`);
        if (fs.existsSync(filepath)) {
          log(`⏭ 跳过已存在: ${filename}`);
          continue;
        }
        const prompt = `${REALISTIC_PREFIX}${char.desc}，${exprDesc}。`;
        try {
          log(`⏳ 生成角色: ${filename}...`);
          const buffer = await generateWithRetry(prompt, '1024x1024');
          const saved = saveImage(buffer, 'characters', filename);
          log(`✅ 完成: ${saved} (${(buffer.length / 1024).toFixed(0)}KB)`);
          success++;
        } catch (err) {
          log(`❌ 失败: ${filename} - ${err.message}`);
          failed++;
        }
      }
    }
  }

  const elapsed = ((Date.now() - startTime) / 1000 / 60).toFixed(1);
  log('\n========================================');
  log(`生成完成！成功: ${success}, 失败: ${failed}, 耗时: ${elapsed}分钟`);
  log('========================================');
}

main().catch(err => {
  log(`致命错误: ${err.message}`);
  process.exit(1);
});
