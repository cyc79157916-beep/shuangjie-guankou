# 《双节·关口》Phase 6 打磨 · 第一轮 Playtest 扫描报告

> **报告人**：严守真（yan-shouzhen）· 质量负责人 / QA
> **项目阶段**：Phase 5 制作完成（Sprint 1/2/3 + S4 结局判定），生产构建绿灯（dist 可用）→ 进入 Phase 6 打磨，产出"发布一稿"
> **任务**：POLISH-PLAYTEST-1（只读审查 + 报告，**未修改任何 `src/` / `content/` / `design/`**）
> **审查范围**：`src/core/`（引擎）、`content/chapters/*.json` + `content/rules.json`、`src/presentation/`（UI）、`design/`（设计方案 v1.2 + 美术圣经 v1.0 + OptionCard 视觉规格 v1.0）
> **审查方式**：冒烟基线（`npm test`）+ 结构化走查（内容×引擎一致性）+ 可访问性/UX 快查

---

## 0. 结论速览（TL;DR）

- **冒烟基线**：`npm test` **177/177 全绿**，13 个测试文件，无异常、无 flaky、无收敛错误。**核心引擎稳定**。
- **引擎与结局判定**：§4.1 结局矩阵在 `endingJudge.ts` 中**忠实实现**，6 结局 + 标志下限 + 酒驾一票否决全部正确；穷举 59,049 状态 0 死局（已有 CI 验证）。
- **钱芳线三级闭环**：埋线(CP3-3) → 第一级呼应(CP4-5) → 第二级呼应(CP5-4) → 结局回顾，**内容结构完整、无悬空**。
- **主要短板集中在"呈现层 / 反馈层"**：三层反馈中**阶段内心独白（§5.2）完全缺失**、**结局总结板块大幅缺位**（风险曲线/因果链/法规对照/反思重来未渲染）、**酒驾即时反馈视觉（切黑→警笛）未实现**——这些是警示教育"后果可视化"支柱四的核心，建议在发布一稿前补齐。
- **可访问性**：OptionCard 四项裁定（序号①②③ / 锁卡"此刻已无法回头" / 保底"合规项" / 📖N tooltip）**均合规**；但 App 外壳缺 `<main>` / `aria-live` / skip-link，TopBar（时间锚点+进度点）未实现。
- **质量门判定**：**CONCERNS（有条件通过）**——核心逻辑无 blocker，但呈现层与教育反馈显著落后于设计规格。**建议进入第二轮 Playtest**（在 P1/P2 呈现层工作之后）。

---

## 1. 冒烟基线（Deliverable 1）

| 项目 | 结果 |
|:---|:---|
| 命令 | `npm test`（= `vitest run`） |
| 测试文件 | 13 passed |
| 用例数 | **177 passed (177)** |
| 时长 | 22.33s |
| 异常/失败 | **无** |
| flaky 迹象 | 无（state.test 59,049 状态穷举、`noDeadEnd` 295,245 次判定均确定性通过） |

**关键覆盖验证（已通过）**：
- `state.test.ts`：spike 修复#2 防回归（cleanLine=true ⇒ humanDebt=false）、59,049 状态全结算无 `ConvergenceError`。
- `noDeadEnd.test.ts`：规则 a 派生、规则 c 锁定点、无死局穷举、a/d 一致性——**0 错误**。
- `endingJudge.test.ts`：6 结局边界值、酒驾一票否决、标志下限、P1–P6 真实内容路径。
- `chapter35.test.ts` / `loaderInvariants`：chapter3/5 Schema 校验通过。

> 结论：生产构建绿灯，质量基线达标。**冒烟门控 PASS（无 blocker）**。

---

## 2. 结构化走查：五类结论（Deliverable 2）

### 2.1 结局判定与 §4.1 矩阵一致性 ✅（含 1 处矩阵内部不一致）

**核对结果**：`src/core/endingJudge.ts` 与 `design/警示教育互动游戏-设计方案-v1.2.md §4.1` 一致。

