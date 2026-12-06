/**
 * gen-outcome-images.mjs —— 选项后果图生成（2026-09-14）
 *
 * 试玩反馈："每一个选择都要换场景图表明进度推进；不同的选择场景图也应有区别"。
 * 方案：每个 CP × 选项档位（green/yellow/orange）各生成一张"后果时刻"图，
 * 选择后收拍展示（配该选项内心独白）。同档位多选项共享一张（道德方向一致）。
 *
 * prompt 自动从内容 JSON 构建：场景锚点（按 CP）+ 档位动作基调 + 该档位首个选项文本。
 * 脸模：按 CP 在场角色附参考图（edits 接口）。
 *
 * 运行：node scripts/gen-outcome-images.mjs
 * 产物：public/assets/outcomes/{cpId}-{type}.png（压缩为 webp 后归档 assets-src/outcomes/）
 */

import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://api.yhlxj.ai/v1';
const API_KEY = process.env.IMAGE_API_KEY;
if (!API_KEY) throw new Error('IMAGE_API_KEY is required');
const MODEL = 'gpt-image-2.5';
const OUT_DIR = 'public/assets/outcomes';
const REF_DIR = 'assets-src/characters';

const STYLE = '写实摄影质感，电视剧剧照风格，柔和自然光，电影感构图，中景或中远景，人物占比不超过画面一半，环境与氛围为主，避免脸部大特写，无文字无水印。';
const KEEP = '参考照片中人物的面部特征、发型、体型、着装完全保持不变（同一个人）';

const REFS = {
  'li-mingyuan': `${REF_DIR}/li-mingyuan-neutral-real.png`,
  'wang-yazhi': `${REF_DIR}/wang-yazhi-gentle-real.png`,
  'zhang-wei': `${REF_DIR}/zhang-wei-warm-real.png`,
  'qian-fang': `${REF_DIR}/qian-fang-smiling-real.png`,
  'chen-leader': `${REF_DIR}/chen-zuzhang-serious-real.png`,
};

/** CP → 在场角色（脸模参考图键）；仅 5 个有立绘的角色 */
const CP_ACTORS = {
  'CP1-1': ['li-mingyuan'], 'CP1-2': ['li-mingyuan'], 'CP1-2B': ['wang-yazhi', 'li-mingyuan'],
  'CP1-3': ['li-mingyuan'], 'CP1-4': ['li-mingyuan'], 'CP1-5': ['li-mingyuan'],
  'CP2-1': ['wang-yazhi', 'li-mingyuan'], 'CP2-2A': ['zhang-wei', 'li-mingyuan'],
  'CP2-2B': ['zhang-wei', 'li-mingyuan'], 'CP2-3': ['zhang-wei', 'li-mingyuan'],
  'CP2-4': ['li-mingyuan'], 'CP2-5': ['li-mingyuan', 'wang-yazhi'], 'CP2-6': ['wang-yazhi', 'li-mingyuan'],
  'CP3-1': ['li-mingyuan'], 'CP3-2': ['li-mingyuan'], 'CP3-3': ['qian-fang', 'li-mingyuan'],
  'CP3-3B': ['qian-fang', 'li-mingyuan'], 'CP3-4': ['li-mingyuan'], 'CP3-5': ['li-mingyuan'],
  'CP4-1A': ['zhang-wei', 'li-mingyuan'], 'CP4-1B': ['zhang-wei', 'li-mingyuan'],
  'CP4-2A': ['zhang-wei', 'li-mingyuan'], 'CP4-2B': ['zhang-wei', 'li-mingyuan'],
  'CP4-3': ['li-mingyuan'], 'CP4-4': ['li-mingyuan'], 'CP4-5': ['qian-fang', 'li-mingyuan'],
  'CP4-5B': ['wang-yazhi', 'li-mingyuan'], 'CP4-6': ['li-mingyuan'],
  'CP5-1': ['li-mingyuan'], 'CP5-2': ['wang-yazhi', 'li-mingyuan'], 'CP5-2B': ['wang-yazhi', 'li-mingyuan'],
  'CP5-3': ['li-mingyuan'], 'CP5-4': ['qian-fang', 'li-mingyuan'], 'CP5-4B': ['chen-leader', 'li-mingyuan'],
  'CP5-5': ['li-mingyuan'], 'CP5-6': ['li-mingyuan'],
};

