# 《双节·关口》警示互动游戏 · UI 渲染层接口规格（v1.0）

> **文档版本**：v1.0（Sprint 3 · D1 对接技术侧输入）
> **编制**：程基岩（Cheng Jiyan）· 游戏技术与引擎工程师
> **日期**：2026 年
> **状态**：Draft（待 team-lead 汇总 S3.1 美术规格后定稿）
> **关联**：`MVP技术方案-v1.2.md` §3/§4；`ADR-锁定状态机.md`；`src/spike/storyRunner.ts`；`src/spike/types.ts`；`src/spike/ruleEngine.ts`
> **对应任务**：S3.2 RenderView 接口 + 组件树 + Props 消费契约

---

## 0. 文档目的与范围

本文定义**渲染层（RenderView）接口**：从 `StoryRunner` 引擎输出到 React 组件树的**数据视图（View Model）**、**组件树结构**、**各组件 Props**，以及 **OptionCard 与美术侧（S3.1）对齐消费的 Props 契约**。

- 本文是 **D1（引擎 ↔ 美术）对接的技术侧输入**：工程侧定义 OptionCard 将被喂入的字段（名称/类型/必填/来源），美术侧（S3.1）据此产出视觉规格。
- 范围：仅渲染层接口与组件骨架（**无样式**）。状态机 / 规则引擎 / 结局判定由引擎核心负责（`src/spike`），本文不重写任何游戏逻辑。
- 本文所有字段均以引擎**真实接口**为锚（见 §1），并显式标注与任务书路径的偏差（见 §7 K1）。

---

## 1. 数据源现状（Grounding）

引擎核心（spike）当前真实结构：`src/spike/storyRunner.ts`、`src/spike/types.ts`、`src/spike/ruleEngine.ts`、`src/spike/state.ts`。

`StoryRunner.render()` 产出：

```ts
// src/spike/storyRunner.ts
export interface RenderView {
  cp: ChoicePoint;                                   // 完整选择点
  narration: string;                                 // 当前旁白
  options: Array<{
    option: Option;                                  // 完整 Option
    available: boolean;                              // 是否可选（RuleEngine 判定）
    lockedBy?: 'a' | 'b' | 'c' | 'd';                // 命中锁定时给出规则字母
  }>;
}

export class StoryRunner {
  render(): RenderView | null;          // null = 剧情走完
  choose(optId: string): ChooseResult;  // 推进
  isNestedStep(): boolean;              // 是否处于规则 a 嵌套子步
  current(): ChoicePoint | null;
  state: GameState;                     // 廉洁值/标志位/派生变量（玩家不可见）
}
```

`Option`（节选自 `src/spike/types.ts`）：

```ts
export type OptionType = 'green' | 'yellow' | 'orange';   // 🟢克制 / 🟡暧昧 / 🟠深陷

export interface Option {
  id: string;
  type: OptionType;
  text: string;
  effect?: OptionEffect;          // 廉洁值Δ/标志位/收受计数（UI 不需要）
  alwaysAvailable?: boolean;      // 恒可点（如 CP4-4.A 叫代驾）
  lockedBy?: Array<'a'|'b'|'c'|'d'>;  // 声明式锁定元信息
  regulationRefs?: string[];      // 关联法规 id（审计留痕）
}
```

**关键事实（来自 ADR-锁定状态机.md §4 与 ruleEngine.ts）**：

1. **锁定的唯一来源是规则 `c`（退路焊死）**。`a`=解锁嵌套、`b`/`d`=变体切换，三者均**不置灰**。
2. `alwaysAvailable` 选项恒 `available`（优先级最高），如 CP4-4.A 叫代驾。
3. 引擎**不产出** ending：`EndingJudge` / `SummaryBuilder` 属 S4 全量 build 范围，spike 未实现（见 §6）。
4. 嵌套子步 `narration` 在 `storyRunner.choose()` 中**硬编码**为一串对话提示（⚠️ 待内容层外提，见 §7 K3）。

