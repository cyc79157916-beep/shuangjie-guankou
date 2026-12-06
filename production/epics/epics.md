# Epic / Story 拆分 · 《双节·关口》全量 8 周 Build

> **文档版本**：v1.0
> **编制**：程基岩（Cheng Jiyan）· 技术负责人
> **日期**：2026-07-19
> **关联**：`MVP技术方案-v1.2.md` §4（初步规划）；`spike-验证报告.md`（spike 发现与风险）；`ADR-锁定状态机.md`（技术决策）
> **范围**：8 周全量 build（第一期·文本互动版 MVP），8 个 Epic、33 个 Story
> **约定**：`E`=Epic，`S`=Story；SP=Story Points（1SP≈1 人天）；P0=必须做/阻塞关键路径，P1=应做/可延后一 Sprint，P2=锦上添花

---

## Spike 发现承接说明

本拆分直接承接 spike 验证报告的 4 个新风险与 2 个已修复 bug，确保每项均有对应 Story：

| Spike 风险/Bug | 等级 | 对应 Story | 缓解措施 |
|:---|:---:|:---|:---|
| CP5-4 presentIf 未穷举 | ★★ | S3.3（第5章建模）、S7.3（穷举升级） | 补建第3/5章内容后重新穷举，覆盖 CP5-4 presentIf 钱芳线触发/未触发两路径 |
| 定点迭代收敛性 | ★ | S1.3（StateStore 生产级） | deriveState 加收敛断言：若 4 趟内不收敛则抛错，防静默漂移 |
| ajv 版本兼容 | ★ | S1.5（Loader 生产级）、S7.6（依赖固化） | 锁定 ajv v8，CI 中固化版本，集成测试覆盖 Schema 校验路径 |
| 内容编辑不变量保障 | ★★ | S7.4（pre-commit hook） | checkContentInvariants 纳入 pre-commit，内容变更时自动跑不变量 |
| ajv v8 API 不匹配（已修复） | — | S1.5、S7.2 | 迁移修复后的 API 用法，单测覆盖 validate(data) 返回值 |
| cleanLine 定义收紧（已修复） | — | S7.2 | 单测断言 cleanLine=true ⇒ humanDebt=false，防回归 |

---

## Epic 总览

| Epic | 名称 | Story 数 | 总 SP | Sprint 覆盖 | 关键路径 |
|:---:|:---|:---:|:---:|:---|:---:|
| E1 | 引擎核心升级（spike→生产） | 5 | 12 | S1 | ✅ |
| E2 | 叙事系统 | 4 | 11 | S1-S2 | ✅ |
| E3 | 内容生产 | 5 | 13 | S2-S4 | ✅ |
| E4 | UI 层（React） | 4 | 10 | S3-S4 | ✅ |
| E5 | 存档与进度 | 3 | 5 | S3 | |
| E6 | 警示总结界面 | 4 | 9 | S4 | |
| E7 | 质量保障 | 6 | 11 | S1-S4（贯穿） | |
| E8 | 部署 | 3 | 4 | S4 | |
| **合计** | | **34** | **75** | 8 周 | |

> 总 75 SP ≈ 55 人天（MVP 技术方案估算）+ 20 人天（spike 承接 + 测试基建 + 部署细化），2 人并行可压缩至 8 周。

---

## E1 · 引擎核心升级（spike → 生产级）

**目标**：将 `src/spike/` 的 types.ts / state.ts / ruleEngine.ts / loader.ts 迁移至 `src/core/` + `src/content/`，升级为生产级（错误处理、收敛断言、类型安全、ajv 锁定）。

