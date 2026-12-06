# 《双节·关口》Phase 6 打磨 · 第二轮回归 Playtest — 测试策略与测试用例清单

> **报告人**：严守真（yan-shouzhen）· 质量负责人 / QA
> **任务**：POLISH-P6-PLAYTEST-2（第二轮回归 playtest，只读审查 + 报告，**不修改 `src/` / `content/` / `design/` / `tests/` 既有文件**）
> **范围**：P1 全落地（P1-1 酒驾即时反馈 / P1-2 结局四板块 / P1-3 阶段独白）+ P2-2 裁定收口（公车标志移除）的回归
> **基线参照**：`tests/playtest/playtest-report-round1.md`（CONCERNS，因 P1 未落地）

---

## 0. 测试策略（QA Plan）

### 0.1 分层与类型映射

| 覆盖域 | 自动测试（单元/集成） | 手动 / Playtest 用例 | 烟雾范围 | 门控 |
|:---|:---|:---|:---|:---|
| 三层反馈闭环 | unit + integration 已覆盖 | 走查切黑转场视觉、独白呈现、结局四板块 | `npm run test` 全绿 | 回归门 |
| 结局渲染 E1–E6 | endingJudge 边界值 + 真实路径 P1–P8；EndingView 渲染 | 逐个结局视觉确认四板块 | `npm run test` 全绿 | 回归门 |
| revealType 默认 false | s4_ending / p1_polish 断言 `not contain 'reveal-type'` | 目视确认默认不染色 | `npm run test` 全绿 | 回归门 |
| 可访问性 | StageMonologue / DrunkDrivingTransition / OptionCard 结构断言 | 对比度计算（令牌层）+ SR 结构走查 | `npm run test` 全绿 | 回归门（建议项） |
| P2-2 裁定回归 | —（纯读码 + 设计比对） | 比对 `design/*.md` §4.1 E4 行、FlagKey、content setFlags | `npm run typecheck` 0err | 收口核对 |

### 0.2 回归门控定义

- **门 1（冒烟）**：`npm run typecheck` 0 错误；`npm run test` 全绿（现状 206 passed / 18 文件）；`dist/` 可达性 HTTP 200。
- **门 2（行为）**：既有的 P1/P2 相关测试不退化（drunkDrivingTransition / stageMonologue / p1_3_stageMonologue / p1_polish / s4_ending / endingJudge）。
- **门 3（裁定）**：P2-2 的"公车标志"在设计 §4.1 E4 行与 state.ts 真实标志位双重移除，且 decor-only 标志不进真实标志。

> 约束（铁律）：本任务**仅**测试 / 读码 / 写报告；不修改任何 `src/` 实现、`content/*.json`、`state.ts` / `endingJudge.ts` 逻辑。发现代码问题只报告，由主理人裁定。

---

## 1. 测试用例清单（Checklist）

### 1.1 即时反馈（P1-1 酒驾 §5.1）

| # | 用例 | 方法 | 证据 | 结果 |
|:---|:---|:---|:---|:---|
| T1 | 酒驾标志 `false→true` 仅触发一次转场 | 单元 `isDrunkDrivingTriggered` | `tests/unit/drunkDrivingTransition.test.ts` | ✅ |
| T2 | 转场渲染醉驾报告卡片（128mg/100ml、危险驾驶罪、调查通知） | 单元 `renderToStaticMarkup` | 同上 + `src/presentation/DrunkDrivingTransition.tsx` L36-43 | ✅ |
| T3 | 转场可访问性结构（role=alertdialog / aria-live=assertive / aria-modal） | 单元断言 | 同上 | ✅ |
| T4 | App 在 `drunkDriving` 首置位挂载转场一次 | 集成（CP4-4 选 B 触发判定） | `tests/integration/p1_polish.test.ts` P1-1 段 | ✅ |
| T5 | 切黑转场视觉（中性近黑 `#0E0F12` + 淡入）实现 | 读码 `presentation.css` L531-542 | 代码审阅 | ✅ |
| T6 | **警笛音效触发** | 读码 `DrunkDrivingTransition.tsx` L51-54 `playSiren()` | **no-op 占位，音频层未建（TODO audio）** | ⚠️ 已知风险 R1 |

### 1.2 阶段反馈（P1-3 §5.2）

