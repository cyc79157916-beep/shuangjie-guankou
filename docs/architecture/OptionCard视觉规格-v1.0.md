# 《双节·关口》OptionCard 视觉规格 v1.0（D1 终稿）

> **项目**：2026年创新警示教育·互动AI影视游戏《双节·关口》
> **版本**：v1.0（Sprint 3 · UI 层 · OptionCard 组件规格 · D1 终稿）
> **编制**：林绘澄（Lin Wayson）· 美术总监
> **日期**：2026年
> **对应美术圣经**：`design/art/美术圣经-v1.0.md`（v1.0）
> **对应资产规格**：`design/art/资产规格-v1.0.md`（v1.0）
> **对应工程接口**：`docs/architecture/UI渲染层接口-v1.0.md`（S3.2 · 程基岩）
> **对接目标**：工程侧 `RenderView` 按 D1 对接消费本规格
> **适用范围**：第一期文本互动版MVP（Web 端 React+Vite+TypeScript）；零外部依赖、信创兼容、WCAG 2.1 AA
> **交付形态**：仅规格文档（Markdown）+ Props 生产契约；不含 React 代码

---

## 0. 文档状态与重大裁定

| 项 | 状态 |
|:---|:---|
| 本文定位 | D1 终稿，与 S3.2 工程接口（`UI渲染层接口-v1.0.md` §4）配对，美术侧消费的权威依据 |
| ⚠️ **§1.4 运行时统一 · 已裁定** | 美术圣经 v1.0 §1.4「选项不暴露类型」为既定决策；**文策渊已裁定 default = OFF（2026-07-20）**：运行时三档（green/yellow/orange）不靠颜色区分。**区分版色值保留为开关=ON 样式，仅用于结局回顾 EndingView / 调试 / 可访问性模式** |
| 教育学依据 | 若运行时按绿/黄/橙着色，玩家会无脑选绿、永不经历"温水煮青蛙"，警示教育目的落空（设计方案 v1.2 支柱二「不能靠看通关」） |
| 工程约束 | **stub/工程实现默认 `--option-reveal-type = OFF`，不写区分色**；区分色仅于 EndingView 回顾 / 调试 / 可访问性模式开启（文策渊裁定，2026-07-20） |
| 党建部待审批 | 见 §9 清单（选项不标 ABC、锁卡文案 tone、保底词等） |
| 代码约束 | 不写 React 代码，仅规格 + Props 契约 |

---

## 1. 与美术圣经一致性说明

### 1.1 继承（直接沿用，无偏离）

| 维度 | 来源 | 取值 |
|:---|:---|:---|
| 容器宽度 | 圣经 §4.2.3 | `max-width: 680px`，居中，与 NarrationCard 同宽 |
| 圆角 | 圣经 §4.6 | `--radius-md` (8px) |
| 默认边框 | 圣经 §4.2.3 | 1px solid `--border-default` (`#E0DCD3`) |
| 选项字号 | 圣经 §3.2 | `--font-option` 16px / 行高 1.60 |
| 内边距 | 圣经 §4.2.3 | 16px 20px |
| 间距系统 | 圣经 §4.5 | `--space-*` 令牌 |
| 入场 stagger | 圣经 §8.2 | 每卡延迟 100ms，200ms ease-out（仅视觉节奏，非顺序语义） |
| Focus 态 | 圣经 §4.2.3 / §9.4 | 2px solid `--color-primary` outline，2px offset |
| 信创零依赖 | 圣经 §1.2 | 纯 CSS + 内联 SVG，`currentColor` 着色 |
| WCAG AA | 圣经 §9 | 正文 ≥4.5:1，UI 组件 ≥3:1 |

### 1.2 新增 / 细化（相对美术圣经 v1.0，均不冲突 §1.4）

