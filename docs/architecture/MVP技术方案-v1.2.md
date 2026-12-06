# 《双节·关口》警示互动游戏 · MVP 技术方案（v1.2）

> **文档版本**：v1.0（技术基线）
> **编制**：程基岩（Cheng Jiyan）· 游戏技术与引擎工程师
> **日期**：2026 年
> **对应设计**：`design/警示教育互动游戏-设计方案-v1.2.md`（主理人游承峰审核通过）
> **范围**：本方案仅覆盖 **MVP（文本互动版）** 的技术可行性、引擎选型、架构与排期；AI 影视化为第二期升级，本方案预留升级路径但不实现重资产。

---

## 0. 范围定位与一句话结论

| 项 | 结论 |
|:---|:---|
| **MVP 形态** | 文本互动版：前端叙事引擎 + 纯数据内容层 + 状态机，先验证教育效果 |
| **AI 影视化** | 第二期升级，本方案通过"内容/表现分离"预留干净升级路径（内容层不变，表现层可整体替换） |
| **推荐引擎** | **自研轻量 Web 文本叙事引擎（TypeScript + React + Vite，内容用 JSON/YAML 纯数据描述）** |
| **锁定规则可行性** | **可行**：a/b/c/d 四类规则均可用"flag 集合 + 规则表 + 运行时可用性判定函数"完整表达，死局由设计不变量在构造期与 CI 双重保证 |
| **MVP 周期** | **约 8 周 / 50 人天**（1 主程 + 1 全栈；可压缩至 ~6 周并行） |

---

## 1. 锁定规则状态机可行性评估（技术核心）

> 设计诉求（v1.2 §3.0）：前置选择要真实改变后续"能选什么"——a 人情债务解锁、b 支线解锁、c 退路焊死、d 清廉线差异；且每被锁定点仍保 ≥2 有效选项、CP4-4 的 A（叫代驾）永不锁，杜绝死局。

### 1.1 结论

**可行，且实现复杂度可控（中低）。** 四类规则本质是"对一个小规模状态向量做纯函数判定，再映射到选项可用性/变体切换"，没有任何需要 AI、搜索或实时计算的能力。核心难点不在计算而在**不变量保证（无死局）与可审计性**，这两点通过"数据声明 + 纯函数引擎 + 自动化不变量测试"可彻底解决。

### 1.2 推荐数据结构

采用 **"状态向量 + 规则表 + 运行时判定函数"** 三层：

```ts
// ① 运行时状态向量（StateStore）
interface GameState {
  integrity: number;            // 廉洁值，初始 60，0~100 截断，玩家不可见
  flags: {
    drunkDriving: boolean;      // 酒驾一票否决
    gambling: boolean;
    collusion: boolean;         // 串供
    leak: boolean;              // 泄密
    lifeStyle: boolean;         // 生活作风
   收受Severe: boolean;         // 收受严重（≥4 次）
    defyInspect: boolean;       // 对抗审查
  };
  // —— 锁定规则用的派生变量 ——
  humanDebt: boolean;           // 规则 a：人情债务成立
  qianfangTriggered: boolean;   // 规则 b：钱芳线触发
  deepFallCount: number;        // 规则 c：前三章 🟠 深陷次数
  receivedCount: number;        // 收受礼品/礼金次数
  cleanLine: boolean;           // 规则 d：清廉线
  choices: Record<string, string>; // 已做选择 CP id -> option id
}

// ② 规则表（声明式，存于 content/rules.json）
type Rule = {
  id: 'a' | 'b' | 'c' | 'd';
  kind: 'unlock' | 'lock' | 'variant'; // 解锁 / 锁定 / 变体切换
  when: (s: GameState) => boolean;     // 纯函数谓词
  effect: LockEffect;                  // 影响的 choicePoint / option
};

// ③ 运行时可用性判定函数
function isOptionAvailable(cp: ChoicePoint, optId: string, s: GameState, rules: Rule[]): boolean {
  const opt = cp.options.find(o => o.id === optId)!;
  if (opt.alwaysAvailable) return true;          // 如 CP4-4.A 叫代驾
  // 仅当某 lock 规则命中且明确锁定该选项时为不可用
  return !rules.some(r => r.kind === 'lock' && r.when(s) && r.effect.locks(cp.id, optId));
}
```

