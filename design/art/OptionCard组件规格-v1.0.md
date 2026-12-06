# 《双节·关口》OptionCard 组件视觉规格 v1.0

> ⚠️ **本文为前期草稿，已被 `docs/architecture/OptionCard视觉规格-v1.0.md` 终稿取代，以该文为准。**

> **项目**：2026年创新警示教育·互动AI影视游戏《双节·关口》
> **版本**：v1.0（Sprint 3 · UI 层 · OptionCard 组件规格）
> **编制**：林绘澄（Lin Wayson）· 美术总监
> **日期**：2026年
> **对应美术圣经**：`design/art/美术圣经-v1.0.md`（v1.0）
> **对应资产规格**：`design/art/资产规格-v1.0.md`（v1.0）
> **对应引擎类型**：`src/core/types.ts`（`Option` / `ChoicePoint` / `Availability`）
> **对接目标**：工程侧 `RenderView` 消费本规格完成 D1 对接
> **适用范围**：第一期文本互动版MVP（Web 端 React+Vite+TypeScript）；零外部依赖、信创兼容、WCAG 2.1 AA
> **交付形态**：仅规格文档（Markdown）+ Props 数据契约；不含 React 代码

---

## 0. 文档状态与重大偏离声明

本规格为 OptionCard（运行时选项卡片）的 Sprint 3 权威视觉规格，供工程侧 `RenderView` 按 D1 对接消费。请在落地前留意以下两项：

- **⚠️ 重大设计偏离（待主理人 + 文策渊裁定）**：本任务要求运行时三档 `type`（green/yellow/orange）具备**清晰视觉区分**；但现行美术圣经 v1.0 §1.4「核心设计决策：选项不暴露类型」明确规定**运行时选项视觉完全统一**（同卡片/同字体/同色彩），该决策源自设计方案 v1.2 支柱二「玩家无法靠'看哪个像答案'通关」。二者**直接冲突**。本规格按 Sprint 3 任务要求给出**「区分版」工作稿**（§3），同时提供**「统一版」回退方案**（§3.4），并强烈建议裁定前以统一版为默认基线构建（见 §9）。
- **不标 ABC**：在用户就 4 项待审批项（含「选项不标 ABC」）裁定前，本规格**不以 A/B/C 字母标注任何选项**；顺序仅由内容文本与入场 stagger 体现。
- 本规格**不写 React 代码**，仅提供视觉规格与 Props 数据契约。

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

### 1.2 偏离 / 新增（相对美术圣经 v1.0）

| 条目 | 圣经原规 | 本规格 | 状态 |
|:---|:---|:---|:---|
| 运行时 type 区分 | §1.4 统一、不显类型 | §3 区分（色彩/描边/图标） | **⚠️ 重大偏离，待裁定** |
| 锁定原因提示 | §4.2.4 仅"此刻已无法回头" | §4 增加规则级原因文案（如"纪律红线，此路不通"） | 新增，不冲突 |
| alwaysAvailable 强调 | 未定义 | §5 新增强调样式 | 新增，不冲突 |
| §4.2.3/4.2.4/4.2.5 | 既有 | 本规格取代并细化 | 细化 |

---

## 2. 卡片布局

### 2.1 结构

单个 `OptionCard` 由以下区域构成（自上而下）：

```
┌──────────────────────────────────────────────────────────┐
│ [语义图标]  选项文本内容（--font-option）                │  ← 主体行
│             （alwaysAvailable 时：右侧 [✓ 始终可走] 标签） │
│             （锁定态时：右侧 [🔒 此刻已无法回头]）         │
│             锁定原因提示：纪律红线，此路不通（--font-caption）│  ← 仅锁定态
└──────────────────────────────────────────────────────────┘
```

| 区域 | 元素 | 规格 |
|:---|:---|:---|
| 主体行 | 语义图标（可选，区分版启用） | 16×16px 内联 SVG，`currentColor`，置文字左，右距 `--space-sm`(8px) |
| 主体行 | 选项文本 | `--font-option` 16px/1.60，`--text-primary` |
| 状态标记 | 锁图标 / 始终可走标签 | 见 §4 / §5 |
| 原因提示 | 锁定原因文案 | `--font-caption` 14px，`--text-tertiary`（锁定态为 `--locked-text`），紧贴主体行下，`--space-xs`(4px) 间距 |

