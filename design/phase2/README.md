# 《双节·关口》第二期 · 图画+微动效视觉系统

> **版本**：v1.0
> **日期**：2026-08-28
> **方案**：图画+微动效（非AI视频）
> **目标**：9月交稿

---

## 一、方案概述

### 1.1 核心决策

| 决策项 | 选择 | 理由 |
|:---|:---|:---|
| 视觉形式 | 静态图画 + CSS微动效 | 时间紧、成本低、信创兼容 |
| 实现方式 | SVG优先，PNG兜底 | 矢量清晰、文件小、可缩放 |
| 动效范围 | 入场/过渡/氛围 | 克制、不喧宾夺主 |
| 交互升级 | 场景背景+角色表情 | 增强沉浸，不改核心玩法 |

### 1.2 与一期关系

```
一期（文本MVP）          二期（图画+微动效）
├─ 纯文本叙事      →    ├─ 文本+场景背景图
├─ 无角色视觉      →    ├─ 角色头像/表情变化
├─ 简单过渡        →    ├─ 章节过渡动画
└─ 结局文字描述    →    └─ 结局视觉化呈现
```

**铁律**：一期引擎核心（state/ruleEngine/endingJudge）**零改动**，二期仅扩展表现层。

---

## 二、场景视觉规格

### 2.1 九场景清单

| 序号 | 场景ID | 名称 | 章节 | 情绪 | 底色 | 核心元素 |
|:---:|:---|:---|:---:|:---|:---|:---|
| 1 | `office-ch1` | 公司办公室 | Ch1 | 平稳日常 | `#FAF7F0` | 办公桌、节礼堆、文件 |
| 2 | `car-evening` | 傍晚车内 | Ch1-2 | 私密空间 | `#F9F5ED` | 方向盘、手机、街景 |
| 3 | `home-warm` | 家·客厅 | Ch1-2 | 温暖 | `#F7F1E2` | 沙发、茶几、电视 |
| 4 | `mid-autumn` | 中秋家宴 | Ch2 | 团圆温暖 | `#F7F1E2` | 圆桌、月饼、灯光 |
| 5 | `balcony-night` | 阳台夜色 | Ch2 | 暧昧试探 | `#2C3E50` | 夜景、抽烟剪影 |
| 6 | `club-luxury` | 高档会所 | Ch4 | 奢华危险 | `#E6EAEF` | 包间、酒水、灯光 |
| 7 | `car-drunk` | 酒驾车内 | Ch4 | 侥幸→毁灭 | `#0E0F12` | 切黑、警灯闪烁 |
| 8 | `interrogation` | 纪检约谈室 | Ch5 | 压抑严肃 | `#E0E0E0` | 白墙、桌椅、严肃 |
| 9 | `study-final` | 书房终局 | Ch5 | 沉思反省 | 结局色 | 书桌、窗外、独坐 |

### 2.2 场景切换映射

```typescript
// 章节 → 场景映射
const CHAPTER_SCENES: Record<number, string[]> = {
  1: ['office-ch1', 'car-evening', 'home-warm'],
  2: ['mid-autumn', 'balcony-night', 'home-warm'],
  3: ['office-ch1', 'car-evening'],  // 空档暗涌
  4: ['club-luxury', 'car-drunk'],   // 国庆深陷
  5: ['interrogation', 'study-final'], // 节后代价
};
```

---

## 三、角色视觉规格

### 3.1 五角色清单

| 角色 | 身份 | 视觉锚点 | 表情变化 |
|:---|:---|:---|:---|
| 李明远 | 主角·42岁中层干部 | 深蓝灰、疲态、商务休闲 | 平静→犹豫→焦虑→悔恨 |
| 王雅芝 | 妻子·中学教师 | 暖米色、知性温和 | 温和→暗示→质问→失望 |
| 张伟 | 老同学·围猎者 | 深棕、圆滑、热情 | 热情→暗示→逼迫 |
| 钱芳 | 管理服务对象 | 暗红、暧昧、危险 | 微笑→靠近→威胁 |
| 陈组长 | 纪检组长 | 冷灰、严肃、权威 | 严肃→质问→宣判 |

### 3.2 表情状态机

```typescript
type ExpressionState = 
  | 'neutral'    // 平静
  | 'hesitant'   // 犹豫
  | 'anxious'    // 焦虑
  | 'regretful'  // 悔恨
  | 'warm'       // 温和
  | 'suggestive' // 暗示
  | 'questioning'// 质问
  | 'disappointed' // 失望
  | 'threatening' // 威胁
  | 'stern';     // 严肃
```

---

## 四、微动效系统

### 4.1 动效分类

| 类别 | 用途 | 时长 | 曲线 |
|:---|:---|:---:|:---|
| 场景入场 | 新场景淡入 | 500ms | ease-out |
| 场景氛围 | 背景微动 | 8s循环 | ease-in-out |
| 章节过渡 | 章节切换 | 800ms | ease-in-out |
| 角色表情 | 表情变化 | 300ms | ease-out |
| 结局揭示 | 结局展现 | 1000ms | ease-out |

### 4.2 CSS变量