| # | 用例 | 方法 | 证据 | 结果 |
|:---|:---|:---|:---|:---|
| T7 | `selectStageMonologueTier` 取"min ≤ 廉洁值"最高档 | 单元（CP2-1 clean55/flawed45；CP2-6 clean50/flawed30） | `tests/unit/stageMonologue.test.ts` | ✅ |
| T8 | StageMonologue 渲染 `role=note` / `aria-label="阶段内心独白"` / `data-tier` | 单元 + 集成 | 同上 + `tests/integration/p1_3_stageMonologue.test.ts` | ✅ |
| T9 | 四锚点（CP2-1/CP2-6/CP3-4/CP5-1）按当前廉洁值投影，文案与 content 一致 | 集成全 A→全 clean | `tests/integration/p1_3_stageMonologue.test.ts` + `p1_polish` | ✅ |
| T10 | 独白中性不染色（无档位语义色、不剧透） | 读码 `StageMonologue.tsx` + `presentation.css` `.stage-monologue` | 代码审阅 | ✅ |
| T11 | 无 stageMonologue 的 CP（如 CP2-2）不投影独白 | 集成断言 undefined | `stageMonologue.test.ts` / `p1_3_stageMonologue.test.ts` | ✅ |

### 1.3 结局反馈（P1-2 §5.3 四板块）

| # | 用例 | 方法 | 证据 | 结果 |
|:---|:---|:---|:---|:---|
| T12 | 风险曲线数据（起点 60、长度≥2、终点=最终廉洁值） | 集成 `buildEndingSummary` | `tests/integration/p1_polish.test.ts` | ✅ |
| T13 | 因果链回溯（flagged 关键选择→标志） | 集成（CP4-3 gambling） | 同上 | ✅ |
| T14 | 党纪法规对照（regulationRefs 聚合 + 条目解析） | 集成（R-DS-103） | 同上 | ✅ |
| T15 | 反思与重来文案（数据驱动、非空） | 集成 | 同上 | ✅ |
| T16 | EndingView 四板块容器均渲染（risk/causality/regulation/reflection） | 集成 `renderToStaticMarkup` | 同上 | ✅ |

### 1.4 结局渲染 E1–E6 + revealType

| # | 用例 | 方法 | 证据 | 结果 |
|:---|:---|:---|:---|:---|
| T17 | 六梯度判定边界（E1:80 / E2:60 / E3:40 / E4:25 / E5:10 / E6:9,0） | 单元边界值 | `tests/unit/endingJudge.test.ts` | ✅ |
| T18 | 真实内容路径覆盖 E1–E6（P1–P8） | 集成 deriveState + judgeEnding | 同上（P1 全 A→E1；P2→E2；P3→E3；P7 串供→E4；P4/P5→E5；P6 酒驾→E6） | ✅ |
| T19 | 酒驾一票否决（integrity=100 仍 E6） | 单元 + 集成 | 同上 L108-122 + `p1_polish` | ✅ |
| T20 | EndingView 渲染 E1/E5/E6（数据驱动，四板块同构） | 集成 | `s4_ending.test.ts` / `p1_polish.test.ts` | ✅ |
| T21 | **revealType 默认 false**：默认不挂 `.reveal-type`、不染色 | 集成断言 `not contain 'reveal-type'` | `s4_ending.test.ts` L101-112 + `p1_polish.test.ts` L105-106 | ✅ |
| T22 | revealType=true 时挂 `.reveal-type` 并按 data-type 着色（开关能力接通） | 集成 | `s4_ending.test.ts` L114-123 | ✅ |
| T23 | App 默认 `revealType=false`（仅 `?reveal=type` 开启） | 读码 `App.tsx` L43-45 | 代码审阅 | ✅ |

### 1.5 可访问性