> ⚠️ **路径偏差**：任务书引用 `src/core/storyRunner.ts`，但当前引擎实在于 `src/spike/storyRunner.ts`（spike 验证期）。本文按其真实接口定义；当 spike 晋升为 `src/core/` 时仅改 import 路径（见 §7 K1）。

---

## 2. View Model 定义

**设计原则**：UI 只消费「扁平、已判定、无引擎细节」的投影；引擎内部类型（`OptionEffect` / `FlagKey` / 派生变量 / `GameState`）**不进入** View Model。`lockedBy` 在 adapter 内被消费为 `locked` + `lockedReason`，不再外泄给组件。

### 2.1 FrameViewModel（每帧顶层数据视图）

```ts
interface FrameViewModel {
  currentCP: CurrentCP;             // 进行中：当前选择点视图
  endingSummary?: EndingSummary;    // 终局视图（spike 暂不产出，预留契约，见 §6）
}
```

### 2.2 CurrentCP（`currentCP` 投影）

| 字段 | 类型 | 必填 | 来源 | 说明 |
|:---|:---|:---:|:---|:---|
| `id` | `string` | ✅ | `RenderView.cp.id` | 选择点 id（如 `CP4-1`），作 React key / 遥测锚点 |
| `chapter` | `number` | ✅ | `RenderView.cp.chapter` | 章节号，章节头 / 进度用 |
| `title` | `string` | ✅ | `RenderView.cp.title` | 场景标题 |
| `narration` | `string` | ✅ | `RenderView.narration` | 旁白 / 对话文本（嵌套子步为专属提示） |
| `isNestedStep` | `boolean` | ✅ | `StoryRunner.isNestedStep()` | 规则 a 嵌套子步中（影响提示文案） |
| `options` | `OptionCardData[]` | ✅ | `RenderView.options` 投影 | 选项卡片数据（见 §2.3） |

### 2.3 OptionCardData（OptionCard 静态数据，来自引擎投影）

| 字段 | 类型 | 必填 | 来源 | 说明 |
|:---|:---|:---:|:---|:---|
| `id` | `string` | ✅ | `Option.id` | 选项 id（A/B/C/子X），`choose` 入参 & key |
| `type` | `'green'\|'yellow'\|'orange'` | ✅ | `Option.type` | 三档视觉基调（🟢克制 / 🟡暧昧 / 🟠深陷） |
| `text` | `string` | ✅ | `Option.text` | 选项文案 |
| `locked` | `boolean` | ✅ | `!available` | 是否置灰（规则 c 命中时 `true`） |
| `lockedReason` | `string?` | ⚪（locked 时建议给） | adapter 由 `lockedBy` 映射（§5.3） | 锁定时小字原因 |
| `alwaysAvailable` | `boolean` | ✅ | `Option.alwaysAvailable ?? false` | 恒可点标识（如 CP4-4.A） |

> 引擎原样携带 `effect` / `lockedBy` / `regulationRefs` 等，但 View Model **只暴露 UI 需要的字段**；`lockedBy` 在 adapter 内被消费为 `locked` + `lockedReason`，不进入组件层。

### 2.4 EndingSummary（终局视图，🚧 预留契约）

```ts
interface EndingSummary {
  id: string;                 // E1..E6 结局 id
  title: string;              // 结局标题
  body: string;               // 结局正文 / 警示语
  branchReview?: BranchReview; // 关键选择回顾 / 支线状态（SummaryBuilder 产出）
}

interface BranchReview {
  keyChoices: Array<{ cpId: string; optionId: string; label: string }>;
  sideLines: Array<{ name: string; status: '未触发' | '苗头' | '深陷' }>;
  regulationRefs: string[];
}
```

🚧 spike 未实现 `EndingJudge` / `SummaryBuilder`；`endingSummary` 将在 MVP 文本版完结时由引擎产出。此处仅定契约，供 D1 对齐与 `EndingView` 预留（数据待 S4 接入）。

---

## 3. React 组件树草案

