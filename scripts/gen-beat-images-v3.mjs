/**
 * gen-beat-images-v3.mjs —— 关键帧增量生成（2026-09-14 优化轮）
 *
 * 针对试玩反馈：
 *   ① 对话/说话人切换时图片不变 → 29 个 2 帧 CP 各补第 3 帧（反应镜头/角度切换）
 *   ② 钱芳形象过于妖艳 → 重生成 3 张立绘（淡妆知性职业装）+ 她入镜的 5 帧
 *
 * 运行：node scripts/gen-beat-images-v3.mjs
 * 产物：立绘直写 public/assets/characters/ + assets-src/characters/ 归档；
 *       关键帧写 public/assets/beats/（PNG，压缩脚本统一处理）。
 */

import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://api.yhlxj.ai/v1';
const API_KEY = process.env.IMAGE_API_KEY;
if (!API_KEY) throw new Error('IMAGE_API_KEY is required');
const MODEL = 'gpt-image-2.5';
const BEATS_DIR = 'public/assets/beats';
const REF_DIR = 'assets-src/characters';

const STYLE = '写实摄影质感，电视剧剧照风格，柔和自然光，电影感构图，中景或中远景，人物占比不超过画面一半，环境与氛围为主，避免脸部大特写，无文字无水印。';
const KEEP = '参考照片中人物的面部特征、发型、体型、着装完全保持不变（同一个人）';

// 钱芳新形象（2026-09-14 用户拍板：去妖艳，改知性克制——围猎应"温水煮青蛙"而非一眼可辨）
const QF_NEW_DESC = '35岁中国女性，齐肩直发，淡妆，穿米色针织衫配简约西装外套，气质知性温婉，笑容得体有分寸';
const REF = {
  lmy: `${REF_DIR}/li-mingyuan-neutral-real.png`,
  wyz: `${REF_DIR}/wang-yazhi-gentle-real.png`,
  zw: `${REF_DIR}/zhang-wei-warm-real.png`,
  chen: `${REF_DIR}/chen-zuzhang-serious-real.png`,
  // 钱芳新立绘（本脚本第 1 步生成后作为参考图）
  qf: `${REF_DIR}/qian-fang-smiling-real.png`,
};

/** 第 1 步：钱芳新立绘（3 表情，覆盖旧文件） */
const QF_PORTRAITS = [
  { expr: 'smiling', prompt: `${STYLE}半身肖像，${QF_NEW_DESC}，表情温和微笑，深色纯色背景，影棚柔光，中景居中构图。` },
  { expr: 'approaching', prompt: `${STYLE}半身肖像，${QF_NEW_DESC}，身体微倾，表情亲昵但有分寸地试探，深色纯色背景，影棚柔光，中景居中构图。` },
  { expr: 'threatening', prompt: `${STYLE}半身肖像，${QF_NEW_DESC}，笑容收敛，眼神冷峻戒备，深色纯色背景，影棚柔光，中景居中构图。` },
];

/** 第 2 步：钱芳入镜帧重生成（用新立绘锁脸模） */
const QF_FRAMES = [
  { file: 'CP3-3-1', refs: ['qf'], prompt: `${KEEP}。生成新场景：饭局上，这位齐肩直发淡妆女性隔着圆桌端着茶杯向镜头方向得体微笑示意，气质知性温婉；同桌人影虚化。灯光暖黄。` },
  { file: 'CP3-3-2', refs: ['qf', 'lmy'], prompt: `${KEEP}。生成新场景：饭局尾声，齐肩直发淡妆女性（图1）拿出手机递向深色衬衫男子（图2），举止得体地交换联系方式；男子略显意外。包间灯光暖黄，桌上杯盘。` },
  { file: 'CP3-3B-1', refs: ['qf'], prompt: `${KEEP}。生成新场景：户外活动展板前，齐肩直发淡妆女性（图1）举着手机自拍，背景是蓝色科技感的智慧城市宣传展板，她笑容职业自信。` },
  { file: 'CP4-5-0', refs: ['qf'], prompt: `${KEEP}。生成新场景：白天景区步道，齐肩直发淡妆女性（图1）站在一块蓝色智慧城市宣传展板附近自拍，穿米色针织衫配简约西装外套，秋高气爽，笑容职业。` },
  { file: 'CP5-4-1', refs: ['qf'], prompt: `${KEEP}。生成新场景：庄重的灰色办公楼主入口前，齐肩直发淡妆女性（图1）站在台阶下回望，神情紧张不安，手里攥着手机。阴天冷色调。` },
];