| Story | 描述 | AC | Depends on | SP | 优先级 |
|:---|:---|:---|:---:|:---:|:---:|
| **S1.1** 项目脚手架初始化 | 初始化 Vite + React + TypeScript + Vitest 项目；配置 tsconfig（strict）；建立 `src/core/`、`src/content/`、`src/presentation/`、`src/persistence/` 目录结构；根 package.json 含 lint/typecheck/test/build scripts | `npm run dev` 可启动空白页；`npm run typecheck` 0 错误；`npm run test` 可跑空套件；目录结构与 MVP 技术方案 §3.2 一致 | — | 2 | P0 |
| **S1.2** 类型定义迁移与完善 | 将 spike `types.ts` 迁移至 `src/core/types.ts`；补充 EndingJudge / SummaryBuilder / SaveState 相关类型；导出完整类型 | `tsc --noEmit` 通过；types.ts 覆盖 GameState / Option / ChoicePoint / ChapterContent / RuleDef / EndingDef / SummaryData / SaveState；JSDoc 完整 | S1.1 | 1 | P0 |
| **S1.3** StateStore 生产级实现 | 迁移 spike `state.ts` 至 `src/core/state.ts`；**加定点迭代收敛断言**（spike 风险#2）：若 4 趟内不收敛则抛 `ConvergenceError`；`applyChoice` 不可变；廉洁值 [0,100] 截断；派生变量结算（humanDebt / qianfangTriggered / deepFallCount / receivedCount / receivedSevere / cleanLine） | createInitialState 返回廉洁值 60 + 全 false flags；applyChoice 返回新状态不修改旧值；deriveState 4 趟内收敛或抛 ConvergenceError；cleanLine 定义含 `!humanDebt`（spike 修复#2 防回归）；单测覆盖每条派生变量 | S1.2 | 3 | P0 |
| **S1.4** RuleEngine 生产级实现 | 迁移 spike `ruleEngine.ts` 至 `src/core/ruleEngine.ts`；a/b/c/d 四类谓词纯函数；isOptionAvailable / getAvailableOptions / shouldInjectNested | a/b/c/d 谓词单测全过；isOptionAvailable 中 alwaysAvailable 优先级最高；仅规则 c 实际置灰；getAvailableOptions 含变体切换；无顺序依赖 | S1.3 | 2 | P0 |
| **S1.5** 内容 Loader 生产级实现 | 迁移 spike `loader.ts` 至 `src/content/loader.ts`；ajv v8 API（spike 修复#1 防回归）；加载全 5 章 + rules + regulations + sideLines；Schema 校验 + 不变量校验（CI 闸门） | 加载 content/v1.2/* + content/chapters/* 全部文件；Schema 校验失败抛含 instancePath 的错误；checkContentInvariants 返回 violations[]；ajv 版本锁定 v8（package.json 锁定） | S1.2 | 2 | P0 |

---

## E2 · 叙事系统

**目标**：实现 StoryRunner（章节遍历/跳过/路径分流/嵌套/变体）、谓词引擎（skipIf/presentIf/branch）、结局判定（E1-E6）、即时/阶段反馈。

| Story | 描述 | AC | Depends on | SP | 优先级 |
|:---|:---|:---|:---:|:---:|:---:|
| **S2.1** StoryRunner 生产级实现 | 迁移 spike `storyRunner.ts` 至 `src/core/storyRunner.ts`；实现 skipIf（CP5-2 无收受跳过 +3）、presentIf（CP5-4 未触发不出现）、branch（CP5-1 A/B 分流）、规则 a 嵌套注入、规则 b/d 变体切换 | 5 章顺序正确；CP5-2 receivedCount==0 时跳过并 +3；CP5-4 qianfangTriggered==false 时不出现；CP5-1 按 integrity>=50 && noFlags 分流；规则 a 在 humanDebt 且选 B/C 后注入 nested；规则 b/d 变体切换正确；集成测试覆盖每条路径 | S1.4 | 4 | P0 |
| **S2.2** 谓词引擎 | 实现谓词注册表与运行时求值：skipIf / presentIf / branch 引用引擎内置纯函数谓词（by id），不在内容层写任意表达式 | 谓词注册表含 receivedCount==0 / qianfangTriggered / integrity>=50&&noFlags 等；内容层 only 引用 id；未注册谓词 id 在 loader 校验时抛错；单测覆盖每个谓词 | S1.5 | 2 | P0 |
| **S2.3** 结局判定 EndingJudge | 实现 `src/core/endingJudge.ts`：酒驾一票否决→标志惩罚与下限→廉洁值分段→E1-E6 | 酒驾(drunkDriving)→强制 E6；赌博/串供/泄密/作风/收受严重/对抗审查各自下限锁定；廉洁值分段 E1(≥80)/E2(60-79)/E3(40-59)/E4(25-39)/E5(10-24)/E6(<10)；单测覆盖 P1-P9 全部 9 条路径 + 6 结局边界 | S1.3 | 3 | P0 |
| **S2.4** 即时/阶段反馈系统 | 实现即时反馈（选项后文本）与阶段反馈（4 次内心独白，按时锚点触发）；数据来自 ui-copy.json | 每个选项后显示即时反馈文本；4 次阶段独白在指定章节/选择点后触发；文本来自 content 层纯数据；单测覆盖触发时机 | S2.1 | 2 | P1 |