```
App (组合根：持有 StoryRunner + FrameViewModel 快照，无游戏逻辑)
 ├─ endingSummary 存在 → EndingView
 └─ 否则            → ChapterView
                        ├─ 章节头 / 进度（可选 ProgressView）
                        ├─ narration 区
                        └─ OptionCard × N   (每个 currentCP.options[i])
```

数据流（单向）：`StoryRunner` → adapter → `FrameViewModel` → 组件；组件只回发 `onSelect(id)`，不直接动状态。

### 3.1 App（组合根）

> 落位：`src/App.tsx`（沿用 `main.tsx` 现有 `import App from './App'`），避免改动启动入口。

```ts
interface AppProps {
  runner: StoryRunner;   // 由内容 loader / 启动入口注入；App 只持有引用，不计算状态
}
```

职责：
- `useState` 持有 `frame: FrameViewModel`（初始 = `toFrameViewModel(runner)`）。
- `handleChoose(optId)`：调用 `runner.choose(optId)` → 重新 `toFrameViewModel(runner)` → `setFrame`。**不**直接改 `GameState`。
- 按 `frame.endingSummary` 是否存在切换 `ChapterView` / `EndingView`。
- **不持有任何游戏状态推导逻辑**（满足「ui 不持有游戏状态」：App 仅持渲染快照，所有推进走 `StoryRunner.choose`）。

### 3.2 ChapterView

> 落位：`src/presentation/ChapterView.tsx`

```ts
interface ChapterViewProps {
  cp: CurrentCP;                      // 来自 frame.currentCP
  onChoose: (optId: string) => void;  // 注入自 App.handleChoose
}
```

职责：渲染章节头（`chapter` / `title`）、`narration`（`isNestedStep` 时追加嵌套提示）；`cp.options.map(o => <OptionCard {...o} onSelect={() => onChoose(o.id)} />)`。

### 3.3 OptionCard（消费契约见 §4）

> 落位：`src/presentation/OptionCard.tsx`

```ts
interface OptionCardProps {
  id: string;
  type: 'green' | 'yellow' | 'orange';
  text: string;
  locked: boolean;
  lockedReason?: string;
  alwaysAvailable: boolean;
  onSelect: (id: string) => void;   // 由 ChapterView 注入
  regulationRefs?: string[];        // 可选增强（tooltip / 审计）
}
```

### 3.4 EndingView

> 落位：`src/presentation/EndingView.tsx`

```ts
interface EndingViewProps {
  summary: EndingSummary;
  onRestart: () => void;   // 重新开始（清空 / 重载 runner）
}
```

---

## 4. OptionCard Props 契约（D1 对齐 · 美术侧消费字段）

下表为 `OptionCard` 组件**期望被喂入**的字段；美术侧（S3.1）据此定义视觉规格（颜色 / 锁图标 / 排版 / 微文案）。**字段名即组件 Props 名**，建议与美术规格逐一对应，避免重映射。

| 字段 | 类型 | 必填 | 默认值 | 来源（引擎 / 父组件） | 美术侧语义提示 |
|:---|:---|:---:|:---:|:---|:---|
| `id` | `string` | ✅ | — | `ViewModel.options[].id`（= `Option.id`） | React key；不参与视觉，仅标识 |
| `type` | `'green'\|'yellow'\|'orange'` | ✅ | — | `Option.type` | 三档基调：🟢克制(绿) / 🟡暧昧(黄) / 🟠深陷(橙)；默认不靠颜色区分（运行时统一），保留用于 aria-label / 结局回顾 / 调试 |
| `text` | `string` | ✅ | — | `Option.text` | 选项正文（中文，含标点） |
| `locked` | `boolean` | ✅ | — | `!available`（RuleEngine） | 置灰态：降透明度 + 锁图标；不可点 |
| `lockedReason` | `string` | ⚪（locked 时建议给） | — | adapter 由 `lockedBy` 映射（§5.3） | 锁定时小字原因（如「退路已焊死」）；与微文案「此刻已无法回头」由美术定 |
| `alwaysAvailable` | `boolean` | ✅ | `false` | `Option.alwaysAvailable ?? false` | 恒可点标识（如 CP4-4.A 叫代驾）；视觉上可加「保底」标记 |
| `onSelect` | `(id: string) => void` | ✅ | — | ChapterView 注入（绑定 `App.handleChoose`） | 点击 / 键盘回车触发；`locked` 时调用应被组件拦截 |
| `regulationRefs` | `string[]` | ⚪ | `[]` | `Option.regulationRefs` | 关联法规 id；tooltip / 角标，v1 可选 |