| 条目 | 说明 | 状态 |
|:---|:---|:---|
| 运行时区分开关 | §3 `--option-reveal-type`（default OFF） | 新增 |
| 锁定原因提示 | §4 规则级原因行 + 恒定微文案 | 新增 |
| alwaysAvailable 保底角标 | §5 品牌主色强调 | 新增 |
| regulationRefs 法规角标 | §8 v1 轻量 tooltip | 新增 |
| §4.2.3 / §4.2.4 / §4.2.5 | 本规格取代并细化 | 细化 |

---

## 2. 卡片布局

### 2.1 结构（自上而下）

```
┌──────────────────────────────────────────────────────────┐
│ [语义图标?] 选项文本（--font-option）  [📖N] [✓保底?] [🔒?] │  ← 主体行（右侧状态区）
│ 锁定态附加：🔒 此刻已无法回头（恒定）                       │  ← 仅锁定态
│           原因行：退路已焊死，抽身之路关闭（lockedReason）   │  ← 仅锁定态
└──────────────────────────────────────────────────────────┘
```

| 区域 | 元素 | 规格 |
|:---|:---|:---|
| 主体行 | 语义图标（仅 `--option-reveal-type=ON` 时显示） | 16×16px 内联 SVG，`currentColor`，文字左，右距 `--space-sm`(8px) |
| 主体行 | 选项文本 | `--font-option` 16px/1.60，`--text-primary` |
| 状态区·法规 | 📖 角标 + 数量（如 📖2） | 见 §8 |
| 状态区·保底 | 「✓ 保底」标签 | 仅 `alwaysAvailable`，见 §5 |
| 状态区·锁定 | 🔒 图标 | 仅 `locked`，见 §4 |
| 锁定提示 | 恒定微文案 + 原因行 | 见 §4 |

### 2.2 容器规格（统一版 / 默认）

| 属性 | 规格 |
|:---|:---|
| 容器宽度 | `max-width: 680px; margin: 0 auto` |
| 背景 | `--bg-surface` (`#FFFFFF`)（锁定态除外） |
| 圆角 | `--radius-md` (8px) |
| 边框 | 1px solid `--border-default` (`#E0DCD3`)（保底/锁定态除外） |
| 内边距 | 16px 20px |
| 阴影 | 无（hover 时 `--shadow-sm`） |
| 文本 | `--font-option` 16px / 1.60，`--text-primary` |
| 光标 | 可选 `cursor: pointer`；锁定 `cursor: not-allowed` |
| 过渡 | `--transition-fast` (150ms ease-out) |
| 卡片间距 | 选项间 `--space-md` (16px) |
| 入场动效 | `opacity 0→1` + `translateY 6px→0`，200ms ease-out，stagger 100ms |

### 2.3 四态 ASCII 线框（默认 OFF · 统一版）

```
【可选·统一态（OFF，默认）】
┌───────────────────────────────────────────┐
│  退回去，只留自己买的那一份        📖1       │  白底 / --border-default / 无语义图标
└───────────────────────────────────────────┘

【锁定态】
┌───────────────────────────────────────────┐
│  🔒 此刻已无法回头                          │  灰底 --locked-bg
│     退路已焊死，抽身之路关闭                │  灰字 --locked-text
└───────────────────────────────────────────┘

【保底态（alwaysAvailable）】
┌───────────────────────────────────────────┐
│  叫个代驾，把车留这儿            ✓ 保底     │  2px --color-primary 边框 + 浅底
└───────────────────────────────────────────┘

【可选·区分态（ON，仅结局回顾 / 调试 / 可访问性模式）】
┌───────────────────────────────────────────┐
│ 🛡 退回去…           📖1                     │  左色条4px --opt-green / 边框 --opt-green-border
├───────────────────────────────────────────┤
│ ⚠ 先收下，回头再处理                        │  左色条4px --opt-yellow / 边框 --opt-yellow-border
├───────────────────────────────────────────┤
│ ⬇ 反正都到这步了                            │  左色条4px --opt-orange / 边框 --opt-orange-border
└───────────────────────────────────────────┘
```

