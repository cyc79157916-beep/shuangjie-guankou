# 《双节·关口》Sprint 3 冲刺计划（v1.0 · 工程侧草案）

> **文档版本**：v1.0（Draft，供 team-lead 审定）
> **编制**：程基岩（Cheng Jiyan）· 游戏技术与引擎工程师
> **日期**：2026 年
> **任务**：S3.3 D1 对接对齐 + Sprint 3 冲刺计划
> **关联**：`UI渲染层接口-v1.0.md`（S3.2）；`OptionCard视觉规格-v1.0.md`（S3.1 美术终稿）；`MVP技术方案-v1.2.md` §4
> **范围**：Sprint 3（UI 层）的工程侧剩余工作与跨职能依赖；D1 对齐结论。

---

## 0. Sprint 目标

UI 层可运行：文本互动版渲染层（`App` / `ChapterView` / `OptionCard` / `EndingView`）落地；**D1（工程 ↔ 美术）契约对齐已完成**；可接入引擎（`src/spike`）走通「选择 → 推进 → 锁定表现」主链路。

---

## 1. D1 对接对齐结论（S3.3 第一部分）

已逐条对照美术 S3.1 终稿 `OptionCard视觉规格-v1.0.md`，确认工程侧 `UI渲染层接口-v1.0.md` 与其配对一致：

| 对齐项 | 工程侧（S3.2） | 美术侧（S3.1） | 结论 |
|:---|:---|:---|:---|
| Props 契约 | §4 字段表 | §7.1 `OptionCardProps` | 字段名/类型/必填/来源逐一一致，**免重映射** ✅ |
| 运行时三档区分 | §4 澄清（default=OFF） | §0/§1.4/§3/§9（`--option-reveal-type=OFF`） | 默认统一；区分色仅 EndingView/调试/可访问性（文策渊裁定 2026-07-20）✅ |
| `lockedReason` 文案 | §5.3 `LOCK_REASONS[c]` | §4.2/§4.3「退路已焊死，抽身之路关闭」 | 已对齐；tone 待党建部审批 ✅ |
| `locked` 拦截 `onSelect` | §4 交互约定 | §7.3 | 一致 ✅ |
| `alwaysAvailable` 互斥 + 保底角标 | §4 | §5 | 一致（品牌主色，不用三档色）✅ |
| `regulationRefs` tooltip | §4（可选） | §8（v1 轻量） | 一致 ✅ |
| 嵌套子选项渲染 | §3.2（ChapterView 映射 options） | §6（ChapterView 渲染，不入 OptionCardProps） | 一致 ✅ |

**非阻塞未决项**：
- 锁定文案 tone（「此刻已无法回头」「退路已焊死，抽身之路关闭」）待党建工作部审批（美术 §9 #3）。
- `regulationHints` v2（tooltip 列具体法规名）待 S3.3+ 扩约（美术 §8.2 / §9 #8）。

---

## 2. 剩余工程 Story（Sprint 3）

| Story | 内容 | 依赖 | 估（人天） |
|:---|:---|:---|---:|
| **S3.4** | 写组件骨架（`App` / `ChapterView` / `OptionCard` / `EndingView` + `renderAdapter` + `types`），仅类型与结构、无样式（采用 S3.2 §9 骨架） | team-lead 批准写文件 | 1 |
| **S3.5** | `OptionCard` 实现：结构 + CSS 令牌接线（`data-type`/`data-locked`/`data-always-available`），**默认 OFF 中性**；locked 置灰+锁图标+双层文案；alwaysAvailable 保底角标；`regulationRefs` tooltip | 美术 CSS 令牌（美术圣经 §2/§4） | 2 |
| **S3.6** | `ChapterView` 实现：`narration` + `isNestedStep` 提示 + 映射 `options`→`OptionCard` + 可选进度头 | S3.5 | 1.5 |
| **S3.7** | `App` 接线：实例化 `StoryRunner`（spike）+ loader 集成；`onChoose`→`choose`→`toFrameViewModel`→`setFrame`；`endingSummary` 分支暂留空（待 S4） | S3.4/5/6 | 1.5 |
| **S3.8** | 引擎晋升：`src/spike` → `src/core`（路径决策，仅改一行 import）；接入 CI / 构建 | S3.7 | 1 |
| **S3.9** | `EndingView`：stub 仅结构，数据待 S4 `EndingJudge` / `SummaryBuilder` | — | 0.5 |
| **S3.10** | 适配单测：`mapRenderView` / `mapOption` / `toFrameViewModel`（验证驱动，覆盖 locked/alwaysAvailable/嵌套） | S3.4 | 1 |