| 判定项 | 设计 §4.1 | 实现（`endingJudge.ts`） | 结论 |
|:---|:---|:---|:---|
| 廉洁值分段 E1–E6 | 80/60/40/25/10/<10 | `getIntegrityEnding` L134–141 | ✅ |
| 酒驾一票否决 | → E6 | `drunkDriving` 首步拦截 L282–288 | ✅ |
| 赌博/泄密/生活作风/对抗审查 | → E5 | `FLAG_ENDING_FLOOR` L105–109 | ✅ |
| 串供 / 收受严重 | → E4 | `collusion`/`receivedSevere` L106/115 | ✅ |
| 标志交叉示例（§4.3） | 赌博+串供→E5；酒驾+对抗→E6；泄密+收受严重→E5 | `moreSevere` 取 max L206–208 | ✅ |

**代表性路径实测（按内容 × 引擎推演）**：

| 路径 | 选择 | 推导廉洁值 | 触发标志 | 预期 | 实际 | 结论 |
|:---|:---|:---|:---|:---|:---|:---|
| P1 全绿 | 全 A + CP5-2 skip(+3) | 168→100 | 无 | E1 | E1 | ✅ |
| P6 单标志 | 余 A，仅 CP4-3 C（赌博） | 100 | gambling | E5 | E5 | ✅ |
| P7 酒驾 | 余 A，仅 CP4-4 B | 100 | drunkDriving | E6 | E6 | ✅ |
| P2 全深陷 | 全 C（CP4-4 取 B 酒驾） | 0 | 全标志 | E6 | E6 | ✅ |

> 引擎通过穷举测试已证明 6 结局在锁定规则下仍可区分、无死局；上述为抽查确认。

⚠️ **发现 A（P2）：§4.1 E4 行提及"公车标志"，但引擎/§3.1.2 均未跟踪"公车"标志。**
- 设计 §4.1 E4 行（L683）："或有收受严重/**公车标志**"。
- 设计 §3.1.2（L258–269）关键标志位系统**未列公车**；`src/core/types.ts` `FlagKey`（L22–28）无公车；`content/chapters/chapter2.json` CP2-6（L62–71）选项 B/C **无 `setFlags`**。
- 后果：纯公车私用路径（如全 A 仅 CP2-6 选 C）不会被 floor 到 E4，仍按廉洁值落入 E1/E2。设计矩阵与标志系统自相矛盾。
- 建议（交主理人游承峰/文策渊裁定）：补"公车"标志并接 E4 下限，或修订 §4.1 矩阵去掉"公车标志"。

### 2.2 钱芳线三级闭环 ✅（完整、无悬空）

| 层级 | 设计 | 内容落点 | 状态 |
|:---|:---|:---|:---|
| 埋线 | CP3-3 ∈ {B,C} | `chapter3.json` CP3-3（L30–38），B/C 无 gate | ✅ |
| 第一级呼应 | CP4-5 钱芳专属情境 | `chapter4.json` CP4-5 `variantWhen:{rule:"b"}` + `variants.qianfang`（L76–87） | ✅ |
| 第二级呼应 | CP5-4 仅触发时出现 | `chapter5.json` CP5-4 `presentIf:"qianfangTriggered"`（L64） | ✅ |
| 结局回顾 | 支线回顾单列 | `endingJudge.ts` `computeSideLines` 钱芳线（L174） | ✅（粒度见 2.5/发现 C） |

> 三级闭环在内容层结构完整，未触发时 CP4-5 退化为通用收尾、CP5-4 不出现、章节以 CP5-5 收束（符合 §3.0.3 闭合校验）。**无悬空支线**。

### 2.3 三层反馈机制 ⚠️（即时/阶段/结局 三层均存在缺口）

设计 §5 要求三层反馈：**即时（CP* 轻警/转折）→ 阶段（内心独白）→ 结局（警示总结含支线回顾）**。