---

## 3. 三档 type 视觉映射（由 `--option-reveal-type` 开关控制）

> **核心裁定（文策渊，2026-07-20）**：运行时默认 **不**靠颜色区分三档（`--option-reveal-type = OFF`）。区分版色值为「可选增强」，仅用于**结局回顾 EndingView / 调试 / 可访问性模式**，通过开关开启。回顾场景（EndingView）例外，见 §3.4。

### 3.1 开关定义

```css
/* 默认（OFF）：运行时统一，不靠颜色区分三档 —— 符合美术圣经 §1.4 */
.options { /* --option-reveal-type: off; 默认不声明 */ }

/* ON：区分版，仅结局回顾 EndingView / 调试 / 可访问性模式 启用（文策渊裁定 default=OFF，2026-07-20） */
.options[data-reveal-type="on"] { /* 启用 §3.2 区分样式 */ }
```

- 卡片以 `data-type="green|yellow|orange"` 属性驱动 CSS（`type` 字段始终透传，仅视觉消费受开关约束）。
- **文策渊已裁定 default = OFF（2026-07-20）；stub/工程实现保持 OFF，区分色仅于 EndingView 回顾 / 调试 / 可访问性模式开启。**

### 3.2 区分版色值（开关 = ON 时生效，仅用于结局回顾 / 调试 / 可访问性模式）

设计令牌复用美术圣经 §2.4 `--opt-*`（`--opt-*` 原仅用于总结界面，运行时同值复用保证两处语义一致）：

| 语义 | type | 文字 | 底色 | 边框 | 图标（16px 内联SVG） |
|:---|:---|:---|:---|:---|:---|
| 克制（安全） | `green` | `--opt-green` `#1B7340` | `--opt-green-bg` `#E8F5E9` | `--opt-green-border` `#4CAF50` | `ic-shield`（盾牌） |
| 轻妥协（警示） | `yellow` | `--opt-yellow` `#8B6914` | `--opt-yellow-bg` `#FFF8E1` | `--opt-yellow-border` `#D4A017` | `ic-warning`（三角叹号） |
| 深陷（危险） | `orange` | `--opt-orange` `#B5451B` | `--opt-orange-bg` `#FFF3E0` | `--opt-orange-border` `#E67E22` | `ic-arrow-down`（下行箭头） |

**三重冗余（不单靠颜色）**：左色条 4px + 边框染色 + 语义图标；**不染整卡底色、不染选项文字**（仍用 `--text-primary`），降低阅读干扰并满足色盲安全（圣经 §9.2）。

### 3.3 统一版（默认，OFF）

所有可选卡片视觉完全统一：白底 / `--border-default` / 无语义图标 / 无左色条。`type` 字段仍经 Props 透传（供 EndingView 回顾与未来开关使用），但运行时不消费其色彩语义。

### 3.4 区分色可用场景（文策渊裁定）

区分色（`--opt-*` 边框 + 左色条 + 🟢🟡🟠 图标）**仅可用于以下场景**，不影响运行时统一决策（§1.4）：

- **结局回顾 EndingView / SummaryView**：「关键选择回顾」（`ChoiceReviewCard`，圣经 §4.4）事后看清每次选择的真实性质；
- **调试模式**：开发 / QA 可视化三档分布；
- **可访问性模式**：为需要颜色辅助的玩家提供的可选增强（需用户主动开启）。

> 运行时游玩（ChapterView 选项卡片）**始终 OFF**，不靠颜色区分三档。

---

## 4. 锁定态视觉 + 锁定原因提示

> 锁定态是「统一版」与「区分版」**共同存在**的例外态，不受 §3 开关影响。锁的唯一来源是规则 `c`（退路焊死），见 S3.2 §1 / ADR-锁定状态机。

### 4.1 视觉（置灰 / 弱化方案）