**四类规则的落点**：

| 规则 | 判定谓词 `when` | effect |
|:---|:---|:---|
| **a 解锁** | `s.humanDebt === true` | `unlock`：CP4-1 选 B/C 后追加嵌套子选项"利益交换" |
| **b 解锁** | `s.qianfangTriggered === true` | `variant`：CP4-5 / CP5-4 切换为钱芳专属内容（未触发则用通用收尾；CP5-4 未触发则整节不出现） |
| **c 锁定** | `s.deepFallCount >= 4 \|\| s.收受Severe` | `lock`：CP4-1A / CP4-2A / CP4-3A 置灰（仅锁 🟢 抽身类 A） |
| **d 差异** | `s.cleanLine === true` | `variant` + 弱化 trap：围猎方态度转变、CP4-1.C 改为清淡收场 |

**派生变量的结算时机**（与 §3.0.1 一致）：`humanDebt / qianfangTriggered / deepFallCount / 收受Severe / cleanLine` 在进入第四章前于 `StoryRunner` 一次性结算（由前三章已落子的选择推导），之后在第四章渲染时由 `RuleEngine` 查询。

### 1.3 无死局如何保证（双重保险）

1. **构造期不变量**：每条 `lock` 规则只可能禁用 🟢 克制/抽身类选项（A），而每个被影响的选择点恒有 B、C 两选项，且 CP4-4.A 用 `alwaysAvailable: true` 硬编码永不锁。规则 c 仅作用于 CP4-1A/4-2A/4-3A 三处，不作用于任何"整点消失"型规则。
2. **CI 不变量校验器**（见 §5.3）：每次内容变更，自动校验——(a) 任一 choicePoint 在任一 variant 下，去掉被 lock 规则命中的选项后，剩余可用选项 ≥ 2（除设计为"整节跳过"的点）；(b) `CP4-4.A` 的配置含 `alwaysAvailable`；(c) `variant` 规则确保所有被引用变体存在。校验不过则构建失败，从根上阻断死局回归。
3. **运行时兜底**：`StoryRunner` 在进入任一选择点前调用 `isOptionAvailable` 集合，若可用选项数 < 2 则抛开发期断言（仅 dev 环境），防止线上静默死局。

### 1.4 技术风险与缓解（锁定规则）

| 风险 | 严重度 | 缓解 |
|:---|:---:|:---|
| 派生变量/谓词算错导致锁定误判 | ★★★★ | 纯函数 + 单元覆盖每条规则与组合；§3.0.3 闭合校验编码为测试 |
| 内容编辑破坏 ≥2 不变量（死局回归） | ★★★★ | CI 不变量校验器 + JSON Schema 校验，构建即拦截 |
| 规则 a 与 d 冲突（清廉却解锁债务） | ★★★ | 谓词无副作用、无顺序依赖；`cleanLine ⇒ CP1-3=A ⇒ humanDebt=false` 由测试保证一致 |
| 锁定表现与剧情脱节（玩家困惑） | ★★ | 表现层按 `lockedBy` 元信息统一渲染"灰色锁卡 + 小字"（见 §4 数据格式） |
| 嵌套子选项（规则 a）触发时机错误 | ★★★ | `StoryRunner` 显式在 CP4-1 选 B/C 且 `humanDebt` 为真时注入嵌套，单测覆盖 |

---

## 2. MVP 引擎 / 技术栈选型

### 2.1 评估维度（来自需求）