| # | 用例 | 方法 | 证据 | 结果 |
|:---|:---|:---|:---|:---|
| T24 | StageMonologue `aside[role=note][aria-label]` + `data-tier` 仅透出供调试/AT | 单元 + 集成 | `StageMonologue.tsx` L18 + `presentation.css` 不按 tier 着色 | ✅ |
| T25 | OptionCard 对比度 WCAG AA：默认文字 `#1A1A1A` on `#FFFFFF` ≈ **17.4:1** | 令牌对比度计算 | `tokens.css` L14/L19；`presentation.css` `.option-card` | ✅ |
| T26 | 独白文字 `#4A4A4A` on `#F2EFE8` ≈ **7.7:1** | 令牌对比度计算 | `tokens.css` L16/L21 | ✅ |
| T27 | 锁卡文字 `#757575` on `#ECECEC` ≈ **3.9:1**（< 4.5:1 小字阈值） | 令牌对比度计算 | `tokens.css` L52-54；`presentation.css` `.option-card[data-locked]` | ⚠️ 已知风险 R2 |
| T28 | OptionCard 键盘可达（aria-disabled + pointer-events:none 保留 Tab 聚焦） | 读码 | `OptionCard.tsx` L42 + `presentation.css` L215-222 | ✅ |
| T29 | DrunkDrivingTransition 焦点管理（激活自动聚焦关闭按钮）+ Esc 关闭 | 读码 | `DrunkDrivingTransition.tsx` L70-91 | ✅ |
| T30 | App 外壳 `<main>` / `aria-live` / skip-link（round-1 发现 B / P2-5） | 读码 `App.tsx` | **仍缺失** | ⚠️ 已知风险 R3（沿用 round-1） |

### 1.6 P2-2 裁定回归

| # | 用例 | 方法 | 证据 | 结果 |
|:---|:---|:---|:---|:---|
| T31 | 设计 `警示教育互动游戏-设计方案-v1.2.md` §4.1 E4 行已删"公车标志"（现为"或有收受严重标志"） | 读码 L698 | grep 证据 | ✅ |
| T32 | 设计 `美术圣经-v1.0.md` §4.1 E4 行无"公车标志"措辞 | 读码（仅色彩表 E4 行） | grep 证据 | ✅ |
| T33 | `state.ts` / `FlagKey` 无公车真实标志（6 真实 + receivedSevere 派生） | 读码 `types.ts` L22-28 / `state.ts` | 代码审阅 | ✅ |
| T34 | 生产 content `chapter2.json`（CP2-6 公车）**无 setFlags**，公车仅由 integrity 惩罚承载 | grep `setFlags` 于 content | grep 证据（无匹配） | ✅ |
| T35 | decor-only 标志（跑官/利益输送/公车）不进真实标志、仅叙事标签 | 读码 `设计方案-v1.2.md` §3.0.4 + `美术圣经` §395 | 设计比对 | ✅ |
| T36 | **残留**：`真实案例素材-定稿.md` L122 仍写"或有收受严重/公车标志" | grep | 文案层残留（非 §4.1 矩阵） | ⚠️ 已知风险 R4（P3） |

---

## 2. 执行证据（Deliverable 2）

| 项目 | 命令 | 结果 |
|:---|:---|:---|
| 类型检查 | `npm run typecheck` | **0 错误**（tsc --noEmit 通过） |
| 单元/集成测试 | `npm run test` | **206 passed / 206**，18 文件，0 失败，0 flaky |
| 无死局穷举 | `noDeadEnd.test.ts` | 59,049 状态 × 第4章 5 选择点 = 295,245 次判定，0 死局；a/d 一致性 0 反例 |
| 状态结算 | `state.test.ts` | 59,049 状态全结算无 ConvergenceError；spike 修复#2 防回归通过 |
| 预览可达性 | `curl http://localhost:4188/` | **HTTP 200**（本次会话由 QA 启动 `npm run preview -- --port 4188` 后可达；基线声称可达，验证成立） |

> 注：sandbox 禁写 `dist/`，故未重跑 `npm run build`；正确性以 typecheck + test 为准，`dist/` 既有产物（index.html + assets）经 preview 验证可正常服务。

---

## 3. 结论（详见 `playtest-round2-report.md`）

- **质量门判定：PASS（附已知风险 R1–R4）**——无阻塞性/关键性缺陷；P1 全落地且测试全绿，P2-2 裁定在设计与代码双层收口。
- 已知风险：R1 警笛音效未实现（音频层待建）、R2 锁卡对比度 ~3.9:1 临界、R3 App 外壳可访问性（round-1 沿用）、R4 案例素材文档 L122 残留"公车"措辞。均无阻塞性，建议跟踪。
