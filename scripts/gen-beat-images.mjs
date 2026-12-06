/**
 * gen-beat-images.mjs —— CP 内关键帧图片生成（2026-09-14 试点 · v2 脸模一致版）
 *
 * 脸模一致性策略（用户拍板红线：所有图片脸模不能乱）：
 *   - 有名角色面部清晰的帧 → 走 /v1/images/edits，以已定稿的角色肖像为参考图
 *    （支持多参考图：双人对手戏两张脸模同时锁定），模型 gpt-image-2.5；
 *   - 群像全景/无人脸帧 → 走 /v1/images/generations 纯生成。
 *
 * 运行：node scripts/gen-beat-images.mjs
 * 产物：public/assets/beats/{cpId}-{i}-real.png（压缩为 webp 后原图归档 assets-src/beats/）
 */

import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://api.yhlxj.ai/v1';
const API_KEY = process.env.IMAGE_API_KEY;
if (!API_KEY) throw new Error('IMAGE_API_KEY is required');
const MODEL = 'gpt-image-2.5';
const OUT_DIR = 'public/assets/beats';
const REF_DIR = 'assets-src/characters';

const STYLE = '写实摄影质感，电视剧剧照风格，柔和自然光，电影感构图，中景或中远景，人物占比不超过画面一半，环境与氛围为主，避免脸部大特写，无文字无水印。';
const KEEP = '参考照片中人物的面部特征、发型、体型、着装完全保持不变（同一个人）';

// 角色脸模参考图（已定稿肖像）
const REF = {
  lmy: `${REF_DIR}/li-mingyuan-neutral-real.png`,
  wyz: `${REF_DIR}/wang-yazhi-gentle-real.png`,
  zw: `${REF_DIR}/zhang-wei-warm-real.png`,
  qf: `${REF_DIR}/qian-fang-smiling-real.png`,
  chen: `${REF_DIR}/chen-zuzhang-serious-real.png`,
};

/**
 * 试点关键帧：5 CP × 3 帧。
 * refs 为空数组 → 纯生成（群像全景）；非空 → 参考图编辑（锁脸模）。
 */