1. **分支叙事能力**：5 章、~24 嵌套子选择点、嵌套子选项、路径分流（CP5-1 A/B）、整节跳过（CP5-2 无收受跳过、CP5-4 未触发不出现）。
2. **状态机能力**：flag 集合 + 廉洁值 + 锁定/解锁规则 + 结局判定。
3. **未来可升级 AI 影视化**：内容/表现必须解耦，表现层可整体替换而不动内容与状态机。
4. **内部部署（信创友好）**：党政机关内部网络/信创环境（麒麟、统信 UOS、国产化浏览器）可部署，最好 Web。

### 2.2 候选对比

| 方案 | 分支叙事 | 状态机 | AI 影视化升级 | 内部/信创部署 | 可测试性（分支/锁定/结局） | 内容可审计 |
|:---|:---:|:---:|:---:|:---:|:---:|:---:|
| **Twine (Harlowe/Sugarcube)** | ★★★★ | ★★（脚本内嵌变量） | ★★（需大改表现） | ★★★（单 HTML，但逻辑与内容耦合） | ★（逻辑嵌在 passage，难单测） | ★★（内容/逻辑混写） |
| **Ren'Py (Python VN)** | ★★★（VN 向） | ★★★（Python 强） | ★★（桌面 VN，非 Web） | ★（桌面包，信创适配重） | ★★★（Python 单测，但叙事胶水难测） | ★★★ |
| **Ink (Inkle) + inkjs** | ★★★★（专为分支叙事） | ★★★（VAR/条件 choice） | ★★★（runtime 与内容分离） | ★★★（inkjs 跑 Web） | ★★★（逻辑在 ink 脚本，需桥接测试） | ★★★★（ink 脚本即内容） |
| **自研 Web 引擎（TS+React，内容纯数据）** | ★★★★★（数据驱动，任意结构） | ★★★★★（纯 TS 状态机，完全可控） | ★★★★★（表现层可整体替换） | ★★★★★（标准 Web，信创最友好） | ★★★★★（纯函数引擎，单测/穷举/不变量全可自动化） | ★★★★★（内容=纯 JSON，版本化+送审） |

### 2.3 推荐与理由

> **推荐：自研轻量 Web 文本叙事引擎（TypeScript + React + Vite；内容以 JSON/YAML 纯数据描述；状态机/规则引擎/结局判定用纯函数 TS 实现）。**

**一句话理由**：只有"内容纯数据 + 引擎纯函数"这一组合能同时满足党政机关最看重的四点——**信创 Web 内网可部署、内容可送审可审计、锁定/结局逻辑可全自动化测试、AI 影视化只需替换表现层而内容与状态机零改动**；Twine/Ren'Py/Ink 在"可测试性 + 可审计 + 升级路径"上均有结构性短板。

**为什么不推荐其它**：
- **Twine**：胜在作者上手快，但逻辑与内容混写在 passage 里，锁定规则与结局判定无法干净单测，内容送审时逻辑也混在其中，不符"AI 管表现、人工管内容/判定"的边界要求。
- **Ren'Py**：Python 状态机强，但面向桌面 VN、资产偏重，MVP 文本版属过度工程，且信创内网 Web 部署非其强项。
- **Ink**：分支叙事表达力强、内容/运行时分离好，是"若团队坚决不想自研"的次选；但本方案锁定规则含"深陷累计≥4""收受≥4 次"等需跨点多步聚合的谓词，以及"整节变体/跳过"结构，纯 ink 脚本表达会让作者负担重、且结局多标志组合判定仍要桥接外部代码，测试边界割裂。自研方案把这些统一在纯 TS，测试与审计最干净。

> **降级备选**：若人力极度紧张、需 1 周内出原型，可先用 **Ink + inkjs** 做内容原型，但须约定"所有锁定/结局判定仍在外部 TS 桥接层"，避免逻辑回流进 ink 脚本，保证后续可平滑迁移到自研结构。

### 2.4 开发周期估算

