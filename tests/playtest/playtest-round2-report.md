# 《双节·关口》Phase 6 打磨 · 第二轮回归 Playtest 报告

> **报告人**：严守真（yan-shouzhen）· 质量负责人 / QA
> **项目阶段**：Phase 6 打磨 · 第二轮回归 playtest（针对 P1 全落地 + P2-2 裁定收口）
> **任务**：POLISH-P6-PLAYTEST-2（只读审查 + 报告，**未修改任何 `src/` / `content/` / `design/` / `tests/` 既有文件**）
> **审查方式**：冒烟基线（`typecheck` + `test`） + 结构化走查（读码 + 设计比对） + 可达性探测
> **审查范围**：三层反馈闭环（即时/阶段/结局）、结局渲染 E1–E6 与 `revealType` 默认、可访问性、P2-2 裁定回归
> **基线参照**：`tests/playtest/playtest-report-round1.md`（第一轮 CONCERNS，因 P1 三项未落地）

---

## 0. 结论速览（TL;DR）

- **冒烟基线**：`typecheck` **0 错误**；`npm run test` **206 passed / 206**（18 文件），0 失败、0 flaky；`noDeadEnd` 295,245 次判定 0 死局、a/d 一致性 0 反例。**核心引擎与回归套件稳定。**
- **P1 三项全部落地并测试通过**：
  - P1-1 酒驾即时反馈：切黑转场（中性近黑 `#0E0F12` + 淡入）+ 醉驾报告卡片已实现并触发；**仅警笛音效为 no-op 占位（音频层未建）**——见已知风险 R1。
  - P1-2 结局四板块：风险曲线 / 因果链 / 法规对照 / 反思与重来均渲染（数据驱动全 E1–E6 同构）。
  - P1-3 阶段独白：四锚点（CP2-1/CP2-6/CP3-4/CP5-1）按廉洁值投影三档、文案逐字一致、中性不染色。
- **revealType 默认 false 守约**：App 默认 OFF（仅 `?reveal=type` 开启）；EndingView/OptionCard 默认不挂 `.reveal-type`、不染色；三档色仅 `.reveal-type` 下生效（CSS 双重隔离）。
- **P2-2 裁定收口成立**：设计 `设计方案-v1.2.md` §4.1 E4 行已删"公车标志"（现为"或有收受严重标志"）；`state.ts` / `FlagKey` 无公车真实标志；生产 content 公车仅由 integrity 惩罚承载；decor-only 标志（跑官/利益输送/公车）明确不进真实标志。
- **可访问性**：StageMonologue（`role=note` + `aria-label` + `data-tier` 仅透出）、OptionCard（默认文字对比度 ≈17.4:1 远超 AA）、DrunkDrivingTransition（`alertdialog` + 焦点管理）均合规；**锁卡对比度 ≈3.9:1 临界**（R2）、**App 外壳 `<main>`/aria-live/skip-link 仍缺失**（R3，沿用 round-1）。
- **质量门判定**：**PASS（附已知风险 R1–R4）**——无阻塞/关键缺陷；目标范围（P1 落地 + P2-2 收口）全部验证绿灯。

---

## 1. 执行证据（Deliverable 2）

| 项目 | 命令 | 结果 |
|:---|:---|:---|
| 类型检查 | `npm run typecheck`（`tsc --noEmit`） | **0 错误** ✅ |
| 测试套件 | `npm run test`（`vitest run`） | **Test Files 18 passed；Tests 206 passed (206)**；时长 18.67s；Stderr 空 ✅ |
| 无死局穷举 | `tests/integration/noDeadEnd.test.ts` | 59,049 状态 × 第4章 5 选择点 = **295,245 次判定，0 死局**；a/d 一致性 **0 反例** ✅ |
| 状态结算 | `tests/unit/state.test.ts` | 59,049 状态全结算**无 ConvergenceError**；spike 修复#2 防回归通过 ✅ |
| 预览可达性 | `curl -s -o /dev/null -w "%{http_code}" --max-time 5 http://localhost:4188/` | 本次会话先启动 `npm run preview -- --port 4188`，随后探测 **HTTP 200**；返回 HTML 含 `<title>双节·关口</title>` 并正确引用打包 JS/CSS ✅ |