| 属性 | 规格 |
|:---|:---|
| 背景 | `--locked-bg` (`#ECECEC`) |
| 边框 | 1px solid `--locked-border` (`#BDBDBD`) |
| 文字 | `--locked-text` (`#757575`)（对比度 4.5:1 临界值，仅非关键信息，符合圣经 §9.2） |
| 光标 | `cursor: not-allowed` |
| 交互 | `aria-disabled="true"` + `pointer-events: none`；保留 `tabindex` 供屏幕阅读器播报（**不用 HTML `disabled`**，以免移出朗读树） |
| 锁图标 | 内联 SVG `ic-lock` 16×16px，`--locked-text`，置状态区 |
| 恒定微文案 | 「此刻已无法回头」`--font-micro` 12px `--locked-text` |
| 原因行 | `lockedReason` 提供，`--font-caption` 14px `--locked-text` |
| 出场动效 | `opacity 0→1`（直接淡入，不 stagger），300ms ease-out；图标 + 文案延迟 200ms 淡入 |

> **视觉处理裁定**：采用**置灰（弱化）**；**不采用斜纹**（违背严肃克制基调、增加噪点，与零依赖纯 CSS 目标相悖）。

### 4.2 双层文案（获批）

锁卡显示两层文案：

1. **恒定状态提示**（美术常量，不进 ViewModel）：「此刻已无法回头」——所有锁定卡统一显示。
2. **规则级原因行**（来自 `lockedReason`，adapter 由 `lockedBy` 映射）：规则 c 文案「退路已焊死，抽身之路关闭」（内容层维护，可裁剪展示长度）。

> ⚠️ **待党建部 tone 审批**：「此刻已无法回头」「退路已焊死…」属面向受教育者文案，语气/措辞待党建工作部审定。

### 4.3 锁定原因映射（来源）

S3.2 §5.3 `LOCK_REASONS` 仅规则 `c` 有文案（`a`/`b`/`d` 不置灰为空）。`lockedReason` 由 adapter 提供，美术仅定样式，不改文案。

---

## 5. alwaysAvailable 保底角标（获批）

> 适用：CP4-4 酒驾一票否决场景的安全退路项（如「叫代驾」）。`alwaysAvailable=true` 时引擎保证恒 `available`（与 `locked` 互斥）。

### 5.1 设计原则

强调**仅标识「此路始终开放」**，用**品牌主色**（`--color-primary`）而**不**用三档语义色，避免把"保底项"误读为 green 安全档、亦不泄露类型语义。

### 5.2 视觉

| 属性 | 规格 |
|:---|:---|
| 边框 | 2px solid `--color-primary`（`--color-primary-border` 亦可） |
| 底色 | 极浅 `--color-primary-bg` (`#E8F0F7`) |
| 角标 | 右上「✓ 保底」：`ic-check` 16px `--color-primary` + `--font-label` 13px `--color-primary` |
| 语义图标 | 仍按 §3 渲染其 `type` 图标（区分版 ON 时）；强调边框独立于 type 色 |
| hover/active | 同 §3 对应档，边框保持 `--color-primary` 强化 |
| 焦点 | 2px `--color-primary` outline（全局一致） |

> ⚠️ **待党建部审批**：角标词「保底」待党建工作部审定；备选词「合规项」「安全项」。

---

## 6. 嵌套子选项（沿用美术圣经 §4.2.5）

规则 `a` 注入的嵌套子选项（`cp.nested`）视觉为父选项展开延续：容器 `margin-left: 16px`；顶部标签 `--font-label` 13px `--text-tertiary`（如「张伟（压低声音）：」）；子选项左 border 加 3px `--color-primary-border` 竖条；父选项选中后 300ms 展开 + 子选项 stagger 100ms。嵌套关系由 `ChapterView` 在父选项 `onSelect` 后渲染，不进入 `OptionCardProps` 字段。

---