| 阶段 | 人天 | 说明 |
|:---|---:|:---|
| 内容数据建模 + Schema + 加载校验 | 8 | 不含剧情撰写（设计组负责），仅建 schema/loader |
| 状态机核心（State/Flags/Integrity/RuleEngine） | 8 | 含 §1 全部规则与单测 |
| 叙事渲染 + 选项交互 UI（含锁定表现） | 12 | React 组件、分支/跳过/嵌套、锁卡样式 |
| 结局判定 + 警示总结界面 | 10 | E1–E6 判定、支线回顾、法规对照 |
| 存档/进度（localStorage + 可选内网同步） | 3 | — |
| 测试与 CI（单测/穷举/不变量/分支覆盖） | 9 | 见 §5，含 quality-lead 接管前的测试基建 |
| 联调/打磨/信创浏览器适配 | 5 | — |
| **合计** | **~55 人天** | **约 8 周（1 主程 + 1 全栈并行可压至 ~6 周）** |

> 文本互动版不含美术/配音/影视化重资产，故周期显著短于完整版。AI 影视化第二期另立预算。

---

## 3. MVP 架构文档

### 3.1 主架构（四层 + 表现可替换）

```
┌─────────────────────────────────────────────────────────────┐
│  表现层 Presentation（MVP=文本 UI；v2=AI 影视化，可整体替换） │
│  SceneView · OptionCard(锁卡样式) · SummaryView · ProgressView │
└───────────────────────────┬─────────────────────────────────┘
                             │ 只读引擎输出（当前场景+选项+状态快照）
┌───────────────────────────┴─────────────────────────────────┐
│  引擎核心 Engine Core（纯 TS，无 UI 依赖，100% 可单测）       │
│  StoryRunner  遍历章节/选择点、处理跳过·嵌套·路径分流        │
│  RuleEngine   锁定/解锁/变体判定（§1.2 规则表）              │
│  IntegrityCalc 应用选项效果（廉洁值Δ + 标志位置位）          │
│  EndingJudge  一票否决→标志惩罚→廉洁值分段→E1~E6            │
│  SummaryBuilder 关键选择回顾·廉洁曲线·支线回顾·法规对照      │
│  StateStore   当前状态向量（§1.2 ①）                        │
└───────────────────────────┬─────────────────────────────────┘
                             │ 加载 + 校验
┌───────────────────────────┴─────────────────────────────────┐
│  内容层 Content（纯数据 JSON/YAML，人工撰写+送审，版本化）    │
│  chapters · choices · rules(a/b/c/d) · endings · sideLines    │
│  regulations · ui-copy(反馈/独白)                            │
└─────────────────────────────────────────────────────────────┘
                             │
┌─────────────────────────────────────────────────────────────┐
│  持久化 Persistence（localStorage / 内网同步）· 可选遥测       │
└─────────────────────────────────────────────────────────────┘
```

**关键边界（对应设计 §6 AI 使用边界）**：
- 内容层 = 人工预设/审核（对话脚本、选择点、选项、锁定规则、结局判定、法规引用、支线三级呼应脚本）。**AI 不生成这些内容。**
- 表现层 = AI 可介入处（v2：按"场景 id + 状态"渲染画面/声音/氛围）。MVP 先用文本占位，v2 仅替换此层。
- 引擎核心 = 纯逻辑，与表现无关，可全量自动化测试。

### 3.2 目录结构