/** CP → 场景锚点（后果图的环境基底） */
const SCENE_ANCHOR = {
  'CP1-1': '办公室工位旁，桌上文件和月饼礼盒',
  'CP1-2': '傍晚车内驾驶座，窗外城市街景',
  'CP1-2B': '夜晚家庭客厅玄关，暖黄落地灯',
  'CP1-3': '夜晚家中书房，台灯暖光，桌上文件',
  'CP1-4': '傍晚办公室，窗外夕阳',
  'CP1-5': '周五傍晚办公室，金色夕阳',
  'CP2-1': '中秋前夜家庭客厅，茶几上堆着礼盒',
  'CP2-2A': '中秋家宴，圆桌菜肴酒杯，红灯笼',
  'CP2-2B': '中秋家宴，圆桌菜肴酒杯，红灯笼',
  'CP2-3': '夜晚车内，仪表盘微光，窗外夜景流动',
  'CP2-4': '中式走亲客厅，红木沙发茶几',
  'CP2-5': '家中客厅，午后阳光',
  'CP2-6': '深夜家庭客厅，昏黄落地灯',
  'CP3-1': '办公室工位，桌上快递纸箱',
  'CP3-2': '办公室工位，午后阳光',
  'CP3-3': '中小饭馆包间饭局，圆桌家常菜',
  'CP3-3B': '办公室工位，手机屏幕微光',
  'CP3-4': '办公楼楼梯间，灰色光线',
  'CP3-5': '傍晚空荡办公室，夕阳余晖',
  'CP4-1A': '夜晚高档会所门口，门头灯辉煌',
  'CP4-1B': '高档会所大门内外，水晶灯璀璨',
  'CP4-2A': '会所包间酒桌，名贵酒水',
  'CP4-2B': '会所包间酒桌，名贵酒水',
  'CP4-3': '会所包间牌桌，现金筹码',
  'CP4-4': '凌晨停车场，路灯昏黄',
  'CP4-5': '家中阳台，午后阳光',
  'CP4-5B': '深夜客厅，昏黄孤灯',
  'CP4-6': '家中客厅，午后斜阳',
  'CP5-1': '节后早晨家中书房，晨光清冷',
  'CP5-2': '家中客厅，白天自然光',
  'CP5-2B': '深夜客厅，茶几上摊开的购物卡与手机',
  'CP5-3': '家中客厅窗边，午后光线',
  'CP5-4': '家中书房，晨光清冷',
  'CP5-4B': '纪检谈话室，简洁白墙长桌',
  'CP5-5': '深夜书房，台灯孤独暖光',
  'CP5-6': '深夜书房书桌前，窗外烟花散尽的夜空',
};

/** 档位动作基调（后果画面情绪） */
// green 档动作轮换表（2026-09-15：消除"全是摆手拒绝"的重复感）
const GREEN_ACTIONS = [
  '把礼盒/东西双手递还给对方',
  '微笑摇头并把手中文件合上放到一边',
  '温和抬手示意对方不必如此',
  '把卡或礼盒轻轻放回桌上推到远处',
  '起身礼貌道别转身离开',
  '正色向对方说明要按规定办理',
];
/** 绿档动作按 CP 覆盖（2026-09-18：轮换表动作与特定场景语义冲突时使用，
 *  如 CP4-4 绿档是"叫代驾"，轮换表的"递还礼盒"曾误生成"递礼盒给代驾"） */
const GREEN_ACTION_OVERRIDE = {
  'CP4-4': '把车钥匙双手递给身穿代驾反光马甲的司机，画面中只有车钥匙，不要出现礼盒',
};
const TIER_GLOSS = {
  green: '人物神情坚定地守住底线的后果画面，氛围清正安定',
  yellow: '人物面露犹豫、含糊应付、半推半就的后果画面，氛围微妙不安',
  orange: '人物妥协收下、迈出错误一步的后果画面，氛围沉沦压抑',
};