---

## E3 · 内容生产

**目标**：补建第3/5章内容 JSON（spike 缺失），迁移第1/2/4章，定义结局 E1-E6，全部通过 Schema + 不变量校验。

| Story | 描述 | AC | Depends on | SP | 优先级 |
|:---|:---|:---|:---:|:---:|:---:|
| **S3.1** 内容 Schema 补全 | 新建 `content/schema/ending.schema.json`（结局定义结构）；完善 `content/schema/rule.schema.json`（规则表结构，含谓词 id 约束）；确保所有 Schema 与 spike 已有 chapter.schema.json 风格一致 | ending.schema.json 覆盖 E1-E6 的判定条件/总结文本/法规引用；rule.schema.json 约束 when 为合法谓词 id；ajv 校验全部通过 | S1.5 | 1 | P0 |
| **S3.2** 第3章内容建模 | 编写 `content/chapters/chapter3.json`：CP3-1~CP3-4，含 CP3-3 钱芳线触发点（选 B/C → qianfangTriggered=true） | 4 个选择点，每点 ≥3 选项；CP3-3 B/C 触发 qianfangTriggered；通过 chapter.schema.json 校验；通过不变量校验（≥2 可用）；与设计 GDD 逐项核对一致 | S3.1 | 3 | P0 |
| **S3.3** 第5章内容建模 | 编写 `content/chapters/chapter5.json`：CP5-1~CP5-5，含路径分流（CP5-1 branch）、整节跳过（CP5-2 skipIf）、整节不出现（CP5-4 presentIf）、结局判定锚点 | 5 个选择点；CP5-1 含 branch A/B；CP5-2 含 skipIf receivedCount==0；CP5-4 含 presentIf qianfangTriggered；通过 Schema + 不变量校验；**spike 风险#1：补建后 CP5-4 presentIf 可穷举** | S3.1, S2.2 | 4 | P0 |
| **S3.4** 第1/2/4章内容迁移 | 将 spike `src/spike/content/chapter1/2/4.json` + `rules.json` 迁移至 `content/chapters/` + `content/rules.json`；统一路径规范 | 5 章内容全部在 content/chapters/ 下；rules.json 在 content/ 下；loader 从新路径加载成功；全量 Schema + 不变量校验通过 | S1.5 | 1 | P0 |
| **S3.5** 结局定义与警示总结文本 | 编写 `content/endings.json`：E1-E6 判定条件、结局标题、总结文本、法规引用、相似案例引用 | 6 个结局定义，每个含判定段/标题/总结/法规引用；通过 ending.schema.json 校验；与 EndingJudge 逻辑一致；E6 含酒驾一票否决说明 | S3.1, S2.3 | 4 | P0 |

---

## E4 · UI 层（React）

**目标**：实现文本叙事界面、选项交互、锁定状态 UI 反馈、章节切换动效。表现层不持有游戏状态（MVP 技术方案 §3.1 边界）。