> 注：sandbox 禁写 `dist/`，未重跑 `npm run build`（会被安全删除保护拦截）；正确性以 typecheck + test 为准。`dist/` 既有产物（`index.html` + `assets/index-*.{js,css}`）经 preview 验证可正常服务，与基线"preview localhost:4188 可达"一致。

**关键覆盖验证（已通过）**：
- `endingJudge.test.ts`：6 结局边界值（E1:80 / E2:60 / E3:40 / E4:25 / E5:10 / E6:9,0）+ 酒驾一票否决 + 标志下限（gambling/leak/lifeStyle/defyInspect→E5；collusion/receivedSevere→E4）+ 标志组合 + 真实路径 P1–P8（覆盖 E1/E2/E3/E4/E5/E6）。
- `drunkDrivingTransition.test.ts`：触发判定（false→true 仅一次）+ 报告卡片 + 可访问性结构。
- `stageMonologue.test.ts` / `p1_3_stageMonologue.test.ts`：选档阈值 + 四锚点投影 + 文案一致 + 中性不染色。
- `p1_polish.test.ts` / `s4_ending.test.ts`：结局四板块渲染 + 酒驾触发 + `revealType` 默认 OFF。

---

## 2. 三层反馈闭环回归

### 2.1 即时反馈（P1-1 · 设计 §5.1 / §4.3）✅（含 1 项已知风险）

**实现核对**：
- `src/presentation/DrunkDrivingTransition.tsx`：`isDrunkDrivingTriggered(prev,next)` 纯函数（`!prev && next`）保证转场仅触发一次（L22-24）；组件渲染中性暗色黑屏（`#0E0F12`，不带入色相，守 §1.4）+ 公文风醉驾报告卡片（标题"涉嫌危险驾驶·调查通知"、时间"10月3日 01:12"、BAC"128 mg/100ml"、结论"危险驾驶罪"）——与设计 §5.1 指定脚本一致（L36-43）。
- `src/App.tsx` L30-37：在 `handleChoose` 中读取 `drunkDriving` 标志变化，仅在首置位瞬间 `setDrunkOverlay(true)`，挂载一次（判定逻辑在 core，App 仅读取，符合解耦）。
- 可访问性：`role="alertdialog"` + `aria-live="assertive"` + `aria-modal="true"` + 激活自动聚焦关闭按钮 + Esc 关闭（L70-91）。

**测试核对**：`tests/unit/drunkDrivingTransition.test.ts`（5 用例全绿）+ `tests/integration/p1_polish.test.ts` P1-1 段（CP4-4 选 B→`drunkDriving` 首置位触发、全 A 不触发）。

> ⚠️ **已知风险 R1（警笛音效未实现）**：`DrunkDrivingTransition.tsx` L51-54 的 `playSiren()` 为 **no-op 占位**（`// TODO(audio): 音频层就绪后实现`），代码注释明确"当前音频层尚未建立，不引入任何音频依赖"。即**视觉切黑 + 醉驾报告转场已完整实现并正确触发，但警笛音效（设计 §5.1 三项之一）尚未落地**——属已文档化的延迟音频层，非回归 bug。建议音频层就绪后补接并加一条"警笛播放"的可测试钩子（如 spy 接口）。

### 2.2 阶段反馈（P1-3 · 设计 §5.2）✅

**实现核对**：
- `renderAdapter.selectStageMonologueTier(m, integrity)`（L46-57）：取"min ≤ 当前廉洁值"的最高档；各 CP 阈值恒满足 `clean.min ≥ flawed.min ≥ risk.min=0`，降序命中，纯函数可单测。
- `StageMonologue.tsx`：纯展示 `<aside className="stage-monologue" role="note" aria-label="阶段内心独白" data-tier={tier}>`（L18）。档位仅经 `data-tier` 透出，**CSS 不据此着色**（守 revealType=false 默认 + 美术 §1.4）。
- `presentation.css` `.stage-monologue`（L68-93）：中性底色 `--bg-muted` + 细左边框 + 衬线斜体，无三档语义色。

**测试核对**：`tests/unit/stageMonologue.test.ts`（选档边界 CP2-1 clean55/flawed45、CP2-6 clean50/flawed30 + 组件 a11y）+ `tests/integration/p1_3_stageMonologue.test.ts`（四锚点全 A→全 clean 文案逐字一致、全 C→非 clean、CP2-2 无独白、ChapterView 渲染中性块且无 reveal-type）。