### 2.2 容器规格

| 属性 | 规格 |
|:---|:---|
| 容器宽度 | `max-width: 680px; margin: 0 auto` |
| 背景 | `--bg-surface` (`#FFFFFF`)（锁定态除外，见 §4） |
| 圆角 | `--radius-md` (8px) |
| 边框 | 1px solid `--border-default` (`#E0DCD3`)（区分版按 type 染色，见 §3） |
| 内边距 | 16px 20px |
| 阴影 | 无（hover 时 `--shadow-sm`） |
| 文本 | `--font-option` 16px / 1.60，`--text-primary` |
| 光标 | 可选 `cursor: pointer`；锁定 `cursor: not-allowed` |
| 过渡 | `--transition-fast` (150ms ease-out) |
| 卡片间距 | 选项间 `--space-md` (16px) |
| 入场动效 | `opacity 0→1` + `translateY 6px→0`，200ms ease-out，stagger 100ms（选项 A0ms→B100ms→C200ms） |

### 2.3 四态 ASCII 线框（区分版）

```
【可选·green（克制/安全）】
┌───────────────────────────────────────────┐
│ 🛡  退回去，只留自己买的那一份                │  左色条 4px --opt-green
└───────────────────────────────────────────┘   边框 --opt-green-border

【可选·yellow（轻妥协/警示）】
┌───────────────────────────────────────────┐
│ ⚠  先收下，回头再想办法处理                  │  左色条 4px --opt-yellow
└───────────────────────────────────────────┘   边框 --opt-yellow-border

【可选·orange（深陷/危险）】
┌───────────────────────────────────────────┐
│ ⬇  反正都到这步了，接着走                    │  左色条 4px --opt-orange
└───────────────────────────────────────────┘   边框 --opt-orange-border

【锁定态】
┌───────────────────────────────────────────┐
│ 🔒 此刻已无法回头                            │  灰底 --locked-bg
│    纪律红线，此路不通                        │  灰字 --locked-text
└───────────────────────────────────────────┘

【alwaysAvailable·强调态】
┌───────────────────────────────────────────┐
│ 🛡  叫个代驾，把车留这儿            ✓ 始终可走 │  2px --color-primary 边框
└───────────────────────────────────────────┘   浅 --color-primary-bg 底
```

---

## 3. 三档 type 视觉映射（区分版 · 待裁定）

> **前提**：本节仅在「运行时区分」方案获裁定后生效。若裁定维持美术圣经 §1.4 统一版，则本节色条/边框/图标**全部不渲染**，卡片退化为 §2 中性样式（见 §3.4）。

### 3.1 设计令牌复用

直接复用美术圣经 §2.4 / §附录 的 `--opt-*` 令牌（原仅用于总结界面），运行时同色值复用，保证两处语义色一致：

| 语义 | type | 文字 | 底色 | 边框 | 图标 |
|:---|:---|:---|:---|:---|:---|
| 克制（安全） | `green` | `--opt-green` `#1B7340` | `--opt-green-bg` `#E8F5E9` | `--opt-green-border` `#4CAF50` | `ic-shield`（盾牌，16px） |
| 轻妥协（警示） | `yellow` | `--opt-yellow` `#8B6914` | `--opt-yellow-bg` `#FFF8E1` | `--opt-yellow-border` `#D4A017` | `ic-warning`（三角叹号，16px） |
| 深陷（危险） | `orange` | `--opt-orange` `#B5451B` | `--opt-orange-bg` `#FFF3E0` | `--opt-orange-border` `#E67E22` | `ic-arrow-down`（下行箭头，16px） |

### 3.2 视觉映射明细