```
shuangjie-guanqian/                 # 项目根（可改名）
├─ content/
│  ├─ schema/                       # JSON Schema / Zod（加载时校验）
│  │  ├─ chapter.schema.json
│  │  ├─ choice.schema.json
│  │  ├─ rule.schema.json
│  │  └─ ending.schema.json
│  └─ v1.2/                         # 内容数据（设计组维护，送审单元）
│     ├─ chapters.json              # 5 章结构 + 选择点顺序
│     ├─ choices.json               # 全部 ~24 选择点 + 选项 + 效果 + 嵌套 + 变体
│     ├─ rules.json                 # a/b/c/d 四条规则（谓词以 id 引用引擎函数）
│     ├─ endings.json               # E1–E6 定义 + 判定段
│     ├─ sideLines.json             # 张伟/刘总/妻子/老领导/钱芳 五条支线锚点
│     ├─ regulations.json           # 党纪法规引用索引
│     └─ ui-copy.json               # 即时/阶段反馈、内心独白文本
├─ src/
│  ├─ core/
│  │  ├─ types.ts                   # GameState / ChoicePoint / Option / Rule 类型
│  │  ├─ state.ts                   # StateStore：初始状态、克隆、截断
│  │  ├─ integrity.ts               # IntegrityCalc：应用选项 effect
│  │  ├─ ruleEngine.ts              # RuleEngine + isOptionAvailable
│  │  ├─ storyRunner.ts             # 遍历/跳过/嵌套/路径分流/变体选择
│  │  ├─ endingJudge.ts             # 一票否决→惩罚→分段
│  │  └─ summary.ts                 # SummaryBuilder
│  ├─ content/
│  │  └─ loader.ts                  # 加载 + Schema 校验 + 不变量校验（§5.3）
│  ├─ presentation/                 # MVP 文本 UI（React）
│  │  ├─ App.tsx
│  │  ├─ SceneView.tsx
│  │  ├─ OptionCard.tsx             # 锁卡：灰色+锁图标+“此刻已无法回头”
│  │  ├─ SummaryView.tsx
│  │  └─ ProgressView.tsx
│  ├─ persistence/
│  │  └─ save.ts                    # localStorage / 内网同步桩
│  └─ analytics/                    # 可选：选择/结局遥测（v2 启用）
├─ tests/
│  ├─ unit/                         # ruleEngine / integrity / endingJudge
│  ├─ integration/                  # 全路径推演 P1–P9 + 死局不变量
│  ├─ fixtures/                     # 测试状态向量 + 设计组给定场景
│  └─ invariant.ts                  # ≥2 选项 / alwaysAvailable / 变体存在
├─ index.html
├─ package.json
├─ vite.config.ts
└─ tsconfig.json
```

### 3.3 关键模块职责

| 模块 | 职责 | 输入 | 输出 |
|:---|:---|:---|:---|
| `StateStore` | 持有当前 `GameState`；提供 `apply(option)` 后返回新状态（不可变） | 初始/上一状态 + 选项 | 新状态 |
| `IntegrityCalc` | 把选项 `effect`（廉洁值Δ、标志位置位、派生计数）应用到状态 | 状态 + 选项 effect | 更新后状态 |
| `RuleEngine` | 评估 a/b/c/d 规则，给 `StoryRunner` 提供"当前点可用选项集 / 应选变体" | 状态 + rules | 可用性映射 / 变体 id |
| `StoryRunner` | 驱动剧情推进：按 chapters 顺序，处理整节跳过（CP5-2/CP5-4）、路径分流（CP5-1 A/B）、嵌套子选项注入（规则 a）、变体切换（规则 b/d） | 状态 + 内容 | 当前场景 + 选项列表 |
| `EndingJudge` | 终局判定：酒驾一票否决 → 标志惩罚与下限 → 廉洁值分段 → E1–E6 | 终态 | 结局 id |
| `SummaryBuilder` | 汇总回顾数据：关键选择、廉洁曲线、支线回顾、法规对照 | 全量状态 + 内容 | 总结界面数据 |
| `loader` | 加载 content + Schema 校验 + **不变量校验（CI 闸门）** | content 文件 | 校验通过的内容对象 |

### 3.4 数据格式（章节 / 选择点 / 锁定规则 如何用数据描述）

**选择点 + 选项**（节选 CP4-1，展示规则 a 嵌套 + 规则 c 锁定元信息）：