/** 第 3 步：29 个 2 帧 CP 的第 3 帧（反应镜头/角度切换，说话人转换时换图） */
const THIRD_FRAMES = [
  { cp: 'CP1-1', refs: ['lmy'], prompt: `${KEEP}。生成新场景：办公室内，50岁微胖男同事拍拍肩膀笑着离开后，深色衬衫男子（图1）独自低头把报销单放进待办文件夹的中景，午后阳光，表情认真。` },
  { cp: 'CP1-2', refs: ['lmy'], prompt: `${KEEP}。生成新场景：傍晚车内，绿灯亮起，深色衬衫男子（图1）把手机放回支架、双手握回方向盘继续开车的侧面，窗外街景流动，若有所思。` },
  { cp: 'CP1-2B', refs: ['wyz'], prompt: `${KEEP}。生成新场景：夜晚客厅，齐肩发女性（图1）把会议资料放回茶几上、转身去倒水的背影，动作平常自然，暖黄灯光，男子视角的生活感画面。` },
  { cp: 'CP1-3', refs: ['lmy'], prompt: `${KEEP}。生成新场景：书房里，深色衬衫男子（图1）合上文件放到桌角、拿起手机准备回复的中景，台灯暖光，表情谨慎已定。` },
  { cp: 'CP1-4', refs: ['lmy'], prompt: `${KEEP}。生成新场景：办公室走廊，深色衬衫男子（图1）把会议通知收进公文包的中景，窗外夕阳斜照走廊，下班氛围。` },
  { cp: 'CP1-5', refs: ['lmy'], prompt: `${KEEP}。生成新场景：办公楼走廊，深色衬衫男子（图1）拎着包走向走廊尽头的背影，金色夕阳从窗户铺满地面，节前下班的安静。` },
  { cp: 'CP2-2B', refs: ['zw', 'lmy'], prompt: `${KEEP}。生成新场景：中秋家宴桌旁，微胖polo衫男子（图1）举着酒杯等待回答的笑脸中景，眼神期待中带算计；旁边深色衬衫男子（图2）侧脸沉默。暖黄灯光。` },
  { cp: 'CP2-3', refs: ['zw', 'lmy'], prompt: `${KEEP}。生成新场景：夜晚小区楼下，车停在路边，深色衬衫男子（图2）下车关车门，驾驶座微胖polo衫男子（图1）摇下车窗笑着道别，路灯昏黄。` },
  { cp: 'CP2-4', refs: ['lmy'], prompt: `${KEEP}。生成新场景：走亲客厅中，深色衬衫男子（图1）伸手轻轻拦住递红包动作的瞬间中景，表情温和但坚定，红木沙发背景，暖黄灯光。` },
  { cp: 'CP2-5', refs: ['lmy', 'wyz'], prompt: `${KEEP}。生成新场景：家中客厅，深色衬衫男子（图1）挂断电话后转头看向沙发旁的齐肩发女性（图2），两人目光交汇的瞬间，午后阳光，空气微凝。` },
  { cp: 'CP2-6', refs: ['wyz'], prompt: `${KEEP}。生成新场景：深夜客厅，齐肩发女性（图1）转身把茶叶盒放到茶几上的动作中景，背对镜头，昏黄落地灯，沉默比追问更重。` },
  { cp: 'CP3-1', refs: ['lmy'], prompt: `${KEEP}。生成新场景：办公室工位，深色衬衫男子（图1）拿起手机准备查询寄件公司信息的动作中景，快递盒放在桌角，上午光线，表情警觉。` },
  { cp: 'CP3-2', refs: ['lmy'], prompt: `${KEEP}。生成新场景：办公室内，深色衬衫男子（图1）斟酌措辞回复微信的手机中景，手指悬在屏幕上方，桌上文件整齐，午后阳光。` },
  { cp: 'CP3-3B', refs: ['qf'], prompt: `${KEEP}。生成新场景：夜晚，齐肩直发淡妆女性（图1）坐在室内放下手机得体微笑的画面，暖色台灯光，等待回复的神态。` },
  { cp: 'CP3-4', refs: ['lmy'], prompt: `${KEEP}。生成新场景：楼梯间，50岁微胖男同事拍拍深色衬衫男子（图1）肩膀后先行离开的背影，男子独自站在原地沉思，灰色冷光。` },
  { cp: 'CP3-5', refs: ['lmy'], prompt: `${KEEP}。生成新场景：国庆前夜，深色衬衫男子（图1）锁上办公桌抽屉拿起外套准备离开，办公室走廊灯已半熄，墙上贴着红色国庆放假通知海报，深蓝色暮色深沉。` },
  { cp: 'CP4-1B', refs: ['zw', 'lmy'], prompt: `${KEEP}。生成新场景：高档会所大门内，微胖polo衫男子（图1）引着深色衬衫男子（图2）走进金碧辉煌的大堂，水晶吊灯璀璨，迎宾列队，男子环顾四周神色复杂。` },
  { cp: 'CP4-2B', refs: ['lmy'], prompt: `${KEEP}。生成新场景：会所包间，深色衬衫男子（图1）放下酒杯做出回应的决定瞬间中景，眼神从挣扎转为定住，暖黄灯光。` },
  { cp: 'CP4-3', refs: ['lmy'], prompt: `${KEEP}。生成新场景：牌桌旁，深色衬衫男子（图1）看向桌面上现金筹码的凝重中景，灯光聚焦台面，四周昏暗。` },
  { cp: 'CP4-5', refs: ['lmy'], prompt: `${KEEP}。生成新场景：家中阳台，深色衬衫男子（图1）放下手机望向远处的侧影，午后阳光，城市楼景，权衡抉择的安静时刻。` },
  { cp: 'CP4-5B', refs: ['wyz', 'lmy'], prompt: `${KEEP}。生成新场景：深夜客厅，齐肩发女性（图1）转身走向卧室的背影，深色衬衫男子（图2）独自站在玄关灯下，昏黄孤灯，两人之间的沉默。` },
  { cp: 'CP4-6', refs: ['lmy'], prompt: `${KEEP}。生成新场景：家中客厅，深色衬衫男子（图1）从沙发起身走到窗边深呼吸的背影，午后斜阳，假期将尽的沉思。` },
  { cp: 'CP5-1', refs: ['lmy'], prompt: `${KEEP}。生成新场景：书房书桌前，深色衬衫男子（图1）点开手机通知正在阅读的面部中景，晨光清冷，表情留白（成败皆有可能）。` },
  { cp: 'CP5-2', refs: ['wyz', 'lmy'], prompt: `${KEEP}。生成新场景：家中客厅，深色衬衫男子（图2）接过齐肩发女性（图1）手中的茶叶钢笔材料低头一一查看的中景，两人之间气氛微妙，白天自然光。` },
  { cp: 'CP5-3', refs: ['lmy'], prompt: `${KEEP}。生成新场景：客厅中，深色衬衫男子（图1）挂断老领导电话后立刻拉开抽屉翻出材料核对的紧张动作中景，午后光线。` },
  { cp: 'CP5-4', refs: ['lmy'], prompt: `${KEEP}。生成新场景：书房内，深色衬衫男子（图1）盯着手机上定位消息沉思的中景，晨光清冷，神情凝重权衡。` },
  { cp: 'CP5-4B', refs: ['chen', 'lmy'], prompt: `${KEEP}。生成新场景：纪检谈话室，花白短发纪检干部（图1）合上记录本、双手交叠等待回答的画面；对面深色衬衫男子（图2）正襟危坐。冷灰严肃氛围。` },
  { cp: 'CP5-5', refs: ['lmy'], prompt: `${KEEP}。生成新场景：深夜书房，深色衬衫男子（图1）从窗前转身走向书桌的坚定背影，台灯暖光，抉择已定的气氛。` },
  { cp: 'CP5-6', refs: ['lmy'], prompt: `${KEEP}。生成新场景：深夜书房，深色衬衫男子（图1）伸手把手机扣在桌面上的中景，尘埃落定，台灯暖光，窗外夜空归于平静。` },
];