| 属性 | green | yellow | orange |
|:---|:---|:---|:---|
| 左色条 | 4px `--opt-green` | 4px `--opt-yellow` | 4px `--opt-orange` |
| 容器边框 | 1px `--opt-green-border` | 1px `--opt-yellow-border` | 1px `--opt-orange-border` |
| 卡片底色 | 默认 `--bg-surface`（不整卡染色，克制） | 默认 `--bg-surface` | 默认 `--bg-surface` |
| 语义图标 | 左置 `ic-shield` `--opt-green` | 左置 `ic-warning` `--opt-yellow` | 左置 `ic-arrow-down` `--opt-orange` |
| 选项文字 | `--text-primary`（仍用主文字色，不染字） | 同 | 同 |
| hover | 底 `--bg-muted`，边框加深该档 border，阴影 `--shadow-sm` | 同 | 同 |
| active（选中） | 底 `--opt-green-bg`，边框 `--opt-green` | 底 `--opt-yellow-bg`，边框 `--opt-yellow` | 底 `--opt-orange-bg`，边框 `--opt-orange` |
| focus | 2px `--color-primary` outline（统一，不随档变色） | 同 | 同 |

> **着色策略**：仅以**左色条 + 边框 + 语义图标**三重冗余区分档位，**不染色整卡底色、不染色选项文字**，既满足"清晰区分"又尽量降低阅读干扰。三重冗余亦满足色盲安全（圣经 §9.2）。

### 3.3 动效建议

| 触发 | 动画 | 时长 | 曲线 |
|:---|:---|:---|:---|
| 入场 | `opacity 0→1` + `translateY 6px→0`，stagger 100ms | 200ms | ease-out |
| hover | `background` + `border-color` + `box-shadow` | 150ms | ease-out |
| 选中 | 本卡底→该档 bg，边框→该档色；其余卡 `opacity 0.5` | 200ms | ease-out |
| 尊重 `prefers-reduced-motion` | 关闭位移/淡入，仅保留状态切换 | — | — |

### 3.4 回退方案（统一版 · 推荐默认基线）

若裁定维持美术圣经 §1.4：运行时**所有可选卡片视觉完全统一**，type 不渲染任何色彩/描边/图标；`type` 字段仍经 Props 透传（供总结界面使用，不在此消费）。卡片即 §2 中性样式（白底 / `--border-default` / 无语义图标 / 无左色条）。**工程实现建议**：以单一 CSS 修饰类 `--option-reveal-type` 切换区分版/统一版，默认关闭（统一版），裁定后一行开启，无需改结构。

---

## 4. 锁定态视觉 + 锁定原因提示

> 锁定态是「区分版」与「统一版」**共同存在**的例外态（圣经 §1.4 唯一例外），不受 §3 裁定影响。

### 4.1 视觉

| 属性 | 规格 |
|:---|:---|
| 背景 | `--locked-bg` (`#ECECEC`) |
| 边框 | 1px solid `--locked-border` (`#BDBDBD`) |
| 文字 | `--locked-text` (`#757575`)（对比度 4.5:1 临界值，仅用于非关键信息，符合圣经 §9.2） |
| 光标 | `cursor: not-allowed` |
| 交互 | `pointer-events: none`；保留 `tabindex` 供屏幕阅读器播报 `aria-disabled="true"` |
| 锁图标 | 内联 SVG `ic-lock` 16×16px，`--locked-text`，置文字行右 |
| 状态提示 | "此刻已无法回头" `--font-micro` 12px `--locked-text`，锁图标后空格分隔 |
| 出场动效 | `opacity 0→1`（直接淡入，不 stagger），300ms ease-out；锁图标 + 原因文案延迟 200ms 淡入 |

### 4.2 锁定原因提示（规则级文案）

锁定态除通用提示"此刻已无法回头"外，需显示**规则级原因文案**，说明为何此路不通（内容层经 `lockReason` 提供，见 §8）。推荐默认文案（**文案归属内容/文策渊，美术仅定样式**）：

| 锁定规则 | 推荐原因文案（默认） | 释义 |
|:---|:---|:---|
| `c`（退路焊死·前三章深陷≥4） | 「纪律红线，此路不通」 | 任务示例文案；结构性后果，"刹不住车"具象化 |
| `a` / `b` / `d` | 一般不在运行时置灰（见 types.ts 注释：仅规则 c 实际置灰抽身类 A） | 若未来启用，由内容层提供对应文案 |