| Story | 描述 | AC | Depends on | SP | 优先级 |
|:---|:---|:---|:---:|:---:|:---:|
| **S4.1** 文本叙事界面 SceneView | 实现 `src/presentation/SceneView.tsx`：渲染旁白/对话/NPC 微表情/心理独白；接收 StoryRunner.render() 输出（只读） | 正确渲染 narration 文本；支持多段文本分段显示；即时反馈在选项后追加显示；组件不持有 GameState（纯 props 驱动）；信创浏览器下中文渲染正常 | S2.1 | 3 | P0 |
| **S4.2** 选项卡片 OptionCard + 锁定表现 | 实现 `src/presentation/OptionCard.tsx`：A/B/C 三档视觉区分（green/yellow/orange）；被锁选项灰色+锁图标+"此刻已无法回头"小字 0.3s 淡入；alwaysAvailable 恒可点 | 可用选项正常高亮；被锁选项灰色 + 锁图标 + 小字提示；点击派发 onChoose(optId)；alwaysAvailable 选项在规则 c 激活时仍可点；信创浏览器下动效降级正常（无动画也能用） | S4.1 | 3 | P0 |
| **S4.3** 章节切换动效与过渡 | 实现 `src/presentation/ChapterTransition.tsx`：章节标题淡入/淡出；时间线锚点显示 | 章节切换有 0.5s 过渡；显示当前章节标题与时间锚点（节前/中秋/国庆前夜/国庆/终局）；prefers-reduced-motion 时跳过动画 | S4.1 | 2 | P1 |
| **S4.4** 状态反馈 UI | 实现 `src/presentation/StateFeedback.tsx`：廉洁值变化提示（方向暗示，不显示具体数值）；阶段内心独白弹层 | 廉洁值变化显示"↑"/"↓"方向暗示（不显示具体值，设计要求玩家不可见）；4 次阶段独白按时触发弹层；弹层可关闭 | S4.1, S2.4 | 2 | P1 |

---

## E5 · 存档与进度

**目标**：localStorage 存档/读档、章节跳转、重玩引导。

| Story | 描述 | AC | Depends on | SP | 优先级 |
|:---|:---|:---|:---:|:---:|:---:|
| **S5.1** 本地存档/读档 | 实现 `src/persistence/save.ts`：localStorage 序列化/反序列化 GameState + choices；自动存档（每次选择后）；刷新/重开可续；"重新开始"清空 | localStorage key 规范化（含版本号）；存档含 GameState + choices + timestamp；读档时 Schema 校验状态结构；"重新开始"清空 localStorage；存档损坏时降级为新游戏而非崩溃 | S2.1 | 2 | P0 |
| **S5.2** 进度时间线与章节导航 | 实现 `src/presentation/ProgressView.tsx`：显示当前章节/时间线锚点/已完成选择点数/总选择点数 | 显示"第 X 章 · 阶段名"；显示进度条（已完成/总数）；结局后显示"重玩"入口；不泄露未到达章节的内容 | S5.1 | 1 | P1 |
| **S5.3** 多结局解锁追踪 | 追踪已达成结局（E1-E6），在重玩入口展示已解锁/未解锁 | localStorage 记录已达成结局 id 集合；重玩入口显示 6 格解锁状态；未解锁显示"???"；不泄露结局内容 | S5.1, S2.3 | 2 | P1 |

---

## E6 · 警示总结界面

**目标**：结局后展示完整警示总结——结局回顾、关键选择回顾、支线回顾、法规引用、反思提示。