```jsonc
{
  "id": "CP4-1",
  "chapter": 4,
  "title": "聚会地点——高档会所",
  "narration": "李明远到场，包间奢华……",
  "variants": { "default": "default" },          // 规则 b/d 通过 variant 切换
  "options": [
    { "id": "A", "type": "green", "text": "换地方AA制。",
      "effect": { "integrity": 5 },
      "lockedBy": ["c"] },                        // 规则 c 命中时置灰
    { "id": "B", "type": "yellow", "text": "来都来了，就这一回。",
      "effect": { "integrity": -4, "flags": ["宴请轻微"] } },
    { "id": "C", "type": "orange", "text": "心安理得吃喝。",
      "effect": { "integrity": -5, "flags": ["宴请一般"] } }
  ],
  // 规则 a：债务成立且本点选 B/C 后注入嵌套子选项
  "nestedWhen": { "rule": "a", "after": ["B", "C"] },
  "nested": [
    { "id": "子A", "text": "当场划清。", "effect": { "integrity": 4 } },
    { "id": "子B", "text": "节后看情况。", "effect": { "integrity": -3, "flags": ["利益输送苗头"] } },
    { "id": "子C", "text": "今晚抽半小时。", "effect": { "integrity": -4, "flags": ["利益输送既遂"] } }
  ]
}
```

**规则表**（声明式，谓词以 id 引用引擎内置纯函数，保证可测可审计）：

```jsonc
[
  { "id": "a", "kind": "unlock",  "when": "humanDebt",            "effect": { "nested": "CP4-1" } },
  { "id": "b", "kind": "variant", "when": "qianfangTriggered",    "effect": { "variantOf": ["CP4-5", "CP5-4"] } },
  { "id": "c", "kind": "lock",    "when": "deepFall>=4 || 收受Severe", "effect": { "locks": [["CP4-1","A"],["CP4-2","A"],["CP4-3","A"]] } },
  { "id": "d", "kind": "variant", "when": "cleanLine",            "effect": { "variantOf": ["CP4-1"], "weakenTraps": true } }
]
```

**永远可用选项**（CP4-4.A 叫代驾，硬不锁）：`"alwaysAvailable": true`。

**跳过 / 路径分流**：`CP5-2` 带 `"skipIf": "receivedCount == 0"`（无收受则跳过并廉洁值 +3，由 effect 表达）；`CP5-4` 带 `"presentIf": "qianfangTriggered"`（规则 b 未触发则整节不出现）；`CP5-1` 带 `"branch": { "A": "integrity>=50 && noFlags", "B": "else" }` 决定后续文案路径。

---

## 4. Epic / Story 拆分（可排期）

> 编号约定：`E`=Epic，`S`=Story。每 Story 附**验收标准（AC）**。周期为人天估算（含単测）。

### Epic 1 · 内容数据建模与加载（E1）
- **S1.1 定义内容 Schema（chapter/choice/rule/ending）**（2d）
  AC：JSON Schema 覆盖全部字段；含 `lockedBy / alwaysAvailable / nestedWhen / variant / skipIf / presentIf / branch / effect` 等元信息；经 loader 校验可用。
- **S1.2 实现内容 loader + Schema 校验**（2d）
  AC：加载 `content/v1.2/*` 全部文件；校验失败抛出明确错误；输出强类型内容对象。
- **S1.3 将 v1.2 §3.2 全部 ~24 选择点录入为数据**（4d，偏内容协作）
  AC：5 章选择点、嵌套、变体、效果、标志位全部入 data；与设计文档逐项核对一致；通过 §5.3 不变量校验。

### Epic 2 · 状态机核心引擎（E2）
- **S2.1 StateStore：状态向量 + 不可变 apply**（2d）
  AC：初始廉洁值 60；`apply(option)` 返回新状态不修改旧值；廉洁值 0–100 截断。
- **S2.2 IntegrityCalc：选项 effect 应用**（2d）
  AC：廉洁值Δ、7 个标志位、派生计数（deepFall / receivedCount / 收受Severe）正确累计；单元覆盖每个标志触发条件。
