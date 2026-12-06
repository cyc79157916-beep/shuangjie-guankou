// 《双节·关口》AI美术资源批量生成脚本
// 使用 gpt-5.6-sol 通过 chat completions API 生成SVG代码
// 用法: node scripts/gen-ai-assets.mjs [onlyPrefix...]
import fs from 'node:fs';
import path from 'node:path';

const API_URL = 'https://api.gpt2share.com/v1/chat/completions';
const API_KEY = process.env.OPENAI_API_KEY;
if (!API_KEY) throw new Error('OPENAI_API_KEY is required');
const MODEL = 'gpt-5.6-sol';
const ROOT = path.resolve(import.meta.dirname, '..');
const CONCURRENCY = 4;
const MAX_RETRY = 2;

const SCENE_STYLE = '扁平插画风格，政务宣传画质感，严肃克制，低饱和度，简洁几何形状，无复杂纹理';
const SCENE_TECH = '画布尺寸1920x1080（viewBox="0 0 1920 1080"），无文字，无水印';
const CHAR_STYLE = '扁平插画风格，半身像，圆形构图（人物置于圆形背景中），政务宣传画质感，严肃克制，低饱和度';
const CHAR_TECH = '画布尺寸512x512（viewBox="0 0 512 512"），无文字，无水印';

/** @type {{file:string, dir:string, prompt:string}[]} */
const ASSETS = [];

function scene(id, desc) {
  ASSETS.push({ file: `${id}-ai.svg`, dir: 'scenes', prompt: `${SCENE_STYLE}。${desc}。${SCENE_TECH}。` });
}
function char(id, desc) {
  ASSETS.push({ file: `${id}-ai.svg`, dir: 'characters', prompt: `${CHAR_STYLE}。${desc}。${CHAR_TECH}。` });
}
function ending(id, desc) {
  ASSETS.push({ file: `${id}-ai.svg`, dir: 'endings', prompt: `${SCENE_STYLE}。${desc}。${SCENE_TECH}。` });
}

// ============ 场景（7个） ============
scene('car-evening',
  '傍晚车内第一人称视角场景。方向盘位于画面前景下方，仪表盘有微弱冷光显示，仪表盘旁放着一部屏幕亮起（来电）的手机。前挡风玻璃外是傍晚城市街景，路灯初上，天空为深蓝灰色（#2C3E50），路灯与车灯为暖橙色光点（#F39C12）。顶部有一个小后视镜。车内暗部为深灰蓝（#34495E）。氛围：私密、安静、略带心事');
scene('home-warm',
  '夜晚家庭客厅场景。左侧一张米色布艺沙发，画面中心一张木质茶几，茶几上有茶具和果盘，右侧一台关闭的电视机。背景是一扇大窗户，窗外是夜晚城市万家灯火。墙上挂着一幅家庭合影相框。整体暖色调，背景米白（#F7F1E2），沙发浅棕（#E8C4A0），灯光暖黄（#FFE4B5）。氛围：温暖、日常');
scene('balcony-night',
  '深夜阳台场景。前景是简洁的铁艺阳台栏杆剪影，背景是城市夜景——远处高楼剪影与万家灯火的暖橙光点（#F39C12）。画面中心偏右有一个倚栏而立的人物剪影，手中烟头有一点微弱红光（#E74C3C）。顶部有冷白色月光（#ECF0F1）。夜空深蓝（#2C3E50）。氛围：深夜独处、暧昧试探、心事重重');
scene('club-luxury',
  '夜晚高档会所包间场景。背景是一扇深色木质厚重包间门和深色垂坠窗帘，画面中心一张铺着桌布的高档餐桌，桌上有精致餐具和一瓶名酒（暗示性，不出现品牌），侧面有一张深色皮质沙发。顶部暖黄吊灯投下暧昧光线（#FFD700的低饱和版）。整体基调偏冷灰（#E6EAEF）与深木色（#8B4513）对比。氛围：奢华、危险、暗藏交易');
scene('car-drunk',
  '凌晨酒驾车内第一人称视角场景。方向盘位于画面前景下方，仪表盘模糊有重影效果。前挡风玻璃外是模糊的城市夜景，路灯拖影成暖橙色光带（#F39C12），远处有红蓝警灯交替闪烁的光影（#E74C3C与#3498DB的晕光）。画面整体很暗，接近黑色（#0E0F12）。氛围：侥幸、失控、毁灭将至');