### 2.3 结局反馈（P1-2 · 设计 §5.3 + 美术 §4.4）✅

**实现核对**（`EndingView.tsx`）：
- ① 风险曲线 `RiskChart`：SVG（品牌蓝折线 + 党建红标志位圆点 + 起/终点分色圆点），`role="img"` + `aria-label` 描述曲线摘要（L49-114）。不染色、不引入运行时三档语义。
- ② 因果链 `CausalityChain`：flagged 关键选择 → 触发标志 → 结局，中性呈现（L118-147）。
- ③ 法规对照 `RegulationCompare`：法规卡片（bg-muted + 左 3px 党建红 + 名称/条款/适用情形）（L150-174）。
- ④ 反思与重来 `buildReflection`：数据驱动（"第一次失守"或全程克制肯定文案）+ 重新开始按钮（L217-227）。
- 数据由 `renderAdapter.buildEndingSummary` 聚合（risk track 逐点回放 deriveState、法规引用去重解析、reflection 生成），与引擎一致。

**测试核对**：`tests/integration/p1_polish.test.ts`「P1-2 结局总结四板块」段（风险曲线/因果链/法规对照/反思数据齐备且渲染存在、默认不染色）+ `s4_ending.test.ts`（keyChoices 携带三档 type、五支线回顾）。

---

## 3. 结局渲染 E1–E6 + revealType 默认 false

### 3.1 六梯度判定与渲染 ✅

- **判定**：`endingJudge.ts` 忠实实现 §4.1：廉洁值分段 + 酒驾一票否决 + 标志惩罚下限 + `max(下限, 分段)`。`tests/unit/endingJudge.test.ts` 覆盖**全六结局边界值**（E1:80 / E2:60 / E3:40 / E4:25 / E5:10 / E6:9,0）以及**真实内容路径 P1–P8**（P1 全 A→E1；P2→E2；P3→E3；P7 串供→E4；P4 泄密/P5 赌博→E5；P6 酒驾→E6），叠加 59,049 状态穷举 + 295,245 次判定证明 6 结局均可达、可区分。
- **渲染**：`EndingView` 完全数据驱动——四板块布局对所有结局同构，无结局专属分支。集成测试已验证 E1/E5/E6 的 `renderToStaticMarkup` 输出含四板块容器；E2/E3/E4 走同一渲染路径，仅 `summary` 数据不同，故渲染等价成立。

### 3.2 revealType 默认 false（守美术 §1.4 + 文策渊裁定 default=OFF）✅

- `EndingView.tsx` L176：`revealType = false` 默认；`sectionClass = revealType ? 'ending-view reveal-type' : 'ending-view'`——默认**不挂 `.reveal-type`**。
- `App.tsx` L43-45：`revealType` 仅当 `?reveal=type` 查询参数显式开启；正常游玩恒为 false。
- `presentation.css`：三档色（`.option-card[data-type=...]` / `.ending-view__choice[data-type=...]`）均置于 `.reveal-type` 选择器下（L261-274、L327-343），正常游玩**不生效**。
- 测试断言：`s4_ending.test.ts` L101-112 与 `p1_polish.test.ts` L105-106 均断言默认渲染 `not.toContain('reveal-type')`；同文件 L114-123 验证 `revealType=true` 时正确挂类——**开关能力已接通，默认关闭**。

---

## 4. 可访问性（Deliverable 3）

| 裁定项 | 设计/规格 | 实现 | 结论 |
|:---|:---|:---|:---|
| StageMonologue 结构 | `role=note` + `aria-label` + `data-tier` 仅透出 | `StageMonologue.tsx` L18；CSS 不按 tier 着色 | ✅ |
| OptionCard 默认对比度 | WCAG AA（§4.2.7） | 文字 `#1A1A1A` on `#FFFFFF` ≈ **17.4:1**（AAA） | ✅ |
| 独白文字对比度 | WCAG AA | `#4A4A4A` on `#F2EFE8` ≈ **7.7:1** | ✅ |
| 序号 ①②③ aria-hidden | 美术 §9 | `OptionCard.tsx` L53-57 + CSS | ✅ |
| 锁卡"此刻已无法回头" | 规格 §4 | `OptionCard.tsx` L8 + CSS | ✅ |
| 📖N tooltip | 规格 §8（role=tooltip + aria-describedby + title 回退） | `OptionCard.tsx` L70-77 + CSS（visibility 切换，焦点可见可播报） | ✅ |
| 锁卡键盘可达 | 美术 §9.4 | `aria-disabled` + `pointer-events:none` 保留 Tab 聚焦 | ✅ |
| 酒驾转场焦点/Esc | — | `DrunkDrivingTransition.tsx` L70-91 | ✅ |
| 选项默认不染色 | 美术 §1.4 + default=OFF | `.reveal-type` 默认不挂载 | ✅ |