- **S2.3 RuleEngine + isOptionAvailable**（4d）
  AC：a/b/c/d 四条规则判定正确；`lockedBy` 命中置灰、`alwaysAvailable` 永不锁；规则无顺序依赖；单测覆盖 §3.0.3 闭合校验四项。

### Epic 3 · 叙事渲染与选项交互（E3）
- **S3.1 StoryRunner：章节遍历/跳过/分支/嵌套/变体**（4d）
  AC：5 章顺序正确；CP5-2 无收受跳过 +3；CP5-4 未触发不出现；CP5-1 A/B 分流；规则 a 嵌套在 CP4-1 选 B/C 且债务成立时注入；规则 b/d 变体切换正确。
- **S3.2 文本场景渲染 SceneView**（3d）
  AC：呈现旁白/对话/NPC 微表情/心理独白；阶段反馈（4 次内心独白）按时锚点触发。
- **S3.3 选项卡片 OptionCard + 锁定表现**（3d）
  AC：A/B/C 三档视觉区分；被锁选项灰色+锁图标+"此刻已无法回头"小字 0.3s 淡入；`alwaysAvailable` 选项恒可点；点击派发 `apply`。

### Epic 4 · 结局判定与警示总结（E4）
- **S4.1 EndingJudge：一票否决→惩罚→分段**（4d）
  AC：酒驾→强制 E6；赌博/串供/泄密/作风/收受严重/对抗审查 各自下限锁定；廉洁值分段 E1–E6；单测覆盖 P1–P9 全部结局。
- **S4.2 SummaryBuilder + SummaryView**（6d）
  AC：展示结局；关键选择回顾全 ~24 点；廉洁值曲线；因果链回溯；**支线回顾**（张伟/刘总/妻子/老领导/钱芳 五线状态与三级呼应锚点）；法规对照（引用 regulations.json）；反思提示与"如果重来"。

### Epic 5 · 存档与进度（E5）
- **S5.1 本地存档/读档**（2d）
  AC：localStorage 保存状态+选择；刷新/重开可续；"重新开始"清空；可选内网同步桩（接口预留）。
- **S5.2 进度与章节导航**（1d）
  AC：显示当前章节/时间线锚点；支持结局后"重玩"。

### Epic 6 · 自动化测试与 CI（E6）
- **S6.1 单元/集成测试基建**（4d）
  AC：ruleEngine/integrity/endingJudge 单测；P1–P9 推演集成测试；随机 10 万次抽样死局不变量测试；CP4 穷举（≤486 例）证明无死局。
- **S6.2 不变量校验器 + CI 闸门**（3d）
  AC：loader 在构建时校验 ≥2 选项/alwaysAvailable/变体存在；CI 失败阻断合并；分支覆盖率报告（选择点/选项/规则/结局/支线全覆盖）。
- **S6.3 信创浏览器适配与联调**（2d）
  AC：国产化浏览器（含 360 信创版/Chrome 内核）下文本版功能正常；联调通过。

### 排期甘特（1 主程 + 1 全栈，并行）

```
周次   1   2   3   4   5   6   7   8
E1  ████
E2      ██████
E3          ████████
E4              ████████
E5                  ██
E6                  ██████ (贯穿)
```
> 关键路径：E1→E2→E3→E4；E5/E6 可与 E3/E4 并行。总 ~8 周。

---

## 5. 测试框架建议（供 quality-lead 接管）

### 5.1 单元测试（引擎纯函数）
- **RuleEngine**：每条规则 a/b/c/d 单独用例 + 组合（a&d 不冲突、b 未触发不改结构）。
- **IntegrityCalc**：每个标志位触发条件、每段廉洁值Δ、派生计数。
- **EndingJudge**：6 结局边界（廉洁值 80/60/40/25/10 临界）、酒驾一票否决、各标志下限锁定、P1–P9 全路径。