| 层 | 设计依据 | 实现现状 | 结论 |
|:---|:---|:---|:---|
| 即时反馈 | §5.1 / §4.3：酒驾切黑→警笛→醉驾报告；轻警红闪；环境变冷 | **仅标志位被静默置位**（CP4-4 B→drunkDriving→E6）。切黑/警笛/红闪/环境变冷视觉**均未实现** | ⚠️ 核心体验缺失 |
| 阶段反馈 | §5.2：4 次阶段内心独白（中秋前夜/中秋假末/国庆中/节后） | **内容层无任何阶段独白节点**（grep 确认：仅 CP5-6 终局独白），引擎/UI 无对应渲染 | ⚠️ 中层完全缺位 |
| 结局反馈 | §5.3 + 美术 §4.4：关键选择回顾 + 风险曲线 + 因果链 + 支线回顾 + 法规对照 + 反思/重来 | `EndingView.tsx`（L23–57）**仅渲染** 标题/正文/关键选择回顾/支线状态。`buildEndingSummary` 已聚合 `regulationRefs`（renderAdapter L119/129）但**EndingView 未渲染法规对照**；无风险曲线、无因果链、无反思/重来 | ⚠️ 板块大幅缺位 |

> 这是"发布一稿"最值得关注的一类问题：支柱四"后果可视化"是警示教育严肃性的载体，当前呈现层远落后于设计。详见打磨清单 P1。

### 2.4 规则 a/b/c/d 锁定/解锁闭合 ✅

| 规则 | 设计意图 | 实现核对 | 结论 |
|:---|:---|:---|:---|
| a 解锁 | 人情债务成立 → CP4-1 注入利益交换嵌套 | `rules.json` L6–11；`chapter4.json` `nestedWhen` L16 + `nested` L17–21；`state.ts` `humanDebt` L214 | ✅ |
| b 解锁 | 钱芳触发 → CP4-5/CP5-4 变体 | `rules.json` L12–18；`chapter4.json` L76；`chapter5.json` L64 | ✅ |
| c 锁定 | 深陷≥4 或收受严重 → 锁 CP4-1/2/3 的 A；**每点保 B、C 共≥2 选项** | `rules.json` L19–25；`chapter4.json` 三处 `lockedBy:["c"]`（L12/39/50）；`ruleEngine.ts` `isOptionAvailable` L86–99 | ✅ |
| c 例外 | **CP4-4 的 A 永不锁** | `chapter4.json` CP4-4 A `alwaysAvailable:true`（L61）；`ruleEngine` alwaysAvailable 优先 L88 | ✅ |
| d 清廉线 | 围猎方退散、CP4-1.C 清淡 | `rules.json` L28–32；`chapter4.json` `variantWhen:{rule:"d"}` + `variants.clean`（L22–32） | ✅ |

> 锁定规则已在 `noDeadEnd` 穷举中验证"0 错锁、0 死局、a/d 一致性 0 反例"。**结构正确**。

### 2.5 可访问性 / UX 快查（Deliverable 3）

**合规项（均满足设计/美术裁定）**：

| 裁定项 | 设计/规格 | 实现 | 结论 |
|:---|:---|:---|:---|
| 序号 ①②③ | 美术 §9 / OptionCard 规格 §7① | `OptionCard.tsx` L53–57（`aria-hidden="true"`）+ `presentation.css` `.option-card__index` | ✅ |
| 锁卡"此刻已无法回头" | 美术 §9 #3 / OptionCard 规格 §4 | `OptionCard.tsx` L8 `LOCK_MICROCOPY` + CSS `::before` 🔒（presentation.css L215–217） | ✅ |
| 保底"合规项" | OptionCard 规格 §5 | `OptionCard.tsx` L65–69（✓ 合规项）+ 内容 CP4-4 A `alwaysAvailable`（chapter4.json L61）+ CSS `.option-card__safe` | ✅ |
| 📖N tooltip | 规格 §8：role=tooltip + aria-describedby + title 回退 | `OptionCard.tsx` L70–77（`<span role="tooltip" id=tipId>` + 父 `aria-describedby` + `title` 回退）；CSS 用 `visibility` 切换（L149/163，**非 display:none**，焦点时可见可播报） | ✅ |
| 锁卡键盘可达 | 美术 §9.4 | `aria-disabled="true"` + `pointer-events:none`（保留 Tab 聚焦，presentation.css L183–190） | ✅ |
| 选项默认不染色 | 美术 §1.4 + 文策渊裁定 default=OFF | `reveal-type` 默认不挂载（EndingView 仅 `?reveal=type` 开启，App.tsx L35–37） | ✅ |