scene('interrogation',
  '白天纪检约谈室场景。简洁的白色墙面（#F5F5F5），无任何装饰。画面中心一张简单木质桌椅，两把椅子隔桌相对（对立感），桌面上放着一摞深色卷宗文件（#2C3E50）。侧面有一扇小窗，透入有限的天光。整体冷灰色调（背景#E0E0E0）。氛围：压抑、严肃、公正');
scene('study-final',
  '夜晚书房终局场景。画面中心一张简洁的木质书桌，桌上一盏台灯投下一圈孤独暖光，桌旁一把椅子，椅子上坐着一个低头沉思的人物背影剪影。背景是一扇窗户，窗外远处有零星烟花余光（或沉入黑暗）。整体色调冷灰偏暗，仅台灯一处暖光。氛围：沉思、反省、曲终人散');

// ============ 角色表情（17个） ============
const LI = '42岁中国男性，短发整洁，面容端正但略显疲态，体态中等偏胖，穿商务休闲衬衫（不系领带）';
char('li-mingyuan-neutral', `${LI}。表情平静，眼神正视前方。背景为深蓝灰色圆形`);
char('li-mingyuan-hesitant', `${LI}。表情犹豫，眉头微皱，眼神游移，额头有细微汗珠。背景为深蓝灰色圆形`);
char('li-mingyuan-anxious', `42岁中国男性，短发微乱，面容疲惫，穿商务休闲衬衫。表情焦虑，眉头紧锁，眼睛睁大，有明显眼袋和汗珠。背景为深蓝灰色圆形`);
char('li-mingyuan-regretful', `42岁中国男性，头发微乱，面容憔悴，穿商务休闲衬衫（领口微开）。表情悔恨，眉毛下垂，眼神低垂，嘴角下拉。背景为深灰色圆形`);

const WANG = '40岁左右中国女性，中学教师气质，知性温和，面容清秀但眼角有细纹，头发齐肩，着装朴素大方';
char('wang-yazhi-gentle', `${WANG}。表情温和，嘴角带浅笑，眼神温柔。背景为暖米色圆形`);
char('wang-yazhi-hinting', `${WANG}。表情欲言又止，眼神略带期待与试探，微微侧头。背景为暖米色圆形`);
char('wang-yazhi-questioning', `${WANG}。表情质问，眉头紧皱，眼神直视前方，嘴唇紧抿。背景为冷米色圆形`);
char('wang-yazhi-disappointed', `${WANG}。表情失望，眼神低垂，嘴角下拉，面容哀伤克制。背景为冷灰色圆形`);

const ZHANG = '42岁中国男性，生意人气质，精明圆滑，体型微胖，面带笑意但眼神有算计，着装时髦讲究（衬衫配马甲）';
char('zhang-wei-warm', `${ZHANG}。表情热络，开怀大笑，眼睛眯起，神态亲切。背景为暖琥珀色圆形`);
char('zhang-wei-hinting', `${ZHANG}。表情暗示试探，身体微微前倾，压低声音说话的神态，眼神斜瞟带算计。背景为暖琥珀色圆形`);
char('zhang-wei-threatening', `${ZHANG}。表情笑里藏刀，笑容收敛一半，眼神转冷，带隐隐威胁感。背景为暗琥珀色圆形`);

const QIAN = '30岁左右中国女性，面容清秀有吸引力但不过分，着装时尚得体，短发或束发。注意：形象端庄严肃，不得低俗';
char('qian-fang-smiling', `${QIAN}。表情微笑，神态活泼主动，眼神明亮。背景为暖粉色圆形`);
char('qian-fang-approaching', `${QIAN}。表情亲近试探，身体微微前倾，眼神专注看着对方。背景为暖粉色圆形`);
char('qian-fang-threatening', `${QIAN}。表情转冷，微笑消失，眼神带要挟意味，神态疏离。背景为冷粉色圆形`);

const CHEN = '45岁左右中国男性，纪检监察干部气质，面容严肃端正，短发一丝不苟，着深色正装白衬衫';
char('chen-zuzhang-serious', `${CHEN}。表情严肃，不怒自威，目光平稳正视。背景为深红色圆形（低饱和）`);
char('chen-zuzhang-questioning', `${CHEN}。表情质问，目光锐利，眉头紧锁，身体微前倾的压迫感。背景为深红色圆形（低饱和）`);
char('chen-zuzhang-verdict', `${CHEN}。表情庄重如宣读结论，面无表情但威严，眼神低垂看向手中文件。背景为深灰红色圆形`);