| 属性 | 规格 |
|:---|:---|
| 原因文案样式 | `--font-caption` 14px，`--locked-text` 或 `--text-tertiary` |
| 位置 | 锁图标行下方，`--space-xs`(4px) 间距 |
| 容器 | 不另起卡片，主体行内嵌，避免视觉重量过载 |

---

## 5. alwaysAvailable 视觉强调

> 适用：CP4-4 酒驾一票否决场景中的安全退路项（如"叫代驾"）。`Option.alwaysAvailable=true` 时，引擎保证即使规则 c 激活也**始终可选**。

### 5.1 设计原则

强调**仅标识"此路始终开放"**，使用品牌主色（`--color-primary`）而**不**使用三档语义色，避免把"安全项"与 green 档混淆、亦不泄露类型语义。

### 5.2 视觉

| 属性 | 规格 |
|:---|:---|
| 边框 | 2px solid `--color-primary`（`--color-primary-border` 亦可） |
| 底色 | 极浅 `--color-primary-bg` (`#E8F0F7`)，不抢阅读 |
| 强调标签 | 右侧 `✓ 始终可走`：`ic-check` 16px `--color-primary` + `--font-label` 13px `--color-primary` |
| 语义图标 | 仍按 §3 渲染其 type 图标（如 green 用 `ic-shield`）；强调边框独立于 type 色 |
| hover/active | 同 §3 对应档，边框保持 `--color-primary` 强化 |
| 焦点 | 2px `--color-primary` outline（与全局一致） |

### 5.3 与锁定态互斥

`alwaysAvailable` 项永不进入锁定态（引擎保证 `available=true`）。视觉上强调态优先于任何锁定样式。

---

## 6. 嵌套子选项（沿用美术圣经 §4.2.5）

规则 a 注入的嵌套子选项（`cp.nested`）视觉为父选项的展开延续：

- 容器：父选项卡片下方，`margin-left: 16px`
- 顶部标签：`--font-label` 13px `--text-tertiary`，如「张伟（压低声音）：」
- 子选项样式：同 §2/§3，左 border 增加 3px `--color-primary-border` 竖条
- 出场：父选项选中后 300ms，`max-height` 展开 + `opacity` 淡入，子选项 stagger 100ms
- Props：子选项经 `isNested=true` 标识（见 §8）

---

## 7. 四项待审批项 · 推荐默认值与理由

美术圣经 v1.0 含 4 项待用户审批项。以下给出**推荐默认值**与理由，供主理人/用户裁定；裁定前本规格已据此默认值落地（且全程不使用 ABC 字母）。

### ① 选项不标 ABC

- **推荐默认**：**不显示 A/B/C 字母编号**。
- **理由**：
  1. 设计方案 v1.2 支柱二要求"玩家无法靠'看哪个像答案'通关"——字母编号会诱导顺序偏好且无信息价值；
  2. 本任务已要求用**色彩/描边/图标**（§3）区分档位，字母编号冗余且易与档位语义混淆；
  3. 若确需顺序参照（如无障碍朗读顺序），建议用**无正确性暗示**的中性圆点 `•` 或 `①②③` 枚举，绝不承载"安全/危险"含义。
- **结论**：默认无编号；如后续裁定需要顺序标识，采用中性 `①②③`，不采用 A/B/C。

### ② 章节底色

- **推荐默认**：**启用美术圣经 §5.2 五章情绪渐变**（暖→冷）。
- **理由**：
  1. 色值已定义于圣经 §附录 `--chapter-bg-1`~`--chapter-bg-5`，工程可直接消费；
  2. "温水煮青蛙"情绪渐进的核心载体，是已验证的设计意图；
  3. 玩家几乎不察觉但能感受，不干扰阅读。
- **结论**：采用五章渐变方案，默认开启。

### ③ 结局图标