**可访问性缺口（建议补）**：

- ⚠️ **发现 B（P2）**：`App.tsx` 缺语义容器与 SR 通知——无 `<main>` 地标、无 `aria-live="polite"`（旁白更新不通知屏幕阅读器）、无 skip-link（设计 §9.4 §9.4 要求）。`index.html` 已有 `lang="zh-CN"`（✅）。
- ⚠️ **发现 C（P2）**：钱芳线支线回顾**粒度缺失**。`endingJudge.ts` `computeSideLines`（L174）仅 `深陷`/`未触发` 两态；设计 §5.3 回顾盒要求 `未触发/苗头/深陷` 三态（CP3-3=B 应为"苗头"）。当前 CP3-3=B 会误显示为"深陷"。

---

## 3. 打磨优先级清单（Deliverable 4）

> 判定口径：P0=发布 blocker（崩溃/死局/核心逻辑错）；P1=发布一稿前应处理（高教育影响）；P2=建议修正（设计/实现一致性、已知 pending）；P3=低优先/文档。

### P0 — 发布 blocker
**无。** 核心引擎逻辑正确、测试全绿、无死局、无崩溃。

### P1 — 建议进第二轮前处理（高教育影响，三层反馈支柱四）
| # | 问题 | 位置 | 建议 |
|:---|:---|:---|:---|
| P1-1 | **酒驾即时反馈视觉未实现**：CP4-4 B 仅静默置 `drunkDriving`→E6，缺"切黑→警笛→醉驾报告"戏剧化反馈 | 设计 §5.1 / §4.3（L710–713）；引擎 `endingJudge.ts` L282–288 仅判定；UI 无对应渲染 | 实现 §4.3 强制切黑 + 白色文字 + 恢复冷灰；这是警示教育最具冲击力的瞬间 |
| P1-2 | **结局总结板块大幅缺位**：风险累积曲线、因果链回溯、党纪法规对照（数据已聚合却未渲染）、反思与重来 均未呈现 | `EndingView.tsx` L23–57（仅 title/body/keyChoices/sideLines）；`renderAdapter.ts` L97–132（regulationRefs 已聚合 L119/129 但未渲染） | 按美术 §4.4 补齐各区块；尤其"党纪法规对照"是严肃性核心，数据已在手 |
| P1-3 | **阶段内心独白（§5.2 四次）完全缺失**：三层反馈中层为空 | 设计 §5.2（L717–722）；内容层 grep 无对应节点 | 在四章情绪拐点插入轻量独白节点（依廉洁值分档），或至少在过场注入 |

### P2 — 建议修正（设计/实现一致性 + 已知 pending 项）
| # | 问题 | 位置 | 建议 |
|:---|:---|:---|:---|
| P2-1 | **章节情绪渐变（"温水"核心载体）未启用**：tokens 已定义 `--chapter-bg-1..5`，CSS 仍中性 | `tokens.css` L133–141（已定义未应用）；`presentation.css` L16（`--chapter-bg` 中性，注"待党建部审批 §9 #5"） | 确认审批后启用五章渐变（已知 pending，建议纳入一稿） |
| P2-2 | **§4.1 "公车标志"与引擎不一致**（见 2.1 发现 A） | 设计 §4.1 L683 vs §3.1.2 L258–269 / `types.ts` L22–28 / `chapter2.json` CP2-6 L62–71 | 主理人裁定：补公车 flag 接 E4，或修订矩阵 |
| P2-3 | **钱芳线支线回顾粒度缺失**（见 2.5 发现 C） | `endingJudge.ts` L174 | CP3-3=B 显示"苗头"，C 显示"深陷" |
| P2-4 | **cleanLine 定义 doc 偏差**：rules.json 写"无7位关键标志 且 廉洁值≥80"，引擎另加 `!humanDebt` | `rules.json` L29 vs `state.ts` L227（有意为之，spike 修复#2） | 同步 rules.json / 设计 §3.0.1 文案，避免审计误解 |
| P2-5 | **TopBar（时间锚点+进度点）/章节过渡/aria-live/skip-link/<main> 未实现** | 设计 §4.2.1/§4.2.6/§9.4；`App.tsx`（无这些结构） | 补 TopBar 与时间锚点、章节过渡、`<main>`+`aria-live`+skip-link（Standard 级可访问性目标） |
| P2-6 | **轻警红闪（§4.3 钱芳线等）未实现** | 设计 §4.3（L402）；UI 无对应 | CP3-3 等轻警场景加选项卡边缘红闪（0.5s，不弹窗） |