// ============ 结局视觉（6个） ============
ending('e1',
  '结局画面：清正廉洁·平安。清晨阳光透过书房窗户洒在整洁的书桌上，桌上有一杯清茶和整齐的文件，窗外是明亮的天空与远山轮廓。象征意象：一面简洁的盾牌轮廓在画面上方淡淡浮现。整体清朗绿色调（#1B7340为强调色，背景回归暖白#FAF7F0）。氛围：清朗、宽慰、新生');
ending('e2',
  '结局画面：警钟长鸣·有惊无险。画面中央一座简洁的警钟剪影，钟声波纹淡淡散开，背景是微暖的清晨光。象征警示。整体琥珀色调（#8B6914为强调色，背景#F9F5ED）。氛围：警示、庆幸、后怕');
ending('e3',
  '结局画面：诫勉处理。画面中央一份文件（诫勉书）放在桌面上，旁边一支笔，上方一盏冷光台灯投下严肃光线。整体沉重橙色调（#B5451B为强调色，背景#F4F2EE）。氛围：沉重、教训、警醒');
ending('e4',
  '结局画面：违纪受处分·降职。画面中央一个下行箭头象征意象，下方一张办公桌上放着被收回的工作牌，背景是冷白的办公室空景。整体严肃红色调（#9B1B1B为强调色，背景#EFF0F3）。氛围：严肃、代价、失落');
ending('e5',
  '结局画面：开除党籍。画面中央一个圆圈中交叉的象征意象（低饱和处理），背景是大面积冷灰空墙，桌面上一份处分决定文件的剪影。整体深红色调（#7A0E0E为强调色，背景#E6EAEF）。氛围：震撼、严重、断裂');
ending('e6',
  '结局画面：留置逮捕。画面中央一扇铁窗栏杆的剪影投下规则阴影，远端一角微光，整体大面积近黑色调（#2C2C2C，背景#E0E0E0极暗处理）。可含一柄法槌剪影作为象征。氛围：压抑、窒息、终局');

// ============ 执行 ============
const only = process.argv.slice(2);
const tasks = ASSETS.filter(a => only.length === 0 || only.some(p => a.file.startsWith(p)));

function extractSvg(text) {
  const start = text.indexOf('<svg');
  const end = text.lastIndexOf('</svg>');
  if (start === -1 || end === -1) return null;
  return text.slice(start, end + '</svg>'.length);
}

async function gen(asset) {
  const outPath = path.join(ROOT, 'public', 'assets', asset.dir, asset.file);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  for (let attempt = 0; attempt <= MAX_RETRY; attempt++) {
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${API_KEY}` },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            { role: 'system', content: '你是SVG插画师。用户描述一个画面，你直接输出完整、精致、细节丰富的SVG代码。只输出SVG代码本身，不要输出任何解释、不要用markdown代码块包裹。SVG必须包含width/height/viewBox。用简洁几何形状与渐变构建画面，包含丰富细节（至少15个图形元素）。严禁包含任何文字元素。' },
            { role: 'user', content: asset.prompt },
          ],
        }),
        signal: AbortSignal.timeout(300000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content ?? '';
      const svg = extractSvg(content);
      if (!svg || svg.length < 500) throw new Error(`无效SVG (len=${svg?.length ?? 0})`);
      fs.writeFileSync(outPath, svg, 'utf8');
      console.log(`[OK] ${asset.dir}/${asset.file} (${(svg.length / 1024).toFixed(1)}KB)`);
      return true;
    } catch (e) {
      console.log(`[RETRY ${attempt + 1}] ${asset.file}: ${e.message}`);
      if (attempt === MAX_RETRY) { console.log(`[FAIL] ${asset.dir}/${asset.file}`); return false; }
      await new Promise(r => setTimeout(r, 3000));
    }
  }
}

let ok = 0, fail = 0;
const queue = [...tasks];
async function worker() {
  while (queue.length) {
    const a = queue.shift();
    (await gen(a)) ? ok++ : fail++;
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
console.log(`\n完成: ${ok} 成功, ${fail} 失败, 共 ${tasks.length}`);
