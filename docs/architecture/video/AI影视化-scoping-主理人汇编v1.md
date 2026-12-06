# 《双节·关口》第二期 AI 影视化 Scoping · 主理人汇编（v1）

> **编制**：游承峰（主理人 / 工作室统筹）
> **日期**：2026-07-21
> **状态**：两份交付物已收口，待用户裁定后进入 M2
> **铁律贯穿**：AI 仅表现层；内容/判定（廉洁值、标志位、锁定、结局、党纪法规、脚本）由党建部人工定稿，AI 不生成、不改写；严禁娱乐化违纪。

---

## 0. 两份交付物

| 交付物 | 路径 | 编制 |
|:---|:---|:---|
| 设计篇 | `design/video/AI影视化-scoping-设计v1.md` | 文策渊（design-strategist） |
| 技术路线 | `docs/architecture/video/AI影视化-技术路线v1.md` | 程基岩（engineering-lead） |

---

## 1. 双方共识（已对齐，可直接进入下一里程碑）

1. **切片形态**：垂直切片（1–2 高光场景）+ 交互分支视频（影游）+ 云端视频连接器（当前全断，仅规划不出片）。
2. **并存不替代**：一期文本引擎（`StoryRunner`/`RuleEngine`/`EndingJudge`）与 `OptionCard`/`ChapterView` 为唯一真相源；视频作背景/分支叠加投影，不替换选择机制、不读写状态。
3. **铁律一致**：视频层只读投影、绝不反向写入状态机；内容层人工定稿，AI 不碰。
4. **解耦手段**：预生成优先 + 静态托管（`public/video/`）+ 占位即默认态（`offlineConnector` 走色块+字幕+徽标，连接器断开全程可测）。
5. **manifest 独立清单**：视频引用放 `content/video/manifest.json` + 独立 schema，**不污染** `chapter.schema.json`（`additionalProperties:false` 承载可审计不变量）。
6. **质量门对齐**：`typecheck`/`test`/`build` 自然覆盖 + 7 类新增测试（`decoupling` / `deriveSceneSignal` / `resolveBranch` / `placeholder` / `videoBranchLoad` / `sceneVideoLayer` / `noStateWrite`）。
7. **风险 R1–R7** 两边高度对应（连接器断 / 风格漂移 / 版权合规·严肃性 / 文本割裂 / 耦合判定 / 生成时序 / 音频层）。

---

## 2. 交叉一致性核验

### 2.1 一致项
- **节点编号**：酒驾 = **CP4-4**（设计篇主切片；工程篇贯通示例）。CP5-1 实为「纪检约谈/分流」节点，原 brief 笔误已校正。
- **切片候选**：设计篇选 CP4-4（主）+ E6 结局影片（次）；工程篇举 CP4-4 + CP5-1 两例。均在「1–2 场景」内，终选留 K2。
- **降级回退 / 并存方案 / 预生成 / 独立 manifest / 测试策略** —— 全部对齐。

### 2.2 ✅ 一处裂隙已闭合（v1.1 主动对齐设计篇）

**视频层输入契约的「宽度」不一致**：

| 维度 | 设计篇 `MediaRequest` | 工程篇 `SceneSignal` |
|:---|:---|:---|
| 字段 | `{sceneId, optionId, chapter, tone, severity?}` | `{…, integrity, flags: Readonly, branchKey, endingId?}` |
| 分支驱动 | **仅 `optionId`**（`mediaBindings['CP4-4']['B']` 直接映射，**不读** `drunkDriving` 标志） | `branchKey` 由视频侧读 **`drunkDriving` 跳变 + `integrity` 谓词**推导 |
| 红线 | §3.3 明确 `integrity` / `flags` 为**禁止暴露给视频层**信号 | 把 `integrity` / `flags` 原始值透传进视频层类型 |

二者都满足「只读不写」，但工程篇把判定信号原始值透传进视频层类型，且分支推导放在视频侧，**与设计篇红线（视频层禁止接触判定信号）冲突**。

**主理人裁定建议（推荐）**：对齐设计篇更严版本 ——
- 视频层输入收窄为 **`MediaRequest` 最小集**：`{ sceneId, optionId, chapter, tone, severity? }` + 由引擎侧预推导的 **`branchKey`（字符串键，已用一期谓词算好）**。
- `deriveSceneSignal` / `renderAdapter` 扩展在**引擎侧**用一期谓词算出 `branchKey`，**只透传结果键**，不把 `integrity` / `flags` 原始值交给视频组件。
- 保留工程篇全部解耦保障（`import` 白名单 + `Readonly` + `noStateWrite` 测试），对收窄后的契约依然成立。
- **理由**：① 设计篇红线是「AI 边界」硬闸门；② 视频侧读 `flags` 推导 = 把判定后果泄漏给表现层，属耦合，`flags` 语义若变会静默漂移；③ 只消费「已定结论键」最干净，且 `branchKey` 与文本分支同源（R4 缓解）。