async function callApi(path_, body, isForm) {
  const headers = { Authorization: `Bearer ${API_KEY}` };
  if (!isForm) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${path_}`, { method: 'POST', headers, body });
  if (!res.ok) throw new Error(`${res.status}: ${(await res.text()).slice(0, 150)}`);
  const data = await res.json();
  return Buffer.from(data.data[0].b64_json, 'base64');
}

const gen = (prompt) => callApi('/images/generations', JSON.stringify({ model: MODEL, prompt, size: '1536x1024', n: 1 }), false);
const genPortrait = (prompt) => callApi('/images/generations', JSON.stringify({ model: MODEL, prompt, size: '1024x1024', n: 1 }), false);

function editRefs(refKeys, prompt) {
  const form = new FormData();
  form.append('model', MODEL);
  for (const k of refKeys) {
    form.append('image[]', new Blob([fs.readFileSync(REF[k])]), `${k}.png`);
  }
  form.append('prompt', prompt);
  form.append('size', '1536x1024');
  return callApi('/images/edits', form, true);
}

async function withRetry(fn, label, maxRetries = 3) {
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
  fs.mkdirSync(BEATS_DIR, { recursive: true });
  let success = 0;
  let failed = 0;

  // 第 1 步：钱芳新立绘（PNG 直写归档 + public 供压缩引用）
  console.log('--- 钱芳新立绘（3 张）---');
  for (const p of QF_PORTRAITS) {
    try {
      console.log(`⏳ qian-fang-${p.expr}-real...`);
      const buf = await withRetry(() => genPortrait(p.prompt), p.expr);
      // PNG 原件归档（供后续参考图使用），webp 由压缩步骤产出
      fs.writeFileSync(path.join(REF_DIR, `qian-fang-${p.expr}-real.png`), buf);
      fs.writeFileSync(path.join('public/assets/characters', `qian-fang-${p.expr}-real.png`), buf);
      console.log(`✅ qian-fang-${p.expr}-real (${(buf.length / 1024).toFixed(0)}KB)`);
      success++;
      await sleep(2000);
    } catch (err) {
      console.error(`❌ qian-fang-${p.expr}: ${err.message}`);
      failed++;
    }
  }

  // 第 2 步：钱芳入镜帧（须在第 1 步之后，用新立绘做参考）
  console.log('--- 钱芳入镜帧重生成（5 张）---');
  for (const f of QF_FRAMES) {
    const out = path.join(BEATS_DIR, `${f.file}-real.png`);
    try {
      console.log(`⏳ ${f.file}...`);
      const buf = await withRetry(() => editRefs(f.refs, f.prompt), f.file);
      fs.writeFileSync(out, buf);
      console.log(`✅ ${f.file} (${(buf.length / 1024).toFixed(0)}KB)`);
      success++;
      await sleep(2000);
    } catch (err) {
      console.error(`❌ ${f.file}: ${err.message}`);
      failed++;
    }
  }

  // 第 3 步：29 个 CP 的第 3 帧
  console.log('--- 第 3 帧补全（29 张）---');
  for (const f of THIRD_FRAMES) {
    const out = path.join(BEATS_DIR, `${f.cp}-2-real.png`);
    if (fs.existsSync(out) || fs.existsSync(path.join(BEATS_DIR, `${f.cp}-2-real.webp`))) {
      console.log(`⏭ 跳过已存在: ${f.cp}-2`);
      continue;
    }
    try {
      console.log(`⏳ ${f.cp}-2...`);
      const buf = await withRetry(() => editRefs(f.refs, f.prompt), `${f.cp}-2`);
      fs.writeFileSync(out, buf);
      console.log(`✅ ${f.cp}-2 (${(buf.length / 1024).toFixed(0)}KB)`);
      success++;
      await sleep(2000);
    } catch (err) {
      console.error(`❌ ${f.cp}-2: ${err.message}`);
      failed++;
    }
  }

  console.log(`\n完成！成功: ${success}, 失败: ${failed}`);
  console.log('后续：python scripts/compress-assets.py 或等值 webp 压缩（beats + characters 目录）');
}

main().catch((err) => {
  console.error(`致命错误: ${err.message}`);
  process.exit(1);
});