> ⚠️ **已知风险 R2（锁卡对比度临界）**：锁卡文字 `--locked-text #757575` on `--locked-bg #ECECEC` ≈ **3.9:1**，低于小字（<18px）AA 阈值 4.5:1。锁卡微文案为信息性文本（"此刻已无法回头"+理由），可主张其为"inactive user interface component"例外，但边界模糊。建议复核 `美术圣经 §4.2.7` AA 意图；若视为必要文本，下调锁卡文字亮度或提亮背景至 ≥4.5:1。组件忠实使用令牌，非代码缺陷。

> ⚠️ **已知风险 R3（App 外壳可访问性，沿用 round-1 发现 B / P2-5）**：`App.tsx` 仍**无 `<main>` 地标 / `aria-live` 旁白通知 / skip-link**。本次范围未要求修复，且 round-1 已列为 P2-5（已知 pending），故维持原裁定：建议纳入后续可访问性里程碑。

---

## 5. P2-2 裁定回归 ✅

**裁定内容（主理人收口）**：设计 §4.1 E4 行删"公车标志"措辞；`state.ts` 无公车真实标志；decor-only 标志（跑官/利益输送/公车）不进真实标志，仅由 integrity 惩罚承载。

| # | 核对项 | 证据 | 结论 |
|:---|:---|:---|:---|
| 1 | `设计方案-v1.2.md` §4.1 E4 行已删"公车标志" | L698：`\| **E4** \| … \| 25~39 \| 或有收受严重标志 \| … \|`（无"公车"） | ✅ |
| 2 | `美术圣经-v1.0.md` §4.1 E4 行无"公车标志" | 仅色彩表（L146 `E4 红 #9B1B1B`、L638），无矩阵"公车标志"措辞 | ✅ |
| 3 | `state.ts` / `FlagKey` 无公车真实标志 | `types.ts` L22-28 枚举 6 真实标志（drunkDriving/gambling/collusion/leak/lifeStyle/defyInspect）+ receivedSevere 派生；无 公车 | ✅ |
| 4 | 生产 content 公车仅由 integrity 惩罚承载 | `content/chapters/chapter2.json` 全文件 `grep setFlags` **无匹配**（CP2-6 公车选项无 setFlags） | ✅ |
| 5 | decor-only 标志不进真实标志 | `设计方案-v1.2.md` §3.0.4（L245-256）：跑官·苗头 / 利益输送·苗头 明确"decor-only，不置位、不独立影响结局"；`美术圣经-v1.0.md` L395：跑官/利益输送为 decor-only | ✅ |
| 6 | 旧设计版本残留（非 P2-2 目标） | `设计方案.md` L681 / `设计方案-v1.1.md` L756 仍含"公车私用标志"——均**非生产设计（v1.2）**，不影响裁定 | ℹ️ 信息 |

> ⚠️ **已知风险 R4（案例素材文档残留，P3）**：`真实案例素材-定稿.md` L122 仍写"E4 对应廉洁值 25–39、或有收受严重/公车标志"。该文件为案例适配说明（非 §4.1 矩阵），措辞与裁定后矩阵不一致，属文案层残留，不触发代码改动。建议同步修订该句为"或有收受严重标志"，消除审阅歧义。

**结论**：P2-2 裁定在**设计（矩阵）与代码（FlagKey / content setFlags）双层收口成立**；公车/跑官/利益输送作为 decor-only 叙事标签、不独立改变结局梯度，符合裁定。

---

## 6. Findings / 阻塞项 / 已知风险与缓解