→ 请设计（文策渊）+ 工程（程基岩）在 M2 前按此对齐契约与 `deriveSceneSignal` 输出类型；主理人据此更新 scoping 附录。

**✅ 已闭合（cheng-jiyan v1.1 主动采纳上述裁定）**：技术路线升级为 v1.1 勘误版，要点——
- 分支解析整体上移至**引擎侧** `src/core/videoProjection.ts` 的 `deriveResolvedScene`（复用一期 `evalPredicate`/`judgeEnding`，已被引擎测试覆盖）；
- `SceneSignal` 仅含 `{cpId, chapter, optionId, variant, endingId}` **路由键，无任何数值或标志位**；
- 视频层 `resolveBranch(manifest, signal.variant)` **纯查表、零判定**，CP4-4 与 CP5-1 统一为「引擎解析 `variant` 驱动」，不出现「视频读状态信号」例外；
- 升级为 **import 黑名单**（比白名单更硬）：`src/video/**` 禁止 import `@core/types`(GameState/FlagKey)、`@core/endingJudge`、`@core/predicates`、`@core/state`、`@core/storyRunner`，仅允许 `@core/videoProjection`；由 `tests/unit/video/decoupling.test.ts` 静态断言。
- 两条成员文档现已**完全对齐**，脱耦红线由类型层 + CI 双重保证。用户仅需 ratification（默认采纳）。

### 2.3 其他小差异（非冲突，M2 统一）
- **manifest 文件名**：设计篇 `content/v1.2/media-bindings.json` vs 工程篇 `content/video/manifest.json` + 独立 schema。建议采用**工程篇命名**（独立目录 + 独立 schema，明确不污染引擎），M2 落 schema。
- **切片终选**：设计篇 CP4-4 + E6；工程篇 CP4-4 + CP5-1。建议终选 **CP4-4（主，强示范一票否决→视频分支）+ E6（次，与酒驾支成链，一次验证两类投影）**，CP5-1 留作备选。

---

## 3. 待用户 / 主理人裁定项

| # | 待确认 | 建议处置 | 拍板方 |
|:--|:--|:--|:--|
| **裂隙（已闭合✅）** | `SceneSignal` 含判定信号 撞 设计篇红线 | v1.1 已对齐：引擎侧 `deriveResolvedScene` 解析 `variant`，视频层纯查表，import 黑名单 | 用户 ratification（默认采纳） |
| K0 | 云端视频连接器厂商 / API / 配额 | 抽象接口已规划；启用后回填 §4.1 清单 | **用户**（开启连接器 / 给 key） |
| K1 | 节点编号歧义 | 已校正为 CP4-4 | 已闭合 |
| K2 | 切片终选 1–2 场景 | 建议 CP4-4 + E6 | **用户** |
| K3 | 信创内网 `<video>` 限制（自动播放 / 静音 / 托管） | 占位方案已规避外链，影响面低；发布环境确认 | 用户 / 发布环境 |
| K4 | 音频层（R1 警笛）排期 | 不阻塞本期；切黑转场先行 | 用户 |
| K5 | `release-gate.md` 是否扩展「AI 视频合规审签」条目 | 建议扩展（R3） | 主理人 + quality-lead |
| K6 | 占位字幕 / prompt 纯氛围模板 | 文策渊起草供党建部定稿，工程不写判定/法规 | 设计 + 党建部 |

---

## 4. 下一步建议（M1→M6）

1. **M1 范围冻结**：用户裁定裂隙 + K2 切片终选 → 本 scoping 收口。
2. **M2 媒体绑定契约**：落 `MediaRequest` / `mediaBindings` schema（独立 schema，不污染引擎）+ 工程占位骨架（**须主理人批准后**才写 `src/`，当前仍不出代码）。
3. **M3 内容层审定**：党建部对 CP4-4 / E6 全部脚本、法规、锁定（A 永不锁）、醉驾报告文案签字。
4. **M4 连接器接入**：用户开启云端视频连接器 / 提供 API key（K0 前置）。
5. **M5 切片生成**：预生成 CP4-4 双支 + E6 影片，回填 `assetUrl`。
6. **M6 切片验收**：按设计篇 AC1–AC8 跑通核心表现循环。

> 当前连接器全断，M2–M3 可并行推进（占位方案全程可测、可演示、可验收降级路径），不阻塞。

---

> **汇编结束** · 专业判断以各成员结论为准，主理人仅做交叉核验、一致性仲裁与汇编，不改写成员专业内容。