> 合计约 **9.5 人天**（工程侧，不含美术令牌交付与 S4 结局数据）。

---

## 3. 跨职能依赖

- **美术 CSS 令牌**（美术圣经 §2/§4）：S3.5 样式接线前置依赖。
- **党建工作部审批**（美术 §9 #2/#3/#4）：不阻塞 D1 与开发，但上线前需定 tone / 词（选项不标 ABC、锁卡文案、保底词）。
- **S4 结局数据**：S3.7 `endingSummary` 分支、S3.9 `EndingView` 数据来源；Sprint 3 仅 stub。
- **设计侧 `regulations.json`**：`regulationRefs` tooltip v2 增强依赖（S3.3+）。

---

## 4. 风险与缓解

| # | 风险 | 缓解 |
|:---|:---|:---|
| R1 | 引擎晋升 `src/spike`→`src/core` 改 import 路径 | S3.2 §7 已标注；S3.8 仅一处 import 改动，低风险 |
| R2 | `EndingView` 无数据（S4 未做） | Sprint 3 仅 stub；`App` 的 ending 分支暂留空，不阻断主链路 |
| R3 | `lockedReason` tone 待批 | 文案临时约定，集中管理于 `LOCK_REASONS`，审批后一行改 |
| R4 | 美术令牌交付节奏影响 S3.5 | S3.4/6/7/10 不依赖令牌，可先并行推进结构与逻辑 |

---

## 5. 建议下一步（交 team-lead 决策）

1. **批准 S3.4 写文件**：我按 S3.2 §9 骨架写入 `src/App.tsx` + `src/presentation/{ChapterView,OptionCard,EndingView,renderAdapter,types}.tsx`（仅类型与结构、无样式）。
2. **美术交付 CSS 令牌后**启动 S3.5 接线（默认 OFF 中性样式）。
3. **S3.8 引擎晋升 + CI** 与主链路联调并行。
4. 党建部审批项（美术 §9）作为上线前门槛跟踪，不阻塞 Sprint 3 开发。

---

## 6. 质量自检清单（强约束 · 流程防复发）

> **来源**：S3.7 复验「构建绿（带 node:* 告警）/ 测试 166 passed」即报 PASS，但真实浏览器初始化即崩 —— 根因是**新增测试文件后未重跑 `npm run typecheck`**，让 `loader.ts` 的 `node:*` 静态导入漏检。`S3.8` 起写入流程，固化防复发。

**强约束（任何人提交/报绿前必须执行）**：

| # | 条目 | 触发条件 | 命令 |
|:---|:---|:---|:---|
| Q1 | **改/增测试或源码后，必重跑 typecheck 再报绿** | 任何 `tests/**` 或 `src/**` 改动 | `npm run typecheck` → 0 error |
| Q2 | **浏览器可玩性门禁** | 涉及 `src/content/loader.ts` / `src/main.tsx` / 启动链路 | `npm run build` 须 **0 条 `node:*` externalize 告警** 且 `dist/` 产出 |
| Q3 | **三连复验** | Story 报 PASS 前 | `npm run typecheck`（0 error）＋ `npm run build`（0 node:* 告警）＋ `npm run test`（全绿）三者退出码全 0 |
| Q4 | **loader 零 node:* 静态导入** | 改 `src/content/loader.ts` | 顶层不得出现 `import ... from 'node:*'`；dev/CI 校验一律拆到 `@content/validateContent`（dev-only） |
| Q5 | **jsdom 浏览器加载证据** | 改内容加载层 | `tests/integration/s3_8_browser_load.test.ts` 必须在 jsdom 环境通过（`chapters.length === 5` 且不抛错） |

> **违规即打回**：仅以「构建绿 / 测试 passed」报 PASS 而未跑 typecheck + build（含 0 node:* 告警核验）的，视为漏检，不予接收。

---

> **文档结束** — S3.3 草案：D1 对齐已完成（工程 §4 ↔ 美术 §7.1 一致，default=OFF 已裁定）；剩余工程 Story 见 §2，跨职能依赖见 §3。S3.8 新增 §6 质量自检强约束（防 S3.7 漏检复发）。待 team-lead 审定后纳入 Sprint 3 看板。