### 6.1 阻塞项（Blocker）
**无。** 无 P0 级缺陷（无崩溃、无死局、无核心逻辑错、无判定退化）；冒烟与回归门全绿。

### 6.2 已知风险（Known Risks，非阻塞，建议跟踪）

| ID | 风险 | 等级 | 证据 | 缓解建议 |
|:---|:---|:---|:---|:---|
| R1 | 警笛音效未实现（`playSiren()` no-op，音频层未建） | P2（建议） | `DrunkDrivingTransition.tsx` L51-54 | 音频层就绪后补接；加可测试接口（spy）；视觉切黑+报告已完整 |
| R2 | 锁卡对比度 ≈3.9:1 临界（< 4.5:1 小字 AA） | P2（建议） | `tokens.css` L52-54 + `presentation.css` `.option-card[data-locked]` | 复核 §4.2.7；若视为必要文本则调令牌至 ≥4.5:1 |
| R3 | App 外壳 `<main>`/aria-live/skip-link 缺失 | P2（沿用 round-1 B） | `App.tsx` 无对应结构 | 纳入可访问性里程碑（P2-5） |
| R4 | 案例素材文档 L122 残留"公车"措辞 | P3（文档） | `真实案例素材-定稿.md` L122 | 同步修订为"或有收受严重标志" |

### 6.3 与 round-1 对照（P1 已闭环）

| round-1 判定 | 本轮状态 |
|:---|:---|
| P1-1 酒驾即时反馈视觉未实现 | ✅ 已落地（切黑+报告；R1 警笛待音频层） |
| P1-2 结局总结四板块缺位 | ✅ 已落地（风险曲线/因果链/法规对照/反思） |
| P1-3 阶段独白完全缺失 | ✅ 已落地（四锚点投影 + 中性不染色） |
| 发现 A（P2-2 公车标志不一致） | ✅ 裁定收口（设计+代码双层） |
| 发现 B（App 外壳 a11y） | ⚠️ 沿用为 R3（本轮范围未含） |

---

## 7. 质量门判定

> **判定：PASS（附已知风险 R1–R4）**

- **通过依据**：
  1. 冒烟门全绿——typecheck 0err、test 206/206、无死局 0、a/d 一致性 0 反例；
  2. P1 三项（P1-1 / P1-2 / P1-3）全部实现并经既有测试覆盖，无退化；
  3. E1–E6 六梯度判定（边界值 + 真实路径 P1–P8）与渲染（数据驱动同构）均成立；
  4. `revealType` 默认 false 守约（App + EndingView + CSS 三重隔离），开关能力已接通；
  5. 可访问性主体合规（StageMonologue / OptionCard 默认对比度 / DrunkDrivingTransition 结构）；
  6. P2-2 裁定在设计与代码双层收口成立。
- **具体阻塞项**：**无**。
- **附条件（已知风险，不阻断发布，建议跟踪）**：R1 警笛音效待音频层、R2 锁卡对比度临界、R3 App 外壳 a11y、R4 案例素材文档残留措辞。

**建议**：本轮可视为"发布二稿"质量基线达标。R1–R4 可在后续里程碑滚动消化；若主理人视"警笛音效"为发布硬性项，则 R1 升级为阻塞、需音频层补接后再放行。

---

## 8. 只读声明与 Handoff

- 本报告与配套 `playtest-round2-strategy.md` **仅新增于 `tests/playtest/`**，未修改 `src/` / `content/` / `design/` / `tests/` 任何既有文件；未提交、未修 bug。符合任务铁律。
- 为验证预览可达性，本次会话由 QA 启动 `npm run preview -- --port 4188`（后台），探测 HTTP 200；该进程为本地服务，非仓库产物。
- **临时产物提示**：本次未生成任何落盘临时验证文件；`dist/` 为既有打包产物（sandbox 禁写），无需清理。请勿对仓库执行 `git clean -fd`（会误删有意新增的未跟踪文件，如 `design/art/OptionCard组件规格-v1.0.md`、`docs/architecture/*` 等）。

**Handoff 回传主理人（游承峰）**：结论 = PASS（附已知风险 R1–R4，无阻塞项）；报告路径 = `tests/playtest/playtest-round2-report.md`；策略/清单 = `tests/playtest/playtest-round2-strategy.md`。