### 5.2 死局不变量测试（核心保障）
- **随机抽样**：从初始状态随机走完全程 10 万次，断言"每个活跃选择点渲染时可用选项 ≥ 2（除设计为跳过者）"。概率性覆盖全状态空间。
- **CP4 穷举**：第四章仅 5 点、3 选项、2 变体，且锁定只影响 A，可完全穷举（≤ 3⁵×2 = 486 例），逐一断言无死局——**对最关键章节给出确定性证明**。
- **设计组场景**：把 §附录A 的 P1–P9 与设计确认的"支线闭环"用例固化为回归测试。

### 5.3 内容不变量校验（CI 闸门，构建即拦）
`loader` 在校验阶段执行：
1. 任一 choicePoint 任一 variant 下，移除被 `lock` 规则命中选项后剩余可用 ≥ 2（除非 `skipIf/presentIf` 标明整体跳过）；
2. `CP4-4.A` 配置含 `alwaysAvailable: true`；
3. 所有 `variant` 引用的变体内容存在；
4. 所有 `lockedBy` 引用的规则 id 存在；
5. 每条规则 `when` 谓词 id 在引擎注册。
校验失败 → 构建失败，合并被拒。

### 5.4 分支覆盖率度量
- 用例必须覆盖：全部 24 选择点、每点 A/B/C（及嵌套子选项）、4 条规则、6 结局、5 条支线状态（未触发/苗头/深陷）、4 次阶段反馈。
- 用 Vitest 覆盖率 + 自定义"内容覆盖探针"（统计 tests 实际触发的 choicePoint/option/rule/ending），生成报告，目标 100% 内容节点覆盖。

### 5.5 给 quality-lead 的交接物
- `tests/fixtures/`：设计组给定场景 + 状态向量；
- `tests/invariant.ts`：不变量校验函数（可同时被 loader 与测试复用）；
- 覆盖率门禁配置（CI yml）：单测通过 + 不变量通过 + 内容节点覆盖 ≥ 95% 才允许合并。

---

## 6. 升级路径：AI 影视化（第二期，本方案仅预留）

- **内容层不变**：v2 仅在 `content/v1.2/` 为每个场景补 `mediaBindings`（按 scene id + 状态键映射 AI 生成画面/配音），规则与结局判定零改动。
- **表现层替换**：MVP 的 `presentation/` 文本组件在 v2 由"媒体渲染器"取代——同一引擎输出（当前场景 + 状态快照）驱动 AI 影视化，人工内容/判定边界不变（符合 §6.1 AI 使用边界）。
- **引擎核心零改动**：状态机、RuleEngine、EndingJudge 完全复用，已建测试全量继承。
- **新增**：媒体资产管理、生成管线（含审核）、表现层与状态同步协议（定义 scene→media 映射契约）。

---

## 7. 技术风险总览（Top 风险，详见各节）

| # | 风险 | 严重 | 缓解（落点） |
|:---|:---|:---:|:---|
| R1 | 锁定规则误判导致死局/错锁 | ★★★★ | 纯函数 + §5.2 抽样/穷举 + §5.3 CI 闸门 |
| R2 | 内容编辑破坏 ≥2 不变量 | ★★★★ | loader 不变量校验，构建即拦 |
| R3 | 信创/内网部署兼容性 | ★★★ | 标准 Web 栈；S6.3 适配与联调 |
| R4 | 内容/判定被误提交 AI 生成 | ★★★★ | 内容层纯数据 + 边界约定（§3.1/§6） |
| R5 | 政治敏感性/法规引用偏差 | ★★★★★ | regulations.json 集中管理 + 人工送审（转 design/主理人） |

> 注：R5 属内容审核范畴，技术侧仅提供"集中、可审计、可送审"的内容数据载体，最终审核由党建工作部/纪检部门确认（见设计 §7.2）。

---

> **文档结束** — 本技术方案为《双节·关口》MVP（文本互动版）技术基线，对应设计 v1.2。锁定规则可行性结论为**可行**；推荐引擎为**自研轻量 Web 文本叙事引擎**；MVP 周期约 **8 周/55 人天**。配套决策记录见 `ADR-锁定状态机.md`。
