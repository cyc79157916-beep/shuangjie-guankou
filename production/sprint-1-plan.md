# Sprint 1 计划 · 《双节·关口》全量 Build

> **Sprint**：S1（第 1-2 周）
> **日期**：2026-07-20 ~ 2026-08-01（10 个工作日）
> **团队**：1 主程 + 1 全栈（并行）
> **编制**：程基岩（Cheng Jiyan）

---

## 1. Sprint 目标

> **引擎核心从 spike 升级为生产级（StateStore / RuleEngine / Loader），测试框架就位，EndingJudge + StoryRunner 可用，第 1/2/4 章内容迁移并通过全量验证——Sprint 结束时 `npm run test` 全绿、spike 穷举 59,049 状态在新引擎下 0 死局。**

一句话：**spike 跑通的东西，在生产代码里重新跑通，且被测试锁住。**

---

## 2. 包含的 Story 列表（从 Epic 中选取 P0）

| Story | Epic | 描述 | SP | 负责人 | 依赖 |
|:---|:---:|:---|:---:|:---:|:---|
| S1.1 | E1 | 项目脚手架初始化（Vite+React+TS+Vitest） | 2 | 主程 | — |
| S1.2 | E1 | 类型定义迁移与完善 | 1 | 主程 | S1.1 |
| S1.3 | E1 | StateStore 生产级实现（含收敛断言） | 3 | 主程 | S1.2 |
| S1.4 | E1 | RuleEngine 生产级实现 | 2 | 主程 | S1.3 |
| S1.5 | E1 | 内容 Loader 生产级实现（ajv v8 锁定） | 2 | 主程 | S1.2 |
| S2.3 | E2 | 结局判定 EndingJudge（E1-E6） | 3 | 全栈 | S1.3 |
| S3.4 | E3 | 第1/2/4章内容迁移至生产目录 | 1 | 全栈 | S1.5¹ |
| S7.1 | E7 | 测试框架脚手架² | 2 | 全栈 | S1.1 |
| S7.6 | E7 | 依赖固化与 ajv 版本锁定 | 0.5 | 全栈 | S1.1 |
| S7.2a | E7 | 引擎核心单元测试（state + ruleEngine 部分）³ | 2 | 全栈 | S1.3, S1.4 |

> **Sprint 1 总 SP**：18.5 SP / 20 人天可用（2 人 × 10 天），余量 1.5 天留给联调与 buffer。
>
> ¹ S3.4 与 S1.5 可并行：S3.4 迁移 JSON 文件，S1.5 更新 loader 路径，两者约定好路径规范即可。
>
> ² S7.1 已在本任务（Task #2）中交付脚手架，Sprint 1 中全栈负责集成与验证。
>
> ³ S7.2 拆分：Sprint 1 做 state + ruleEngine 单测（2d），endingJudge/loader 单测留 Sprint 2。

---

## 3. 关键节点计划

### Week 1（07-20 ~ 07-24）

| 日期 | 主程 | 全栈 |
|:---|:---|:---|
| **D1** (07-20) | S1.1 脚手架初始化：Vite + React + TS + Vitest；目录结构；package.json scripts | S7.6 依赖固化：锁定 ajv v8 + 全部 devDeps；S7.1 集成已有测试脚手架到新项目 |
| **D2** (07-21) | S1.1 完成：`npm run dev` 可启动；`npm run typecheck` 0 错误 | S7.1 完成：验证 `npm run test` 可跑；helpers 可导入；示例测试通过 |
| **D3** (07-22) | S1.2 类型定义迁移：types.ts → src/core/types.ts；补充 Ending/Summary/Save 类型 | S3.4 内容迁移：chapter1/2/4.json + rules.json → content/chapters/ + content/rules.json |
| **D4** (07-23) | S1.3 StateStore 开始：createInitialState / clampIntegrity / computeRaw 迁移 | S7.2a 开始：state 单测框架（初始状态 / apply 不可变 / 廉洁值截断） |
| **D5** (07-24) | S1.3 StateStore 继续：**deriveState 收敛断言**（spike 风险#2）；cleanLine 含 !humanDebt（spike 修复#2） | S7.2a 继续：派生变量单测（humanDebt / qianfangTriggered / deepFallCount / cleanLine） |

**Week 1 里程碑**：脚手架就位 + 类型完整 + StateStore 生产级 + 内容迁移 + state 单测初版

### Week 2（07-27 ~ 07-31）