**交互约定**：
- `locked === true` 时组件**不**触发 `onSelect`（交互拦截在 OptionCard 内）。
- `alwaysAvailable === true` 与 `locked === true` **互斥**（引擎保证 `alwaysAvailable` 恒 `available`）；若异常同时到达，以 `locked = false` 为准。
- `type` 枚举语义固定：🟢=克制 / 抽身正向，🟡=暧昧 / 风险，🟠=深陷 / 高危；工程侧照传 `type` 枚举（保留用于 aria-label / 结局回顾 / 调试）。**默认不在运行时靠颜色区分三档**。

> **澄清（文策渊裁定，2026-07-20）**：默认不靠颜色区分三档（运行时统一），区分色仅 EndingView / 调试 / 可访问性，依据文策渊裁定（2026-07-20）。OptionCard 契约不变（仍传 `type`）；未来写 §9 stub 时 OptionCard 默认中性样式、不按 `type` 染色。

---

## 5. 适配点（Adapter）

目标：单一纯函数把 `StoryRunner` 输出投影为 `FrameViewModel`，便于单测（无需完整 runner 实例）。

### 5.1 低层映射（可单测，不依赖 runner）

```ts
/** RenderView + 嵌套标志 → CurrentCP 投影 */
export function mapRenderView(
  rv: RenderView,
  ctx: { isNestedStep: boolean }
): CurrentCP;

/** 单选项投影：Option + 可用性 → OptionCardData */
function mapOption(
  o: { option: Option; available: boolean; lockedBy?: 'a' | 'b' | 'c' | 'd' }
): OptionCardData;
```

### 5.2 顶层适配（App 调用）

```ts
/**
 * 适配点：StoryRunner → 每帧数据视图（纯函数，无副作用）。
 * 数据方向：StoryRunner.render() → FrameViewModel → React 组件树渲染。
 */
export function toFrameViewModel(runner: StoryRunner): FrameViewModel {
  const rv = runner.render();
  if (!rv) {
    // 🚧 剧情走完：MVP 文本版应切换为 EndingView。
    // spike 当前无 ending 数据，null 分支待 S4 结局判定接入后补全
    // （届时由 EndingJudge 产出 endingSummary，此处组装并返回）。
    return { /* currentCP: 占位 / 或 endingSummary */ };
  }
  const currentCP = mapRenderView(rv, { isNestedStep: runner.isNestedStep() });
  // endingSummary：spike 未实现；待 EndingJudge 接入后在此组装
  return { currentCP };
}
```

### 5.3 lockedReason 映射（集中管理，便于文案调整）

```ts
/** 锁定原因文案表：仅规则 c 实际置灰；a/b/d 不置灰（ADR §4）。 */
export const LOCK_REASONS: Record<'a' | 'b' | 'c' | 'd', string> = {
  a: '',                                     // 解锁嵌套，不置灰
  b: '',                                     // 变体，不置灰
  c: '退路已焊死，抽身之路关闭',  // 唯一实际置灰规则（文案与美术 S3.1 §4.3 对齐；tone 待党建部审批）
  d: '',                                     // 变体，不置灰
};

// adapter 内：lockedReason = locked ? LOCK_REASONS[lockedBy ?? 'c'] : undefined
```

UI 微文案「此刻已无法回头」由美术在 S3.1 以常量化呈现，**不进入** View Model（View Model 只给「原因」，不给「台词」）。锁定原因 `LOCK_REASONS` 的精确文案属内容层维护、待党建工作部 tone 审批（见美术 S3.1 §9 #3），此处为当前约定文本。

---

## 6. 关键决策与约束