| Story | 描述 | AC | Depends on | SP | 优先级 |
|:---|:---|:---|:---:|:---:|:---:|
| **S6.1** SummaryBuilder 引擎 | 实现 `src/core/summary.ts`：汇总结局 + 全部 ~24 选择点记录 + 廉洁值轨迹 + 支线状态 + 法规引用列表 | 输出 SummaryData 含 endingId / choicesReview / integrityTrace / sideLineStatus / regulationRefs；每条选择点含 CP id / 选项 id / 选项文本 / 廉洁值变化方向 / 法规引用；支线状态从 GameState 推导（未触发/苗头/深陷） | S2.3 | 3 | P0 |
| **S6.2** 结局回顾与关键选择回顾 UI | 实现 `src/presentation/SummaryView.tsx` 结局回顾 + 选择回顾部分 | 显示结局标题与总结文本；显示全部选择点按章节分组（选中选项高亮 + 廉洁值变化方向）；因果链回溯（关键转折点标注）；法规引用可点击展开 | S6.1, S4.1 | 2 | P0 |
| **S6.3** 支线回顾与法规引用展示 | 实现 SummaryView 支线回顾 + 法规对照部分 | 5 条支线（张伟/刘总/妻子/老领导/钱芳）各显示状态（未触发/苗头/深陷）+ reviewTitle + 三级呼应锚点；法规引用从 regulations.json 展示名称/条款/适用结局；相似案例引用展示（如有） | S6.1 | 2 | P0 |
| **S6.4** 反思提示与"如果重来" | 实现反思提示文本 + "如果重来"重玩引导 | 根据结局显示针对性反思提示（E6 比 E1 更严厉）；"如果重来"按钮跳转重玩入口；提示文本来自 content 层（AI 不生成）；显示"关键转折点"（若在 CP X 选了 Y，结局可能不同） | S6.2 | 2 | P1 |

---

## E7 · 质量保障

**目标**：测试框架（已在 Sprint 1 搭建脚手架）、穷举验证升级、CI 闸门、pre-commit hook、覆盖率度量、依赖固化。**贯穿全 4 个 Sprint。**

| Story | 描述 | AC | Depends on | SP | 优先级 |
|:---|:---|:---|:---:|:---:|:---:|
| **S7.1** 测试框架脚手架 | 搭建 Vitest 测试框架：目录结构（unit/integration/e2e/fixtures/helpers）、测试工具（stateEnumerator / invariantChecker / schemaValidator）、CI 集成方案、pre-commit hook 方案、至少一个示例测试（从 spike validate.ts 移植） | `npm run test` 可跑；`npm run test:unit` / `test:integration` 分离；helpers 可被测试复用；示例测试覆盖 a/b/c/d 规则 + 无死局 + a/d 一致性；**已在本任务交付** | S1.1 | 2 | P0 |
| **S7.2** 引擎核心单元测试 | 编写 state.ts / ruleEngine.ts / endingJudge.ts / loader.ts 单元测试；**含 spike 修复#2 防回归测试** | state: 初始状态/apply 不可变/廉洁值截断/派生变量(cleanLine 含 !humanDebt)/收敛断言；ruleEngine: a/b/c/d 谓词/可用性/变体切换；endingJudge: 6 结局边界 + 9 路径 + 一票否决；loader: Schema 校验 + 不变量校验 | S1.3, S1.4, S1.5, S2.3 | 3 | P0 |
| **S7.3** 穷举验证升级 | 将 spike validate.ts 的穷举从第1/2章×第4章（59,049 状态）扩展至全 5 章；**spike 风险#1：CP5-4 presentIf 穷举** | 全 5 章穷举 0 死局；CP5-4 presentIf 在 qianfangTriggered=true/false 两路径下均验证（出现时 ≥2 选项 / 不出现时跳过正确）；CP5-2 skipIf 在 receivedCount==0/>0 两路径验证；穷举报告自动生成 | S3.4, S2.1 | 3 | P0 |
| **S7.4** pre-commit hook + 不变量闸门 | **spike 风险#4 缓解**：配置 husky + lint-staged，内容 JSON 变更时自动跑 checkContentInvariants + Schema 校验 | pre-commit 对 content/**/*.json 触发不变量校验；校验失败阻断提交；非内容文件变更不触发（避免误拦） | S1.5, S7.1 | 1 | P0 |
| **S7.5** 分支覆盖率度量 | 配置 Vitest 覆盖率 + 自定义内容节点覆盖探针（统计 tests 实际触发的 choicePoint/option/rule/ending） | 覆盖率报告含 lines/branches/functions；内容节点覆盖率 ≥95% 才允许合并（CI 门禁）；探针输出未覆盖的 CP/option/rule/ending 列表 | S7.2 | 2 | P1 |
| **S7.6** 依赖固化与 ajv 版本锁定 | **spike 风险#3 缓解**：锁定 ajv v8 + 全部依赖版本；package-lock.json 入库；CI 用 `npm ci` 安装 | ajv 锁定 v8（package.json + lock）；`npm ci` 可复现安装；CI 中 `npm audit` 无高危漏洞；依赖变更需 PR review | S1.1 | 0.5 | P0 |