| 日期 | 主程 | 全栈 |
|:---|:---|:---|
| **D6** (07-27) | S1.4 RuleEngine：a/b/c/d 谓词 / isOptionAvailable / getAvailableOptions 迁移 | S7.2a 完成：ruleEngine 单测（a/b/c/d 谓词 / 可用性 / 变体切换 / a-d 一致性防回归） |
| **D7** (07-28) | S1.4 完成 + S1.5 Loader 开始：ajv v8 API / Schema 校验 / 不变量校验 | S2.3 EndingJudge 开始：一票否决 → 标志惩罚 → 廉洁值分段 → E1-E6 |
| **D8** (07-29) | S1.5 Loader 完成：加载全 5 章路径配置 + 不变量 CI 闸门 | S2.3 EndingJudge 继续：6 结局边界单测 + P1-P9 路径覆盖 |
| **D9** (07-30) | **联调**：Loader 加载迁移后内容 → StateStore → RuleEngine 全链路跑通 | S2.3 EndingJudge 完成 + 集成测试：全量穷举验证在新引擎下跑通 |
| **D10** (07-31) | **Sprint Review 准备**：跑全量测试套件；确认 59,049 状态 0 死局 | **Sprint Review 准备**：覆盖率报告；spike 4 风险缓解状态确认 |

**Week 2 里程碑**：E1 全部完成 + EndingJudge 可用 + 全量测试绿 + 穷举验证通过

---

## 4. Definition of Done

### 4.1 Sprint 级 DoD

- [ ] `npm run typecheck` 0 错误
- [ ] `npm run test` 全绿（单元 + 集成 + 穷举验证）
- [ ] `npm run build` 产出可用的 dist/
- [ ] spike 59,049 状态在新引擎下穷举验证 0 死局
- [ ] spike 风险#2（收敛断言）已实现并有测试
- [ ] spike 风险#3（ajv 版本锁定）已实现，package-lock.json 入库
- [ ] spike 修复#2（cleanLine 含 !humanDebt）有防回归测试
- [ ] 代码经 code review（主程 ↔ 全栈交叉审）
- [ ] 无 P0/P1 缺陷遗留

### 4.2 Story 级 DoD（每个 Story 须满足）

- [ ] 验收标准逐条确认
- [ ] 单元测试覆盖（先写测试，验证驱动开发）
- [ ] 无 console.log / TODO / FIXME 残留
- [ ] TypeScript strict 模式下 0 错误
- [ ] 代码经至少 1 人 review

---

## 5. 风险与缓解

| 风险 | 等级 | 影响 | 缓解措施 |
|:---|:---:|:---|:---|
| S1.3 StateStore 收敛断言可能在边缘 case 触发（变体切换循环依赖） | ★★ | 阻塞 S1.4/S2.1/S2.3 | D4-5 优先验证收敛性；若发现不收敛 case，立即分析是内容问题还是算法问题；spike 已验证 4 趟收敛，风险低 |
| S1.5 Loader ajv v8 API 再出问题 | ★ | 阻塞内容加载 | spike 已修复此 bug（validate(data) 返回 boolean）；S7.6 锁定版本；S7.2a 单测覆盖 Schema 校验路径 |
| 全栈对 spike 代码不熟悉 | ★★ | S2.3/S7.2a 进度风险 | D1-2 先通读 spike 全部源码（types/state/ruleEngine/validate）；主程做代码导览；spike 代码有完整 JSDoc |
| S3.4 内容迁移路径不一致导致 Loader 找不到文件 | ★ | 阻塞联调 | D3 主程与全栈约定路径规范（content/chapters/chapter{N}.json + content/rules.json）；Loader 配置集中管理 |
| 内容 JSON 手工迁移引入数据错误 | ★ | 穷举验证假阴性/假阳性 | S3.4 迁移后立即跑 Schema + 不变量校验 + 穷举验证；与 spike 输出对比（59,049 状态结果一致） |
| Sprint 容量估算偏乐观（18.5 SP / 20 人天） | ★ | Sprint 末延期 | 1.5 天 buffer；若 D5 StateStore 未完成，优先保 S1.3 + S7.2a，S1.5 可延至 Sprint 2 初 |

---

## 6. Sprint 1 完成后的状态

Sprint 1 结束时，项目应处于以下状态：

```
✅ 引擎核心层（src/core/）：types / state / ruleEngine / endingJudge — 生产级，有单测
✅ 内容加载层（src/content/）：loader — 生产级，Schema + 不变量校验
✅ 内容数据（content/chapters/）：第1/2/4章 + rules — 已迁移，校验通过
✅ 测试框架（tests/）：脚手架 + state/ruleEngine 单测 + 穷举验证 — 全绿
✅ 依赖固化：ajv v8 锁定，package-lock.json 入库
⬜ 叙事系统：StoryRunner — 未开始（Sprint 2）
⬜ 内容生产：第3/5章 — 未开始（Sprint 2）
⬜ UI 层 — 未开始（Sprint 3）
⬜ 存档/总结/部署 — 未开始（Sprint 3-4）
```

**Sprint 2 预览**：S2.1 StoryRunner + S2.2 谓词引擎 + S3.2 第3章 + S3.3 第5章 + S7.2b 单测补全（endingJudge/loader）+ S7.3 穷举升级（全5章 + CP5-4 presentIf）

---

> **文档结束** — Sprint 1 目标：spike 跑通的东西在生产代码里重新跑通，且被测试锁住。18.5 SP / 20 人天，余量 1.5 天 buffer。