### P3 — 低优先 / 文档清晰度
| # | 问题 | 位置 | 建议 |
|:---|:---|:---|:---|
| P3-1 | **CP5-6 A 选限未实现**：设计"仅廉洁值≥70可选"，引擎未 gate | 设计 §3.2 L608；`chapter5.json` CP5-6 L84–92（无 gate） | 评估是否加 `presentIf`/`branch` gate，强化"认知反差" |
| P3-2 | **装饰性标志位误导**："跑官·苗头"(CP1-2 C)、"利益输送·苗头"(CP2-2/2-3) 在设计与内容中均**非判定标志** | 设计 §3.1.2 flag 列；`chapter1.json` CP1-2 C L22–27、`chapter2.json` CP2-2 L18–27 / CP2-3 L29–38（均无 setFlags） | 设计 flag 列标注"非判定/仅叙事"或移除，避免审阅误解 |
| P3-3 | **锁卡 tooltip 用 visibility 切换（合规）**，但 App 缺 skip-link/aria-live/main（已在 P2-5 涵盖） | — | 合并至 P2-5 |

---

## 4. 发布建议 / 是否建议第二轮

**质量门判定：CONCERNS（有条件通过）**

- 核心引擎（状态机、锁定规则、结局判定、无死局、钱芳闭环）**稳固、可发布**；冒烟基线 177/177 全绿。
- 但**呈现层与"三层反馈"显著落后于设计规格**（P1-1/1-2/1-3），直接影响警示教育"后果可视化"支柱的达成度；可访问性外壳（P2-5）与章节情绪（P2-1）属已知 pending 待审批项。

**是否建议第二轮 Playtest：是（强烈建议）。**

建议节奏：
1. 先由主理人游承峰裁定 P2-2（公车标志）、P2-4（cleanLine 文案）、P3-2（装饰性标志）三类**设计/实现一致性**问题；
2. 工程侧推进 P1（即时反馈视觉 / 结局总结板块 / 阶段独白）+ P2（TopBar/aria-live/章节渐变/钱芳粒度/轻警红闪）；
3. 完成后启动**第二轮 Playtest**，重点回归：三层反馈落地效果、结局总结各板块渲染、可访问性（SR 全流程走查 + 键盘可达）、以及 P2-2 裁定后的结局矩阵回归。

---

## 附录 A：代表性路径廉洁值推演（供核对）

- **P1 全绿**：60 + (17+28+19+24+20) = 168 → 截断 100，无标志 → **E1** ✅
- **P6 单赌博**：全 A 仅 CP4-3 C(−5, gambling) → 100，gambling → **E5** ✅
- **P7 酒驾**：全 A 仅 CP4-4 B(−4, drunkDriving) → 100，drunkDriving → **E6** ✅
- **P2 全深陷**：全 C（CP4-4 取 B 酒驾）→ 0，全标志 → **E6** ✅
- （P3 偏克制≈E2 / P4 偏妥协≈E3 / P5 收受严重≈E4 由 `endingJudge.test.ts` 的 P1–P6 真实路径用例 + `noDeadEnd` 穷举覆盖，本报告未逐一重算）

## 附录 B：只读声明

本报告**未修改** `src/`、`content/`、`design/` 中任何文件；仅新增本报告（`tests/playtest/playtest-report-round1.md`）。未提交、未写测试、未修 bug——符合任务约束。