const BEAT_SCENES = [
  {
    cpId: 'CP2-2A', // 中秋家宴·张伟的试探（上）
    frames: [
      { refs: [], prompt: `${STYLE}中秋家宴全景：中式家庭餐厅，圆桌上摆满菜肴月饼和酒杯，红灯笼装饰，窗外满月。一大家子人围坐（人物均为背影或剪影，不突出面部），暖黄团圆氛围。` },
      { refs: [REF.zw, REF.lmy], prompt: `${KEEP}。生成新场景：中秋家宴酒过三巡，微胖polo衫男子（图1）端着酒杯凑到深色衬衫男子（图2）身边搭着肩膀低声说话，图1笑容热络带讨好，图2表情礼貌略显拘谨。背景虚化的家宴暖光。` },
      { refs: [REF.zw, REF.lmy], prompt: `${KEEP}。生成新场景：中秋家宴，微胖polo衫男子（图1）压低声音意味深长地说话的侧面中景，深色衬衫男子（图2）手持酒杯犹豫、目光游移。暖黄灯光，桌上月饼酒杯清晰可见，气氛微妙。` },
    ],
  },
  {
    cpId: 'CP3-3', // 节前小聚·认识钱芳
    frames: [
      { refs: [], prompt: `${STYLE}中小饭馆包间饭局全景：圆桌上家常菜和白酒杯，五六个人围坐聚餐（人物不突出面部），灯光暖黄偏暗，墙面简单装修，氛围热络。` },
      { refs: [REF.qf], prompt: `${KEEP}。生成新场景：饭局上，这位妆容精致的卷发女性隔着圆桌端着酒杯向镜头方向微笑示意，笑容妩媚带钩子；同桌人影虚化。灯光暖黄。` },
      { refs: [REF.qf, REF.lmy], prompt: `${KEEP}。生成新场景：饭局尾声，卷发女性（图1）拿出手机递向深色衬衫男子（图2），身体微倾表情亲昵；男子略显意外，一手拿着自己的手机。包间灯光昏暗暧昧，桌上杯盘狼藉。` },
    ],
  },
  {
    cpId: 'CP4-1A', // 高档会所·到场（上）
    frames: [
      { refs: [REF.zw, REF.lmy], prompt: `${KEEP}。生成新场景：夜晚高档会所门口，气派门头和石柱，暖黄射灯，一辆黑色轿车停在路边。微胖polo衫男子（图1）下车热情招手，深色衬衫男子（图2）刚下车站在车旁抬头看门头。夜色暗沉，门头灯光暧昧。` },
      { refs: [REF.zw, REF.lmy], prompt: `${KEEP}。生成新场景：会所门口，微胖polo衫男子（图1）搂着深色衬衫男子（图2）肩膀往大门方向引，笑容热络；图2抬头看气派门头，脚步迟疑。门口保安剪影，门灯辉煌。` },
      { refs: [REF.zw, REF.lmy], prompt: `${KEEP}。生成新场景：会所大门前，深色衬衫男子（图2）犹豫的半身中景，手插口袋眉头微皱；微胖polo衫男子（图1）在旁边笑着催促。背景门头灯光璀璨但气氛隐含不安。` },
    ],
  },
  {
    cpId: 'CP4-4', // 酒后·就一杯啤酒（酒驾节点）
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：凌晨会所门外散场，路灯昏黄，几个人影道别散开（背影）。深色衬衫男子独自站在台阶上，面色泛红，低头看手机。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：凌晨空旷停车场，深色衬衫男子脚步略浮走向一辆深色轿车，手里晃着车钥匙，路灯拖出长影。侥幸与危险并存的氛围。` },
      { refs: [], prompt: `${STYLE}凌晨车内第一人称视角：方向盘和仪表盘微光，前挡风玻璃外是模糊夜景和路灯拖影，远处红蓝警灯闪烁。近黑色调，紧张压抑，毁灭前兆。` },
    ],
  },
  {
    cpId: 'CP5-2B', // 妻子摊牌
    frames: [
      { refs: [REF.wyz], prompt: `${KEEP}。生成新场景：深夜家庭客厅，茶几上摊开摆着几张购物卡、一份文件材料和一部亮屏手机，落地灯昏黄孤光。这位知性朴素的齐肩发女性站在茶几旁，手里拿着那份文件材料。氛围凝重。` },
      { refs: [REF.wyz, REF.lmy], prompt: `${KEEP}。生成新场景：深夜客厅，齐肩发女性（图1）手持文件材料面向丈夫质问，表情失望痛心；深色衬衫男子（图2）坐在沙发上低头沉默。落地灯昏黄，窗外夜色深沉，茶几上购物卡清晰可见。` },
      { refs: [REF.wyz, REF.lmy], prompt: `${KEEP}。生成新场景：深夜客厅远景，齐肩发女性（图1）站着、深色衬衫男子（图2）坐着，两人隔着茶几对峙，茶几上是摊开的购物卡和手机。昏黄孤灯下剪影般构图，婚姻裂痕的沉默时刻。` },
    ],
  },

  // ===== 2026-09-14 全量铺开：其余 31 个 CP =====
  {
    cpId: 'CP1-1', // 老周的报销单
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：九月中旬办公室，一位50岁微胖男同事（老周）笑着把一张报销单递到深色衬衫男子（图1）桌前，桌上文件和电脑整齐，旁边放着月饼礼盒和茶叶盒，午后阳光从窗户照入，节前松弛氛围。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：办公室内，深色衬衫男子（图1）接过报销单低头扫视的桌面中景，报销单上审批签字齐全，男子表情平常。背景虚化办公隔断与节日礼盒。` },
    ],
  },
  {
    cpId: 'CP1-2', // 妻子的电话
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：傍晚车内，深色衬衫男子（图1）单手握方向盘，另一只手拿手机贴在耳边接听电话，前挡风玻璃外是傍晚城市街景与红灯，路灯初上，琥珀色与深蓝色调。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：傍晚车内红灯前，深色衬衫男子（图1）握着方向盘沉思的侧面中景，手机已放下放在副驾，挡风玻璃外红灯光晕散开，表情平静中有一丝压力。` },
    ],
  },
  {
    cpId: 'CP1-2B', // 妻子看到会议资料
    frames: [
      { refs: [REF.wyz], prompt: `${KEEP}。生成新场景：夜晚家庭客厅，知性朴素的齐肩发女性（图1）正在收拾客厅，目光落在沙发扶手上一份会议资料上，暖黄落地灯，家常氛围。` },
      { refs: [REF.wyz, REF.lmy], prompt: `${KEEP}。生成新场景：夜晚客厅门口，齐肩发女性（图1）擦着手拿着一份会议资料语气平常地询问，深色衬衫男子（图2）正在玄关换鞋、动作顿住。暖黄灯光，氛围平常但隐含一丝不妥。` },
    ],
  },
  {
    cpId: 'CP1-3', // 张伟的"请教"
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：夜晚家中书房，深色衬衫男子（图1）坐在桌前看手机微信，屏幕微光映在脸上，桌上有茶杯，台灯暖光，夜晚安静氛围。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：书房桌面上，一份打印文件中景，封面隐约是项目方案字样，旁边深色衬衫男子（图1）的手悬在文件上方犹豫是否翻开，台灯暖光，男子的表情谨慎。` },
    ],
  },
  {
    cpId: 'CP1-4', // 领导的"顺便"
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：傍晚办公室，一位55岁气质威严的男性领导（背影为主）把一份会议通知递给深色衬衫男子（图1），领导转身欲走，男子双手接过。办公室光线柔和，下班前氛围。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：深色衬衫男子（图1）独自站在办公室低头看手中的会议通知，若有所思，窗外夕阳。通知封面在手中虚化可见。` },
    ],
  },
  {
    cpId: 'CP1-5', // 周末前的平静
    frames: [
      { refs: [], prompt: `${STYLE}周五下午的办公室空景：工位整齐，电脑陆续关闭，金色夕阳从窗户斜照进来，桌上一盒月饼，宁静祥和的节前氛围，无人。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：周五下午办公室，深色衬衫男子（图1）收拾桌面准备下班，把手机和文件放进包里，窗外金色夕阳，表情放松。` },
    ],
  },
  {
    cpId: 'CP2-1', // 中秋前夜·家里的变化
    frames: [
      { refs: [REF.wyz], prompt: `${KEEP}。生成新场景：中秋前夜家庭客厅，茶几和地上堆着几个精美元素礼盒和手提袋，知性朴素的齐肩发女性（图1）正蹲着整理礼盒，暖黄灯光，节日前夕氛围。` },
      { refs: [REF.wyz], prompt: `${KEEP}。生成新场景：客厅茶几旁，齐肩发女性（图1）拿起一个包装精致的礼盒端详，表情好奇地发问，暖黄落地灯，礼盒丝带华丽。` },
      { refs: [REF.wyz, REF.lmy], prompt: `${KEEP}。生成新场景：客厅中，齐肩发女性（图1）手持精致礼盒看向丈夫，深色衬衫男子（图2）站在玄关处认出礼盒、表情微变。暖黄灯光下氛围微妙。` },
    ],
  },
  {
    cpId: 'CP2-2B', // 家宴试探（下）
    frames: [
      { refs: [REF.zw, REF.lmy], prompt: `${KEEP}。生成新场景：中秋家宴上，微胖polo衫男子（图1）不放弃地继续给深色衬衫男子（图2）斟酒劝酒，笑容热络执着；图2男子表情为难。暖黄灯光，圆桌菜肴。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：家宴桌旁，深色衬衫男子（图1）手持酒杯停在半空的犹豫中景，目光低垂思考，背景暖黄虚化人影。` },
    ],
  },
  {
    cpId: 'CP2-3', // 张伟送你回家
    frames: [
      { refs: [REF.zw, REF.lmy], prompt: `${KEEP}。生成新场景：夜晚车内，微胖polo衫男子（图1）开车，状似随意地与副驾驶的深色衬衫男子（图2）交谈，车窗外城市夜景灯光流动，仪表盘微光。` },
      { refs: [REF.zw, REF.lmy], prompt: `${KEEP}。生成新场景：夜晚车内中景，微胖polo衫男子（图1）侧过头看向副驾驶，眼神试探；深色衬衫男子（图2）望着窗外，表情警觉。仪表盘微光，夜景拖影。` },
    ],
  },
  {
    cpId: 'CP2-4', // 刘总的压岁钱
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：中秋走亲的中式客厅，一位45岁发福商人模样的男子笑着把一个厚厚的红包塞给一个小男孩，深色衬衫男子（图1）站在旁边看着，红木沙发茶几果盘，暖黄灯光。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：客厅中，小男孩手里捏着厚红包仰头看向父亲，深色衬衫男子（图1）低头看着那个厚红包、表情凝重犹豫的中景。暖黄灯光。` },
    ],
  },
  {
    cpId: 'CP2-5', // 老周的聚会电话
    frames: [
      { refs: [REF.lmy, REF.wyz], prompt: `${KEEP}。生成新场景：假期家中客厅，深色衬衫男子（图1）站着接手机电话，表情从放松转为犹豫；齐肩发女性（图2）在沙发旁叠衣服，侧耳旁听。午后阳光，家常氛围。` },
      { refs: [REF.wyz], prompt: `${KEEP}。生成新场景：客厅沙发上，齐肩发女性（图1）停下手中叠衣服的动作，眼神复杂地望向一旁，欲言又止的中景，午后阳光柔和。` },
    ],
  },
  {
    cpId: 'CP2-6', // 返程·妻子的发现
    frames: [
      { refs: [REF.wyz], prompt: `${KEEP}。生成新场景：深夜家庭客厅，落地灯昏黄，齐肩发女性（图1）穿着家居服坐在沙发上等待，面前茶几上一杯凉茶，窗外深夜。` },
      { refs: [REF.wyz, REF.lmy], prompt: `${KEEP}。生成新场景：深夜客厅玄关，齐肩发女性（图1）接过深色衬衫男子（图2）手中的一盒茶叶低头查看，语气平静地询问；男子刚进门，神色疲惫带一丝心虚。昏黄灯光。` },
    ],
  },
  {
    cpId: 'CP3-1', // 快递里的"办公用品"
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：周一上午办公室，深色衬衫男子（图1）在工位上拆开一个快递纸箱，里面是一套高档钢笔礼盒，黑色丝绒衬底。上午明亮光线，办公隔断背景。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：办公桌中景，拆开的快递盒里高档钢笔礼盒和一张无署名祝福卡片，深色衬衫男子（图1）的手指拿起卡片端详，表情警觉。` },
    ],
  },
  {
    cpId: 'CP3-2', // 赵刚传话
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：下午办公室，深色衬衫男子（图1）靠在办公椅上看手机微信，眉头微皱，窗外午后阳光，表情若有所思。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：办公室内，深色衬衫男子（图1）放下手机手指轻敲桌面的沉思中景，桌上文件整齐，表情权衡。` },
    ],
  },
  {
    cpId: 'CP3-3B', // 钱芳的第二次联系
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：周四下午办公室，深色衬衫男子（图1）看着手机屏幕，屏幕上是一张照片消息的模糊反光，男子表情微妙。午后阳光。` },
      { refs: [REF.qf], prompt: `${KEEP}。生成新场景：户外活动展板前，妆容精致的卷发女性（图1）举着手机自拍，背景是蓝色科技感的智慧城市宣传展板，她笑容自信。` },
    ],
  },
  {
    cpId: 'CP3-4', // 老周的"敲边鼓"
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：办公楼楼梯间，一位50岁微胖男同事（老周）拉着深色衬衫男子（图1）抽烟说悄悄话，老周挤眉弄眼，男子表情微妙。楼梯间灰色光线。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：楼梯间里，50岁微胖男同事压低声音意味深长地说话的中景，深色衬衫男子（图1）侧脸倾听、眼神思索。灰色调。` },
    ],
  },
  {
    cpId: 'CP3-5', // 空档期的平静（2026-09-15：与 CP1-5 视觉区分——暮色+国庆装饰，避免"回到第一章"错觉）
    frames: [
      { refs: [], prompt: `${STYLE}国庆假期前一天的暮色办公室：工位电脑陆续关闭，窗外城市楼宇挂起节日彩灯和红色国庆装饰，深蓝色暮色（与午后金色夕阳截然不同），桌上一部手机屏幕亮着。长假将至的空旷感。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：国庆前夜暮色中，深色衬衫男子（图1）独自站在办公室窗前看着手机里接连弹出的微信消息，窗外是缀满节日彩灯和红色装饰的城市夜景，深蓝色调，男子侧影凝重。` },
    ],
  },
  {
    cpId: 'CP4-1B', // 会所·留下（下）
    frames: [
      { refs: [REF.zw, REF.lmy], prompt: `${KEEP}。生成新场景：高档会所门口夜色中，微胖polo衫男子（图1）拍拍深色衬衫男子（图2）的肩膀半推半拉地往大门引，笑着劝说；图2男子半推半就、脚步迟疑。门灯辉煌暧昧。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：深色衬衫男子（图1）迈进会所金碧辉煌大门的背影，门口迎宾鞠躬，门内灯光璀璨奢华，男子背影有一丝沉重。夜色对比强烈。` },
    ],
  },
  {
    cpId: 'CP4-2A', // 酒桌·透个底（上）
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：高档会所包间，深色木质装修，圆桌上名贵酒水和精致菜品，一位45岁发福商人（刘总）举杯向深色衬衫男子（图1）致意，皮质沙发暖黄暧昧灯光。` },
      { refs: [REF.zw, REF.lmy], prompt: `${KEEP}。生成新场景：会所包间酒桌旁，微胖polo衫男子（图1）凑到深色衬衫男子（图2）耳边压低声音说话，表情试探；图2男子端着酒杯，眼神警觉。桌上名酒清晰可见。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：包间酒桌另一侧，一位45岁发福商人假装与旁人说话但耳朵明显在听这边，深色衬衫男子（图1）注意到这一细节的表情中景，暖黄暧昧灯光。` },
    ],
  },
  {
    cpId: 'CP4-2B', // 酒桌透底（下）
    frames: [
      { refs: [REF.zw, REF.lmy], prompt: `${KEEP}。生成新场景：会所包间，微胖polo衫男子（图1）不放弃地继续劝深色衬衫男子（图2），身体前倾语气恳切；图2男子靠向椅背，表情为难挣扎。暖黄灯光，桌上残酒。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：包间里深色衬衫男子（图1）握着酒杯指节微白的挣扎中景，目光低垂，背景暖黄虚化。` },
    ],
  },
  {
    cpId: 'CP4-3', // 牌局·带点彩头
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：会所包间牌桌，绿色台呢桌面上散落扑克牌和几叠现金，一位50岁微胖男同事笑着招呼大家就座，深色衬衫男子（图1）站在桌旁犹豫。灯光集中在桌面，四周昏暗。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：牌桌旁一位45岁发福商人熟练地洗牌的中景，旁边现金筹码堆叠；深色衬衫男子（图1）在画面边缘观望、表情警惕犹豫。桌面灯光聚焦，氛围市井危险。` },
    ],
  },
  {
    cpId: 'CP4-5', // 钱芳的国庆邀约
    frames: [
      { refs: [REF.qf], prompt: `${KEEP}。生成新场景：白天景区步道，妆容精致的卷发女性（图1）站在一块蓝色智慧城市宣传展板附近自拍，秋高气爽，她打扮时尚、笑容明媚。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：国庆假期家中阳台，深色衬衫男子（图1）靠着栏杆看手机微信，表情犹豫权衡，午后阳光，远处城市楼景。` },
    ],
  },
  {
    cpId: 'CP4-5B', // 妻子发现你凌晨才回家
    frames: [
      { refs: [REF.wyz], prompt: `${KEEP}。生成新场景：深夜客厅，落地灯昏黄，齐肩发女性（图1）坐在沙发上抱着靠枕等待，眼神望向门口方向，表情疲惫担忧，窗外深夜城市零星灯火。` },
      { refs: [REF.wyz, REF.lmy], prompt: `${KEEP}。生成新场景：深夜客厅玄关处，齐肩发女性（图1）站在客厅中看着刚进门的深色衬衫男子（图2），眼神复杂地轻声询问；男子神色疲惫躲闪。昏黄孤灯，氛围微妙压抑。` },
    ],
  },
  {
    cpId: 'CP4-6', // 假期最后一天
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：国庆尾声的家中客厅，深色衬衫男子（图1）陷在沙发里休息，手机放在茶几上，表情疲惫出神，午后斜阳，假期将尽的慵懒与沉重。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：客厅茶几上手机屏幕亮着几条微信消息的中景，旁边一杯凉茶，深色衬衫男子（图1）的手伸向手机又停住，犹豫氛围。` },
    ],
  },
  {
    cpId: 'CP5-1', // 组织来电
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：节后早晨家中书房，深色衬衫男子（图1）坐在书桌前，桌上手机震动亮起，男子伸手去拿又停顿，晨光清冷，神情凝重。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：书房书桌中景，深色衬衫男子（图1）的指尖悬在亮屏手机上方迟迟不敢点开，晨光斜照桌面，紧张氛围。` },
    ],
  },
  {
    cpId: 'CP5-2', // 妻子发现了贵重物品
    frames: [
      { refs: [REF.wyz], prompt: `${KEEP}。生成新场景：白天家中卧室，齐肩发女性（图1）收拾衣柜时发现茶叶盒、钢笔礼盒和一份项目材料，她捧着这些东西站在床边，表情疑惑。白天自然光。` },
      { refs: [REF.wyz, REF.lmy], prompt: `${KEEP}。生成新场景：家中客厅，齐肩发女性（图1）拿着茶叶钢笔和文件材料走向深色衬衫男子（图2）平静地询问来源；男子抬头看见这些东西、表情一滞。白天自然光。` },
    ],
  },
  {
    cpId: 'CP5-3', // 老领导的提醒
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：家中客厅，深色衬衫男子（图1）握着手机接听电话，听到内容后手心冒汗、表情紧张，站在窗边，窗外白天城市景象。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：窗边，深色衬衫男子（图1）挂断电话后握着手机沉思的侧影，望着窗外，表情沉重自省，午后光线。` },
    ],
  },
  {
    cpId: 'CP5-4', // 钱芳线·节后呼应
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：家中书房，深色衬衫男子（图1）看着手机上的微信消息，脸色微变，晨光清冷，紧张氛围。` },
      { refs: [REF.qf], prompt: `${KEEP}。生成新场景：庄重的灰色办公楼主入口前，妆容精致的卷发女性（图1）站在台阶下回望，神情紧张不安，手里攥着手机。阴天冷色调。` },
    ],
  },
  {
    cpId: 'CP5-4B', // 组织谈话深化
    frames: [
      { refs: [REF.chen, REF.lmy], prompt: `${KEEP}。生成新场景：纪检谈话室，简洁白墙，一张长桌两侧对坐，花白短发穿深色夹克的纪检干部（图1）翻开记录本平静地说话；深色衬衫男子（图2）坐在对面，坐姿拘谨。冷灰色调，严肃压抑。` },
      { refs: [REF.chen, REF.lmy], prompt: `${KEEP}。生成新场景：谈话室内，花白短发纪检干部（图1）从记录本上抬起头，目光沉稳锐利地直视对面的深色衬衫男子（图2），男子喉结微动、额头微汗。冷灰严肃氛围。` },
    ],
  },
  {
    cpId: 'CP5-5', // 开工前的最后抉择
    frames: [
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：深夜书房，深色衬衫男子（图1）站在窗前望着窗外夜景的背影，桌上台灯孤独暖光，窗前剪影沉重，抉择前夜氛围。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：书房书桌前，深色衬衫男子（图1）看着手机上接连而来的微信消息，眉头紧锁陷入沉思，台灯暖光，桌面散落文件。` },
    ],
  },
  {
    cpId: 'CP5-6', // 终局时刻——内心独白
    frames: [
      { refs: [], prompt: `${STYLE}深夜书房书桌中景：桌面台灯孤独暖光下，整齐摆着一盒茶叶、一套钢笔、一份文件材料和一部手机，窗外远处烟花余烬。每样物品都像一个选择的物证，安静肃穆。` },
      { refs: [REF.lmy], prompt: `${KEEP}。生成新场景：深夜书房，深色衬衫男子（图1）独自坐在书桌前，看着桌上的茶叶钢笔材料和手机，陷入深深的沉思自省，台灯暖光勾勒轮廓，窗外烟花散尽后的夜空。` },
    ],
  },
];

async function generate(prompt) {
  const res = await fetch(`${BASE}/images/generations`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: MODEL, prompt, size: '1536x1024', n: 1 }),
  });
  if (!res.ok) throw new Error(`gen ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  return Buffer.from(data.data[0].b64_json, 'base64');
}

async function editWithRefs(refs, prompt) {
  const form = new FormData();
  form.append('model', MODEL);
  for (const ref of refs) {
    form.append('image[]', new Blob([fs.readFileSync(ref)]), path.basename(ref));
  }
  form.append('prompt', prompt);
  form.append('size', '1536x1024');
  const res = await fetch(`${BASE}/images/edits`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${API_KEY}` },
    body: form,
  });
  if (!res.ok) throw new Error(`edit ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  return Buffer.from(data.data[0].b64_json, 'base64');
}

async function withRetry(fn, label, maxRetries = 3) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      console.error(`  重试 ${attempt + 1}/${maxRetries}: ${err.message.slice(0, 80)}`);
      if (attempt === maxRetries) throw err;
      await new Promise((r) => setTimeout(r, 15000)); // 503 等多为上游拥塞，等 15s 再试
    }
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  let success = 0;
  let failed = 0;

  for (const cp of BEAT_SCENES) {
    for (let i = 0; i < cp.frames.length; i++) {
      const frame = cp.frames[i];
      const filename = `${cp.cpId}-${i}-real`;
      const filepath = path.join(OUT_DIR, `${filename}.png`);
      // 已生成（PNG 待压缩或 webp 已完成）的帧跳过，不重复生成
      if (fs.existsSync(filepath) || fs.existsSync(path.join(OUT_DIR, `${filename}.webp`))) {
        continue;
      }
      const mode = frame.refs.length > 0 ? `编辑(参考${frame.refs.length}人)` : '纯生成';
      try {
        console.log(`⏳ ${filename} [${mode}]...`);
        const buffer = await withRetry(
          () => (frame.refs.length > 0 ? editWithRefs(frame.refs, frame.prompt) : generate(frame.prompt)),
          filename,
        );
        fs.writeFileSync(filepath, buffer);
        console.log(`✅ 完成: ${filename} (${(buffer.length / 1024).toFixed(0)}KB)`);
        success++;
        await new Promise((r) => setTimeout(r, 2000)); // 限流：请求间隔 2s
      } catch (err) {
        console.error(`❌ 失败: ${filename} - ${err.message}`);
        failed++;
      }
    }
  }
  console.log(`\n生成完成！成功: ${success}, 失败: ${failed}`);
}

main().catch((err) => {
  console.error(`致命错误: ${err.message}`);
  process.exit(1);
});