- **D1 数据单向**：引擎 → adapter → ViewModel → 组件；组件只回发 `onSelect(id)`，不直接动状态。
- **UI 不持有游戏状态**：App 仅持 `FrameViewModel` 渲染快照；所有推进走 `StoryRunner.choose`。
- **引擎位置**：spike 在 `src/spike/`，适配函数 `import` 自 `../spike/storyRunner`；晋升 `src/core/` 后改一行 import（§7 K1）。
- **文件落位**：`src/App.tsx`（组合根，沿用 `main.tsx`）+ `src/presentation/{ChapterView,OptionCard,EndingView}.tsx` + `src/presentation/renderAdapter.ts`（适配函数 + `LOCK_REASONS`）+ `src/presentation/types.ts`（View Model 类型）。
- **ending 预留**：`EndingSummary` / `EndingView` 接口先定，数据待 S4 接入。

---

## 7. 知识缺口 / 风险

| # | 缺口 / 风险 | 影响 | 状态 / 缓解 |
|:---|:---|:---|:---|
| K1 | 引擎在 `src/spike/`，任务书指 `src/core/` | 路径偏差 | 已对齐真实接口；import 路径待晋升时改一行 |
| K2 | `EndingJudge` / `SummaryBuilder` 未实现 | `endingSummary` 暂不可产出 | 🚧 预留契约（§2.4）；S4 接入 |
| K3 | 嵌套子步 `narration` 硬编码于 `storyRunner` | 文本不可内容化 | 标注为待内容层外提（S4 前） |
| K4 | 变体（b/d）切换对 UI 仅表现为 options 变化 | UI 无需特判 | 章节头可加「支线」标记，预留 `chapter` |
| K5 | 遥测 / 进度未定义 | 暂不影响渲染 | 后续 analytics 模块；`id` 字段已为 key 预留 |

---

## 8. D1 对接待确认项（交 team-lead 转美术 S3.1）

1. `OptionCard` Props 字段名 / 类型（§4）是否即为美术侧规格输入？（建议完全一致，避免重映射）
2. 三档色值（🟢🟡🟠）与「锁卡」微文案（「此刻已无法回头」）由 S3.1 落定。
3. `lockedReason` 文案（「退路已焊死…」）是否采用；或仅用统一微文案。
4. `alwaysAvailable` 是否需专属视觉标记（如「保底」角标）。
5. 是否需要 `regulationRefs` tooltip（v1 可选）。

---

## 9. 附录：最小 stub 骨架（参考，未写入文件）

> 以下为类型与结构骨架（仅类型、无样式）。**已按 core 路径落地为实际文件**（S3.4）：`src/presentation/{types,renderAdapter,OptionCard,ChapterView,EndingView}.tsx` 与 `src/App.tsx`。import 路径为 `../core/storyRunner`（非 spike），与 `src/core` 生产引擎对齐。