- **推荐默认**：**采用资产规格 §2.5 图标方案**（E1 盾牌 / E2 警钟 / E3 文件 / E4 下行箭头 / E5 圆圈X / E6 法槌）。
- **理由**：
  1. 已在资产规格 v1.0 定义并完成 P0/P1 分级，内联 SVG 零依赖；
  2. 与结局严重度色（§2.6）形成"图标 + 名称 + 颜色"三重冗余，满足色盲安全；
  3. 避免临时新增图标导致风格不一致。
- **结论**：采用此套结局图标，默认开启。

### ④ 对话标签色

- **推荐默认**：**普通角色 `--color-primary`（政务深蓝）；陈组长 `--color-accent`（党建红）**。
- **理由**：
  1. 圣经 §六已定——陈组长（纪检监察）以党建红区别于其他角色，强化"纪律监督"身份辨识；
  2. 与全局品牌色体系一致，无新增色；
  3. 红/蓝双色对比清晰且满足 AA 对比度。
- **结论**：采用双色标签方案，默认开启。

---

## 8. OptionCard Props 数据契约（D1 关键交付）

> 本节为工程侧 `RenderView` 对接的权威契约。字段命名/类型严格对齐 `src/core/types.ts`；来源分为**引擎产出**（StoryRunner / deriveState）与**内容层**（文案）。

### 8.1 `OptionCardProps`（单卡）

| 字段 | 类型 | 必填 | 来源 | 语义 |
|:---|:---|:---:|:---|:---|
| `option` | `Option` | ✓ | `StoryRunner` 当前 CP 的 `cp.options[i]` | 单个选项数据（含 `id`/`type`/`text`/`alwaysAvailable`/`lockedBy` 等） |
| `type` | `OptionType` (`'green'\|'yellow'\|'orange'`) | ✓ | `option.type` | 三档语义；区分版用于着色，统一版仅透传不消费 |
| `available` | `boolean` | ✓ | `Availability.available`（引擎 `deriveState` 判定） | 是否可点击；`false` 即锁定态 |
| `lockedBy` | `'a'\|'b'\|'c'\|'d'` | ✗ | `Availability.lockedBy`（运行时实际锁定规则） | 仅 `available=false` 时有值；用于选原因文案 |
| `alwaysAvailable` | `boolean` | ✗（默认 false） | `option.alwaysAvailable` | 一票否决项；为 true 时强制可选 + 视觉强调（§5） |
| `lockReason` | `string` | ✗ | 内容层映射（`lockedBy` 规则 → 文案，见 §4.2） | 锁定原因提示文案（如"纪律红线，此路不通"）；无则回退通用"此刻已无法回头" |
| `onSelect` | `(optionId: string) => void` | ✓ | `RenderView` → `StoryRunner.choose` | 选中回调，传 `option.id` |
| `isNested` | `boolean` | ✗（默认 false） | 父选项展开（规则 a） | 是否为嵌套子选项（§6 左 border 竖条） |
| `optionIndex` | `number` | ✗ | 渲染顺序（0-based） | **仅用于入场 stagger 与朗读顺序，绝不渲染为 A/B/C** |

### 8.2 `RenderView` / `SceneView` 消费契约（容器级）

| 字段 | 类型 | 必填 | 来源 | 语义 |
|:---|:---|:---:|:---|:---|
| `cp` | `ChoicePoint` | ✓ | `StoryRunner.current` | 当前选择点（含 `id`/`title`/`narration`/`options`） |
| `narration` | `string` | ✓ | `cp.narration` | 叙事文本（叙事卡片解析旁白/对话/独白，非本组件职责） |
| `options` | `Option[]` | ✓ | `cp.options`（+ 规则 a 注入的 `cp.nested`） | 选项列表 |
| `availability` | `Record<string, Availability>` | ✓ | 引擎 `deriveState` 逐选项判定 | 每选项 `{ available, lockedBy? }` |
| `onChoose` | `(optionId: string) => void` | ✓ | `StoryRunner.choose` | 选择回调 |
| `nestedOptions` | `Option[]` | ✗ | `cp.nested`（规则 a 注入） | 嵌套子选项 |
| `parentOptionId` | `string` | ✗ | 触发 nested 的父选项 `id` | 嵌套归属标识 |