---

## E8 · 部署

**目标**：信创/内网环境可部署、构建优化、离线可运行。

| Story | 描述 | AC | Depends on | SP | 优先级 |
|:---|:---|:---|:---:|:---:|:---:|
| **S8.1** 信创浏览器适配 | 在 360 信创版 / Chrome 内核 / 麒麟 / 统信 UOS 浏览器下测试文本版全功能 | 5 章可完整通关；选项交互/锁定表现/存档/读档/总结界面均正常；动效在低端设备降级正常；中文渲染无乱码 | S4.2, S5.1, S6.2 | 2 | P0 |
| **S8.2** 构建优化与环境配置 | Vite 生产构建配置：资源压缩、代码分割、环境变量（.env）、静态资源路径（相对路径适配内网） | `npm run build` 产出 dist/；dist/ 体积 < 2MB（文本版无重资产）；资源用相对路径（base: './'）；环境变量区分 dev/prod | S4.1 | 1 | P0 |
| **S8.3** 内网离线部署包 | 打包为可离线部署的静态资源包（无外部 CDN 依赖）；提供部署说明 | dist/ 无任何外部网络请求（字体/JS/CSS 全本地）；提供部署 README（nginx/静态服务器配置）；HTTPS 可配 | S8.2 | 1 | P0 |

---

## 排期甘特（4 Sprint × 2 周 = 8 周，2 人并行）

```
Sprint    S1(W1-2)    S2(W3-4)    S3(W5-6)    S4(W7-8)
E1  ████████████
E2  ████  ████████████
E3          ████  ████████████████
E4                  ████████████████
E5                      ████  ████
E6                          ████████████████
E7  ████  ████  ████  ████  (贯穿全程)
E8                                  ████  ████
```

**关键路径**：E1 → E2 → E3 → E4 → E6 → E8（叙事→内容→UI→总结→部署）
**并行路径**：E7（测试）贯穿全程；E5（存档）与 E4 并行

---

## 依赖关系图（关键链路）

```
S1.1 脚手架
 ├→ S1.2 类型定义
 │   ├→ S1.3 StateStore ──→ S1.4 RuleEngine ──→ S2.1 StoryRunner
 │   │     │                                        ├→ S4.1 SceneView ──→ S4.2 OptionCard
 │   │     └→ S2.3 EndingJudge ──→ S6.1 SummaryBuilder ──→ S6.2 SummaryView
 │   └→ S1.5 Loader
 │         ├→ S2.2 谓词引擎 ──→ S3.3 第5章建模
 │         ├→ S3.1 Schema补全 ──→ S3.2 第3章 / S3.5 结局定义
 │         └→ S3.4 内容迁移 ──→ S7.3 穷举升级
 │
 └→ S7.1 测试脚手架 ──→ S7.2 单元测试 ──→ S7.5 覆盖率
                       S7.4 pre-commit
                       S7.6 依赖固化
```

---

> **文档结束** — 8 Epic / 34 Story / 75 SP。每个 Story 的 AC 具体可测试，spike 4 风险 + 2 bug 均有对应 Story。Sprint 1 计划见 `sprint-1-plan.md`，测试框架脚手架见 `tests/`。