```tsx
// src/presentation/types.ts
export interface FrameViewModel { currentCP: CurrentCP; endingSummary?: EndingSummary; }
export interface CurrentCP {
  id: string; chapter: number; title: string; narration: string;
  isNestedStep: boolean; options: OptionCardData[];
}
export interface OptionCardData {
  id: string; type: 'green'|'yellow'|'orange'; text: string;
  locked: boolean; lockedReason?: string; alwaysAvailable: boolean;
}
export interface EndingSummary {
  id: string; title: string; body: string; branchReview?: BranchReview;
}
export interface BranchReview {
  keyChoices: Array<{ cpId: string; optionId: string; label: string }>;
  sideLines: Array<{ name: string; status: '未触发'|'苗头'|'深陷' }>;
  regulationRefs: string[];
}

// src/presentation/renderAdapter.ts
import type { StoryRunner, RenderView, RenderOption } from '../core/storyRunner';
import type { CurrentCP, FrameViewModel, OptionCardData } from './types';
export const LOCK_REASONS: Record<'a'|'b'|'c'|'d', string> = {
  a: '', b: '', c: '退路已焊死，抽身之路关闭', d: '',
};
export function mapOption(o: RenderOption): OptionCardData {
  const locked = !o.available;
  return {
    id: o.option.id, type: o.option.type, text: o.option.text,
    locked, lockedReason: locked ? LOCK_REASONS[o.lockedBy ?? 'c'] : undefined,
    alwaysAvailable: o.option.alwaysAvailable ?? false,
  };
}
export function mapRenderView(rv: RenderView, ctx: { isNestedStep: boolean }): CurrentCP {
  return {
    id: rv.cp.id, chapter: rv.cp.chapter ?? 0, title: rv.cp.title,
    narration: rv.narration, isNestedStep: ctx.isNestedStep,
    options: rv.options.map(mapOption),
  };
}
export function toFrameViewModel(runner: StoryRunner): FrameViewModel {
  const rv = runner.render();
  if (!rv) return { currentCP: { id: '', chapter: 0, title: '', narration: '', isNestedStep: false, options: [] } };
  return { currentCP: mapRenderView(rv, { isNestedStep: runner.isNestedStep() }) };
}

// src/presentation/OptionCard.tsx
import type { OptionCardData } from './types';
export interface OptionCardProps extends OptionCardData {
  onSelect: (id: string) => void;
  regulationRefs?: string[];
}
export function OptionCard(props: OptionCardProps) {
  const { id, type, text, locked, lockedReason, alwaysAvailable, onSelect } = props;
  return (
    <button
      type="button"
      data-type={type}
      data-locked={locked}
      data-always-available={alwaysAvailable}
      aria-disabled={locked}
      onClick={() => !locked && onSelect(id)}
    >
      <span>{text}</span>
      {locked && lockedReason && <small>{lockedReason}</small>}
    </button>
  );
}

// src/presentation/ChapterView.tsx
import type { CurrentCP } from './types';
import { OptionCard } from './OptionCard';
export interface ChapterViewProps { cp: CurrentCP; onChoose: (optId: string) => void; }
export function ChapterView({ cp, onChoose }: ChapterViewProps) {
  return (
    <section>
      <header>第{cp.chapter}章 · {cp.title}</header>
      <p>{cp.narration}</p>
      <ul>
        {cp.options.map((o) => (
          <li key={o.id}><OptionCard {...o} onSelect={onChoose} /></li>
        ))}
      </ul>
    </section>
  );
}

// src/presentation/EndingView.tsx
import type { EndingSummary } from './types';
export interface EndingViewProps { summary: EndingSummary; onRestart: () => void; }
export function EndingView({ summary, onRestart }: EndingViewProps) {
  return (
    <section>
      <h2>{summary.title}</h2>
      <p>{summary.body}</p>
      <button type="button" onClick={onRestart}>重新开始</button>
    </section>
  );
}

// src/App.tsx（组合根，替换占位壳）
import { useState } from 'react';
import type { StoryRunner } from './core/storyRunner';
import { toFrameViewModel } from './presentation/renderAdapter';
import { ChapterView } from './presentation/ChapterView';
import { EndingView } from './presentation/EndingView';
import type { FrameViewModel } from './presentation/types';
export interface AppProps { runner?: StoryRunner; }
export default function App({ runner }: AppProps) {
  const [frame, setFrame] = useState<FrameViewModel>(() => toFrameViewModel(runner));
  const handleChoose = (optId: string) => {
    runner.choose(optId);
    setFrame(toFrameViewModel(runner));
  };
  if (frame.endingSummary) {
    return <EndingView summary={frame.endingSummary} onRestart={() => {/* 重载 runner */}} />;
  }
  return <ChapterView cp={frame.currentCP} onChoose={handleChoose} />;
}
```

---

> **文档结束** — 本文为 S3.2 渲染层接口规格 v1.0，是 D1（引擎↔美术）对接的技术侧输入。核心交付：① 每帧数据视图 `FrameViewModel`（`currentCP` + 预留 `endingSummary`）；② 组件树 `App → ChapterView → OptionCard×N / EndingView` 及各 Props；③ OptionCard 与美术侧对齐的 Props 契约（§4）；④ 适配点 `toFrameViewModel`（§5）。待 S3.1 美术规格回传后定稿。