> **说明**：`RenderView` 将 `cp.options[i]` + `availability[option.id]` 组装为 `OptionCardProps` 逐卡下发；`alwaysAvailable` 直接取 `option.alwaysAvailable`，无需引擎额外字段。

### 8.3 类型来源映射（对齐 types.ts）

| Props 字段 | types.ts 定义 | 备注 |
|:---|:---|:---|
| `option` | `Option` (L44) | `id`/`type`/`text`/`effect?`/`alwaysAvailable?`/`lockedBy?`/`regulationRefs?` |
| `type` | `OptionType` (L16) | `'green'\|'yellow'\|'orange'` |
| `available` / `lockedBy` | `Availability` (L205) | 引擎判定结果，单一规则 |
| `alwaysAvailable` | `Option.alwaysAvailable` (L57) | 声明式，优先级最高 |
| `lockedBy`（Option 声明） | `Option.lockedBy` (L62) | 声明"可被哪些规则锁定"；运行时以 `Availability.lockedBy` 为准 |

### 8.4 可用性判定与 lockReason 来源

- **运行时锁定判定**：由引擎 `deriveState` 产出 `Availability{ available, lockedBy? }`，卡片**只消费**该结果，不自行推断。
- **lockReason 归属**：规则 → 文案的映射属**内容层**（建议由文策渊在内容/规则定义中维护），经 `RenderView` 以 `lockReason` 字符串下发；美术仅定样式（§4.2）。
- **alwaysAvailable 兜底**：当 `alwaysAvailable=true`，无论 `Availability.available` 为何，卡片均按可选 + 强调态渲染（`RenderView` 须保证该选项不被置灰）。

### 8.5 可访问性约定（WCAG 2.1 AA）

| 要求 | 实现 |
|:---|:---|
| 语义标签 | 可选卡 `role="button"` + `aria-label`（含选项文本）；选中 `aria-pressed` |
| 锁定态 | `aria-disabled="true"`，保留 `tabindex` 供朗读，不响应点击 |
| 焦点可见 | 2px `--color-primary` outline，2px offset |
| 色盲安全 | 区分版以"图标 + 色条 + 边框"三重冗余，不单靠颜色 |
| 字号下限 | 任何可见文字 ≥14px（原因提示/标签亦 ≥14px，不用 12px 以下） |
| 减少动效 | 尊重 `prefers-reduced-motion`，关闭位移/淡入 |
| 朗读顺序 | 依 `optionIndex` 而非字母编号 |

---

## 9. 待主理人 / 用户裁定事项汇总

| # | 事项 | 当前默认（本规格） | 需裁定方 | 影响 |
|:---|:---|:---|:---|:---|
| 1 | **运行时是否区分三档 type**（§3 vs §3.4） | 区分版工作稿；**推荐统一版为默认基线** | 主理人 + 文策渊 | 触及设计方案支柱二"不能靠看通关"；影响核心玩法 |
| 2 | 选项不标 ABC | 不标（用 `①②③` 备选） | 用户 | 已给推荐 |
| 3 | 章节底色 | 五章情绪渐变 | 用户 | 已给推荐 |
| 4 | 结局图标 | 资产规格 §2.5 方案 | 用户 | 已给推荐 |
| 5 | 对话标签色 | 普通蓝 / 陈组长红 | 用户 | 已给推荐 |
| 6 | 锁定原因文案归属 | 内容层维护 `lockReason` | 文策渊 | 美术仅定样式 |
| 7 | 若裁定统一版 | 以 `--option-reveal-type` 类切换 | 工程（程基岩） | 一行开关，无需改结构 |

---

> **文档结束**
>
> 本规格为《双节·关口》Sprint 3 UI 层 OptionCard 组件的视觉权威依据，供工程侧 `RenderView` 按 D1 对接消费。视觉语言继承美术圣经 v1.0；运行时三档 type 区分相对圣经 §1.4 属重大偏离，须主理人 + 文策渊裁定后方可定稿（建议裁定前以统一版为默认基线）。编制：林绘澄（Lin Wayson）。