```css
:root {
  /* 动效时长 */
  --duration-scene-enter: 500ms;
  --duration-scene-ambient: 8000ms;
  --duration-chapter-transition: 800ms;
  --duration-expression: 300ms;
  --duration-ending-reveal: 1000ms;
  
  /* 动效曲线 */
  --ease-standard: ease-out;
  --ease-dramatic: ease-in-out;
}
```

---

## 五、组件架构

### 5.1 新增组件

```
src/presentation/
├── components/
│   ├── SceneBackground.tsx    # 场景背景（图+底色+氛围动效）
│   ├── CharacterPortrait.tsx  # 角色头像（表情状态）
│   ├── ChapterTransition.tsx  # 章节过渡动画
│   └── EndingVisual.tsx       # 结局视觉呈现
├── scenes.ts                  # 场景配置
├── expressions.ts             # 表情配置
└── presentation.css           # 扩展样式
```

### 5.2 组件关系

```
App
├── ChapterView (升级)
│   ├── SceneBackground (新增)
│   ├── NarrationCard (现有)
│   ├── CharacterPortrait (新增)
│   └── OptionCard (现有)
├── ChapterTransition (新增)
├── EndingView (升级)
│   └── EndingVisual (新增)
└── DrunkDrivingTransition (现有)
```

---

## 六、资产清单

### 6.1 场景背景（9个）

| 文件 | 场景 | 尺寸 | 格式 |
|:---|:---|:---:|:---|
| `scenes/office-ch1.svg` | 公司办公室 | 1920×1080 | SVG |
| `scenes/car-evening.svg` | 傍晚车内 | 1920×1080 | SVG |
| `scenes/home-warm.svg` | 家·客厅 | 1920×1080 | SVG |
| `scenes/mid-autumn.svg` | 中秋家宴 | 1920×1080 | SVG |
| `scenes/balcony-night.svg` | 阳台夜色 | 1920×1080 | SVG |
| `scenes/club-luxury.svg` | 高档会所 | 1920×1080 | SVG |
| `scenes/car-drunk.svg` | 酒驾车内 | 1920×1080 | SVG |
| `scenes/interrogation.svg` | 纪检约谈室 | 1920×1080 | SVG |
| `scenes/study-final.svg` | 书房终局 | 1920×1080 | SVG |

### 6.2 角色表情（5角色×4表情=20个）

| 角色 | 表情文件 |
|:---|:---|
| 李明远 | `characters/li-mingyuan-{neutral,hesitant,anxious,regretful}.svg` |
| 王雅芝 | `characters/wang-yazhi-{warm,suggestive,questioning,disappointed}.svg` |
| 张伟 | `characters/zhang-wei-{warm,suggestive,threatening}.svg` |
| 钱芳 | `characters/qian-fang-{smile,approach,threat}.svg` |
| 陈组长 | `characters/chen-leader-{stern,questioning,sentencing}.svg` |

### 6.3 结局视觉（6个）

| 结局 | 文件 | 主色调 |
|:---|:---|:---|
| E1 | `endings/e1-peaceful.svg` | `#1B7340` |
| E2 | `endings/e2-warning.svg` | `#8B6914` |
| E3 | `endings/e3-caution.svg` | `#B5451B` |
| E4 | `endings/e4-demotion.svg` | `#9B1B1B` |
| E5 | `endings/e5-expulsion.svg` | `#7A0E0E` |
| E6 | `endings/e6-detention.svg` | `#2C2C2C` |

---

## 七、开发计划

### Week 1-2: 视觉资产生产

| 日期 | 任务 | 交付 |
|:---|:---|:---|
| D1-2 | 场景SVG设计（9个） | 场景背景图 |
| D3-4 | 角色SVG设计（5角色） | 角色表情图 |
| D5 | 结局SVG设计（6个） | 结局视觉图 |

### Week 3-4: 组件开发

| 日期 | 任务 | 交付 |
|:---|:---|:---|
| D1-2 | SceneBackground组件 | 场景背景系统 |
| D3 | CharacterPortrait组件 | 角色表情系统 |
| D4 | ChapterTransition组件 | 章节过渡动画 |
| D5 | EndingVisual组件 | 结局视觉系统 |

### Week 5: 整合测试

| 日期 | 任务 | 交付 |
|:---|:---|:---|
| D1-2 | 组件整合 | 完整视觉系统 |
| D3-4 | 测试打磨 | 测试报告 |
| D5 | 合规审查 | 审查记录 |

### Week 6: 交付

| 日期 | 任务 | 交付 |
|:---|:---|:---|
| D1-2 | 构建优化 | 优化后产物 |
| D3-4 | 文档编写 | 使用指南 |
| D5 | 最终验收 | 交付确认 |

---

## 八、验收标准

| # | 验收项 | 标准 |
|:---:|:---|:---|
| AC1 | 场景背景正确显示 | 9场景按章节正确切换 |
| AC2 | 角色表情状态正确 | 5角色表情随剧情变化 |
| AC3 | 微动效流畅 | 无卡顿，60fps |
| AC4 | 性能达标 | 低端设备流畅运行 |
| AC5 | 风格一致 | 符合美术圣经规范 |
| AC6 | 严肃性合规 | 党建部审查通过 |

---

*文档结束 · 第二期图画+微动效视觉系统 v1.0*