async function callApi(path_, body, isForm) {
  const headers = { Authorization: `Bearer ${API_KEY}` };
  if (!isForm) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${path_}`, { method: 'POST', headers, body });
  if (!res.ok) throw new Error(`${res.status}: ${(await res.text()).slice(0, 150)}`);
  const data = await res.json();
  return Buffer.from(data.data[0].b64_json, 'base64');
}

function editRefs(refKeys, prompt) {
  const form = new FormData();
  form.append('model', MODEL);
  for (const k of refKeys) {
    form.append('image[]', new Blob([fs.readFileSync(REFS[k])]), `${k}.png`);
  }
  form.append('prompt', prompt);
  form.append('size', '1536x1024');
  return callApi('/images/edits', form, true);
}

const gen = (prompt) =>
  callApi('/images/generations', JSON.stringify({ model: MODEL, prompt, size: '1536x1024', n: 1 }), false);

async function withRetry(fn, maxRetries = 3) {
  for (let a = 0; a <= maxRetries; a++) {
    try {
      return await fn();
    } catch (err) {
      console.error(`  重试 ${a + 1}/${maxRetries}: ${err.message.slice(0, 80)}`);
      if (a === maxRetries) throw err;
      await new Promise((r) => setTimeout(r, 15000));
    }
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 从内容 JSON 收集每个 CP 的档位集合与该档位代表选项文本
  const jobs = [];
  for (let i = 1; i <= 5; i++) {
    const chapter = JSON.parse(fs.readFileSync(`content/v3/chapters/chapter${i}.json`, 'utf8'));
    for (const cp of chapter.choicePoints) {
      const byType = new Map();
      for (const o of cp.options) {
        if (!byType.has(o.type)) byType.set(o.type, o.text);
      }
      // 变体与嵌套选项集可能含顶层没有的档位（如 CP4-2B afterRefuse 的 green）
      for (const v of Object.values(cp.variants ?? {})) {
        for (const o of v.options) {
          if (!byType.has(o.type)) byType.set(o.type, o.text);
        }
      }
      for (const o of cp.nested ?? []) {
        if (!byType.has(o.type)) byType.set(o.type, o.text);
      }
      for (const [type, optText] of byType) {
        jobs.push({ cpId: cp.id, type, optText });
      }
    }
  }
  console.log(`共 ${jobs.length} 张后果图待处理`);

  let success = 0;
  let failed = 0;
  for (const job of jobs) {
    const filename = `${job.cpId}-${job.type}`;
    const outPng = path.join(OUT_DIR, `${filename}.png`);
    if (fs.existsSync(outPng) || fs.existsSync(path.join(OUT_DIR, `${filename}.webp`))) continue;

    const actors = CP_ACTORS[job.cpId] ?? [];
    const greenAction =
      job.type === 'green'
        ? `具体动作：${GREEN_ACTION_OVERRIDE[job.cpId] ?? GREEN_ACTIONS[jobs.indexOf(job) % GREEN_ACTIONS.length]}。`
        : '';
    const prompt = `${actors.length ? KEEP + '。' : ''}${STYLE}场景：${SCENE_ANCHOR[job.cpId]}。${TIER_GLOSS[job.type]}${greenAction}（选择内容：${job.optText.slice(0, 40)}）`;
    try {
      console.log(`⏳ ${filename}...`);
      const buf = await withRetry(() => (actors.length ? editRefs(actors, prompt) : gen(prompt)));
      fs.writeFileSync(outPng, buf);
      console.log(`✅ ${filename} (${(buf.length / 1024).toFixed(0)}KB)`);
      success++;
      await sleep(2000);
    } catch (err) {
      console.error(`❌ ${filename}: ${err.message}`);
      failed++;
    }
  }
  console.log(`\n完成！成功: ${success}, 失败: ${failed}`);
}

main().catch((err) => {
  console.error(`致命错误: ${err.message}`);
  process.exit(1);
});