## 7. OptionCard Props 生产契约（D1 关键交付 · 对齐工程 §4）

> 字段名/类型**完全对齐** S3.2 §4，免重映射。来源为引擎 `StoryRunner.render()` → adapter → `FrameViewModel`（见 S3.2 §2.3 / §5）。

### 7.1 `OptionCardProps`

| 字段 | 类型 | 必填 | 默认值 | 来源 | 美术侧语义 |
|:---|:---|:---:|:---:|:---|:---|
| `id` | `string` | ✅ | — | `Option.id` | React key；**不渲染 A/B/C 字母** |
| `type` | `'green'\|'yellow'\|'orange'` | ✅ | — | `Option.type` | 三档基调；默认 OFF 不消费色彩，ON 时驱动 §3.2 |
| `text` | `string` | ✅ | — | `Option.text` | 选项正文 |
| `locked` | `boolean` | ✅ | — | `!available`（RuleEngine） | 置灰态；`true` 时拦截 `onSelect` |
| `lockedReason` | `string` | ⚪（locked 时建议给） | — | adapter `LOCK_REASONS[lockedBy]` | 锁定原因行（§4.2） |
| `alwaysAvailable` | `boolean` | ✅ | `false` | `Option.alwaysAvailable ?? false` | 恒可点；驱动 §5 保底角标 |
| `onSelect` | `(id: string) => void` | ✅ | — | `ChapterView` 注入 | 点击/回车触发；`locked` 时组件内拦截 |
| `regulationRefs` | `string[]` | ⚪ | `[]` | `Option.regulationRefs` | 法规 id 列表；驱动 §8 角标 |

### 7.2 来源与映射

| Props 字段 | 引擎/ViewModel 来源 | 备注 |
|:---|:---|:---|
| `id` / `type` / `text` | `Option`（S3.2 §1） | 扁平投影，免整对象传递 |
| `locked` | `!available` | adapter 计算（S3.2 §5.3） |
| `lockedReason` | `LOCK_REASONS[lockedBy]` | adapter 映射，文案集中管理 |
| `alwaysAvailable` | `Option.alwaysAvailable ?? false` | 声明式，优先级最高 |
| `regulationRefs` | `Option.regulationRefs` | id 列表，内容解析在 RenderView 层 |

### 7.3 交互约定（与工程 §4 一致）

- `locked === true`：组件**不**触发 `onSelect`（拦截在 OptionCard 内）。
- `alwaysAvailable === true` 与 `locked === true` **互斥**（引擎保证）；若异常同时到达，以 `locked = false` 为准。
- `type` 透传，运行时默认 OFF 不消费色彩。

### 7.4 可访问性（WCAG 2.1 AA）

| 要求 | 实现 |
|:---|:---|
| 语义标签 | 可选卡 `role="button"` + `aria-label`（含 `text`）；选中 `aria-pressed` |
| 锁定态 | `aria-disabled="true"`，保留 `tabindex` 供朗读，不响应点击 |
| 焦点可见 | 2px `--color-primary` outline，2px offset |
| 色盲安全 | 区分版以「图标 + 色条 + 边框」三重冗余；默认 OFF 无色彩依赖 |
| 字号下限 | 任何可见文字 ≥14px（原因行/标签亦 ≥14px） |
| 减少动效 | 尊重 `prefers-reduced-motion`，关闭位移/淡入 |
| 朗读顺序 | 依 DOM 顺序，不依赖字母编号 |

---

## 8. regulationRefs v1 tooltip（轻量版 · 获批）

> v1 采用轻量呈现，不阻塞 D1。

### 8.1 视觉与交互

| 属性 | 规格 |
|:---|:---|
| 角标 | 卡片状态区右上「📖」（`ic-book` 16px，`--text-tertiary`）+ 数量（如 📖2，`--font-label` 13px） |
| 触发 | hover / focus（键盘可达），`aria-describedby` 关联提示 |
| tooltip 内容（v1 回退） | 通用提示：「本选项关联党纪法规，详见终局回顾」 |
| tooltip 内容（v2 增强） | 列具体法规名称（见 §8.2） |

### 8.2 v2 增强（记待办，不在本稿阻塞）

`regulationHints?: { code: string; name: string; summary?: string }[]`（与 `regulationRefs` 一一对应），由 `RenderView` 解析 `regulations.json` 后传入，tooltip 列具体法规名称。需届时扩展工程契约（S3.2 §4 `regulationRefs` 之外新增），本稿不阻塞。

---

## 9. 待审批 / 待裁定事项汇总

| # | 事项 | 当前落定 | 待裁定方 |
|:---|:---|:---|:---|
| 1 | **运行时是否区分三档 type** | `--option-reveal-type = OFF`（默认统一，已裁定）；区分色仅用于结局回顾 EndingView / 调试 / 可访问性模式 | **已裁定：default = OFF（文策渊，2026-07-20）** |
| 2 | 选项不标 ABC | **已定（2026-07-20）**：不渲染 A/B/C，改用 ①②③ 序号（视觉阅读锚点，`aria-hidden`，不暴露类型）；序号由 `OptionCardProps.index` 呈现层注入，`OptionCardData` 八字段契约保持 1:1 | 已定（用户拍板 2026-07-20） |
| 3 | 锁卡文案 tone | **已定（2026-07-20）**：维持「此刻已无法回头」+「退路已焊死，抽身之路关闭」 | 已定（用户拍板 2026-07-20） |
| 4 | 保底词 | **已定（2026-07-20）**：角标词「合规项」（品牌主色 `--safe-*`，与三档语义色解耦，避免误读为 green 安全档） | 已定（用户拍板 2026-07-20） |
| 5 | 章节底色 | 已落地中性默认（`--chapter-bg = --bg-base`）；五章情绪渐变（--chapter-bg-1~5）已留作预留令牌，待审批启用 | 待审批（默认中性已用） |
| 6 | 结局图标 | 推荐资产规格 §2.5 方案（盾/钟/文/降/叉/槌） | 党建部审批（推荐默认） |
| 7 | 对话标签色 | 推荐普通角色 --color-primary / 陈组长 --color-accent | 党建部审批（推荐默认） |
| 8 | regulationHints（v2） | 记待办，v1 回退通用提示「本选项关联党纪法规，详见终局回顾」（S3.5 已实现 v1 📖N tooltip，hover/focus + aria-describedby） | 待扩展工程契约（S3.3+） |

> **S3.5 落地说明（林绘澄，2026-07-20）**：视觉呈现已落到 `src/presentation/`（`tokens.css` 设计令牌 + `presentation.css` 组件样式，经 `main.tsx` 引入）。运行时默认**不**按 type 染色（守 §1.4 + 文策渊裁定）；区分版三档色经预留开关类 `.reveal-type` 控制，**默认不挂载**——仅结局回顾 `EndingView` / 调试 / 可访问性模式挂载后生效（`EndingView` 回顾项已加 `.ending-view__choice` 类与 `[data-type]` 钩子，待 S4 EndingJudge 补 `type` 数据即自动着色）。序号 ①②③、📖N tooltip、`合规项` 角标、锁定态置灰+双层文案均已实现。

---

> **文档结束**
>
> 本规格为《双节·关口》Sprint 3 UI 层 OptionCard 组件的 D1 终稿，与 S3.2 工程接口配对，供 `RenderView` 按 D1 对接消费。运行时三档区分以 `--option-reveal-type` 开关控制，**默认 OFF（统一版，文策渊已裁定 2026-07-20）**，区分色仅用于结局回顾 EndingView / 调试 / 可访问性模式；回顾场景（EndingView）可使用区分色，不影响运行时统一决策。Props 契约完全对齐工程 §4，免重映射。编制：林绘澄（Lin Wayson）。
