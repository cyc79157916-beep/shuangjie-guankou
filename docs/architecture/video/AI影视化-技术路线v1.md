# 《双节·关口》第二期 · AI 影视化技术路线（v1.1 勘误版）

> **文档版本**：v1.1（Scoping / 规划版，不写实现代码；v1 → v1.1 勘误）
> **编制**：程基岩（Cheng Jiyan）· 游戏技术与引擎工程师
> **日期**：2026 年
> **范围**：第二期 AI 影视化 scoping —— 垂直切片（1–2 高光场景）、交互分支视频（影游）、云端视频连接器接入规划（**仅规划，不出片**）
> **关联**：`MVP技术方案-v1.2.md`（升级路径预留）、`ADR-锁定状态机.md` §6（AI 边界）、`UI渲染层接口-v1.0.md`、`src/presentation/DrunkDrivingTransition.tsx`、`release-gate.md`、内容侧 `design/video/AI影视化-scoping-设计v1.md` §3.3
> **铁律（贯穿全文）**：AI 仅表现层；视频生成 / 管线 / 集成由工程负责；**内容判定逻辑（廉洁值 / 标志位 / 锁定 / 结局）一律不动**；视频层仅订阅状态信号做表现投影，**绝不反向写入**状态机。

> **修订记录（v1 → v1.1，依内容侧文策渊裁定）**：① 统一节点命名——**酒驾 = `CP4-4` 酒驾警笛节点**（选项 B `setFlags:["drunkDriving"]`），**`CP5-1` = 纪检约谈分流节点**（`branch` pathA/pathB）；任务书「CP5-1 酒驾节点」为笔误，内容侧 scoping §0 已勘误。② **收紧脱耦红线**——视频层不再读 `integrity`/`flags`、不再评估 `integrityGe50AndNoFlags` 等谓词；分支选择统一为「**引擎侧解析 `variant` 驱动**」，`GameState` 与视频层在类型层彻底隔离（import 黑名单 + `SceneSignal` 无判定字段 + CI 静态校验）。状态机零改动、仅出文档、不提交，不变。

---

## 0. 结论摘要与范围边界

### 0.1 一句话结论

> 影视化**不改动一行状态机**；视频层作为「只读订阅者」，消费由一期引擎**已解析**的**场景路由键（SceneSignal.variant）**，再经 `variant` 索引到一份**并行的视频清单（VideoBranchManifest）**，播放预生成 / 缓存的视频分支。**连接器断开时全部回退到占位资源（色块 + 字幕 + poster），且集成链路全程可测**；连接器启用后仅切换「资产来源」，代码路径零改动。分支解析只在引擎侧发生，视频层零判定。

### 0.2 范围边界（拍板项，来自主理人）

| 项 | 结论 |
|:--|:--|
| 范围 | **垂直切片**：1–2 个高光场景（本文以「**CP4-4 酒驾警笛节点**→醉驾报告」+「**CP5-1 纪检约谈分流**」两例贯通） |
| 形式 | **交互分支视频（影游）**：选择点直连 AI 视频分支 |
| 工具 | **云端视频连接器**（用户将开启；当前全断；本阶段仅规划，不在仓库内生成任何视频） |
| 产出 | 仅本文档（架构 / 管线 / 技术路线），**不出片、不提交** |

### 0.3 核心决策（ADR 摘要，详见 §1.4 / §3 / §4）

1. **生成策略 → 预生成优先（批处理管线 + 静态托管）**，运行时只流式播放缓存资产；按需生成仅作未来可选兜底。**理由**：信创内网影游场景对延迟/排队零容忍，预生成把「生成不确定性」移出运行时关键路径（见风险 R1）。
2. **解耦接口 → 引擎侧解析、视频层只收路由键（SceneSignal）**：分支变体（如 CP5-1 的 pathA/pathB、CP4-4 的 drunkReport）由**引擎侧** `deriveResolvedScene` 复用一期谓词/分支逻辑解析后，仅把**已解析的 `variant`/`endingId` 路由键**交给视频层；视频层**绝不 import `GameState`/`FlagKey`，绝不读 `integrity`/`flags`，绝不评估 `integrityGe50AndNoFlags` 等谓词**（见 §1.4 脱耦红线 + §7）。
3. **视频引用数据 → 独立清单（VideoBranchManifest）**，**不注入** `chapter.schema.json`（该 schema 为 `additionalProperties:false` 且承载「内容可审计/送审」不变量，不可为视频破坏）。
4. **占位即一等公民**：连接器断开时 `VideoBranchPlayer` 渲染色块 + 字幕 + poster + 「AI 视频占位」徽标——这不是临时补丁，而是**默认 fallback**，真实生成只是替换素材源。

### 0.4 当前代码事实锚点（Grounding）

- 状态机纯函数：`createInitialState` / `applyChoice` / `deriveState`（`src/core/state.ts`）；`judgeEnding → JudgeResult{ endingId, reason, sideLineReview }`（`src/core/endingJudge.ts`）；`GameState` 含 `integrity`、7 关键标志（含 `drunkDriving`）、派生变量（`humanDebt`/`qianfangTriggered`/`deepFallCount`/`receivedCount`/`receivedSevere`/`cleanLine`）、`choices`。
- 运行时：`StoryRunner`（`.render()` / `.choose(optId)→ChooseResult` / `.getState()` / `.isFinished()`）。
- 表现适配：`renderAdapter.ts`（`toFrameViewModel`、`mapRenderView`、`mapOption`、`selectStageMonologueTier`、`buildEndingSummary`）——视频层的 `deriveResolvedScene` 沿用同一「纯函数投影」范式，但**落在引擎侧**，不进 `src/video/`。
- **既有解耦范本（最重要）**：`src/presentation/DrunkDrivingTransition.tsx` 的 `isDrunkDrivingTriggered(prevDrunk, nextDrunk)` 是**纯函数**；`src/App.tsx` 在 `runner.choose` 前后只读 `flags.drunkDriving` 的「由 false→true」跳变来挂载转场，**从不写回状态**。影视化视频层就是该范式的泛化与升维，且把「读标志」也收口在引擎侧/组合根，**视频层完全不碰 `flags`**。
- 路径别名：`tsconfig.json` 已含 `@core` `@content` `@presentation` `@persistence`（后者当前无任何引用，可复用或新增 `@video`）。
- 质量门：`typecheck` / `test`（206 项，单测+集成+穷举无死局+结局判定）/ `build` + 内容终审签字放行（`release-gate.md`）。

---

## 1. 视频生成管线架构

### 1.1 云端视频连接器接入点（Auth / 配额 / 限流）

> **知识缺口 K0**：具体连接器厂商 / API 形态未知（用户将开启，当前全断）。本节给出**抽象接入契约**与兜底，不臆造任何具体 API；启用后由 §4.1 的「接入回填清单」补齐厂商细节。

抽象出 `VideoConnector` 接口，将其封装在 `src/video/connector/` 下，**唯一**接触外部视频服务的边界：

```ts
// src/video/connector/VideoConnector.ts（设计草案，不写入文件）
export type ConnectorStatus = 'offline' | 'online' | 'degraded'; // degraded=配额紧张/限流中

export interface VideoConnector {
  /** 当前连接器状态（offline 时整个管线走占位 fallback） */
  status(): ConnectorStatus;
  /** 配额查询：本月已用 / 上限 / 预估本月成本 */
  getQuota(): Promise<QuotaSnapshot>;
  /** 提交一个生成作业（prompt + 参考图 + 时长 + styleAnchor） */
  submit(job: GenerationJob): Promise<JobTicket>;
  /** 按 assetId 拉取已生成资产（或预签名 URL） */
  fetch(assetId: string): Promise<VideoAsset | null>;
  /** 配额/限流事件订阅（用于 UI 提示与排队调度） */
  on(event: 'quota' | 'throttle' | 'error', cb: (e: ConnectorEvent) => void): () => void;
}
```

**Auth（认证）**
- 凭证来自环境变量 / 密钥管理（`VITE_VIDEO_CONNECTOR_TOKEN` 等），**绝不进仓库、不进 `content/*.json`**。
- 客户端持有短期 token，由构建/运行时网关代理到连接器（避免前端直连暴露密钥）。信创内网建议走内网网关，不直连公网。
- `status()==='offline'` 的判据：token 缺失 / 网络不可达 / 显式 `VITE_VIDEO_OFFLINE=1`（默认断网期开发用）。

**配额（Quota）**
- 月额度在连接器侧登记；客户端缓存 `QuotaSnapshot`，每次 `submit` 前校验余量，不足时降级到占位并上报（不静默失败）。
- 垂直切片阶段资产数量可控（1–2 场景 × 分支数，约 3–6 段），配额风险低；但需在 `submit` 前做**预估成本校验**，避免超支。

**限流（Throttle）**
- 客户端令牌桶 + 作业队列（`src/video/connector/queue.ts`）：预生成批处理按并发上限（如 2–4 并发）提交，避免触发连接器 429。
- 运行时**不提交生成作业**（预生成策略下运行时只读缓存），故运行期限流压力为零；限流仅作用于离线/作者态批处理。

### 1.2 生成请求结构（prompt / 参考图 / 时长）

生成请求（`GenerationJob`）由**视频清单（manifest）**驱动，**prompt / 参考图 / 时长 / 风格锚点均为人工预设与审核**（设计 §6.1：AI 仅表现，内容人工预设），不来自运行时推导：

```ts
// src/video/manifest/types.ts（设计草案）
export interface GenerationJob {
  assetId: string;          // 与 VideoBranchRef.cacheKey 对齐
  prompt: string;           // 画面/运镜/情绪描述（人工撰写，合规留痕）
  negativePrompt?: string;  // 禁止元素（如娱乐化、染色、真实人物肖像）
  refImageUrl?: string;     // 风格锚点参考图（poster / 关键帧），保证跨分支一致性
  styleAnchorId: string;    // 指向 styles.json 的统一美术基调（见 §6 风险 R2）
  durationSec: number;      // 通常 6–15s 高光片段
  resolution: '1080p' | '720p';
  audioNote?: string;       // 预留：警笛/环境音（R7 音频层就绪后接）
}
```

**关键约束**：`prompt` 中**禁止**出现真实人物姓名肖像、受版权素材、任何判定性文本（廉洁值/结局词）。视频只表达「情境氛围」，判定仍由文本层/状态机承担——这是 AI 边界在影视化的落点。

### 1.3 资产存储与缓存策略

- **生成侧（作者态 / CI）**：批处理生成后落盘到 `public/video/<assetId>.mp4`（或内网静态托管），并写入 `content/video/manifest.json` 的 `assetUrl`。**不依赖运行时连接器在线**。
- **运行时缓存**：
  - 首选：`public/video/` 静态资源（构建期随 `dist/` 发布，信创内网零外链）。
  - 备选：连接器 `fetch(assetId)` 返回的预签名 URL，由浏览器 HTTP 缓存 + 应用层 `AssetCache`（IndexedDB / 内存 LRU）二次缓存。
  - `AssetCache` 提供 `get(assetId): VideoAsset | null` 与 `put(assetId, asset)`；**命中即播，未命中即占位**。
- **缓存键稳定**：`cacheKey = hash(assetId + styleAnchorId + durationSec)`，保证重生成后键变化、旧缓存自动失效。
- **涉密约束**：视频资产随应用内网静态托管，**不进公网 CDN**（见 §6 R3）。

### 1.4 与 `src/core` 状态机的解耦接口（脱耦红线：引擎侧解析、视频层只收路由键）

**这是全文最关键的约束性设计，也是内容侧 scoping §3.3 的「脱耦红线」落点。**

> **🔴 脱耦红线（最高优先级，不为例外）**：视频层**永不接触 `GameState` 的 `integrity` / `flags`，永不评估 `integrityGe50AndNoFlags` 等谓词，永不持有任何判定逻辑**。无论 CP4-4（酒驾一票否决）还是 CP5-1（纪检分流）的分支选择，机制**统一为「引擎已解析的 `variant` 路由键驱动」**——`variant` 由引擎侧在解析 `branch`/标志跳变后填入，视频层只做 `manifest[variant]` 查表。这样类型层把 `GameState` 与视频层彻底隔离，不出现「视频读状态信号」的特例。

**架构分层**：分支解析在**引擎侧**（`src/core/videoProjection.ts` 的 `deriveResolvedScene`，复用一期 `getEffectiveOptions`/`evalPredicate`/`judgeEnding`，已被引擎测试覆盖）；视频层只消费解析后的 `SceneSignal`（仅含路由键，无判定数据）：

```ts
// src/core/videoProjection.ts（引擎侧，纯函数、可单测；复用一期谓词/分支逻辑）
import type { StoryRunner } from './storyRunner';
import type { EndingId } from './types';
import { judgeEnding } from './endingJudge';
import { evalPredicate } from './predicates';

/** 引擎已解析的「视频路由键」——视频层只读此，绝不内含 integrity/flags */
export interface SceneSignal {
  cpId: string;            // 当前选择点（如 'CP4-4' / 'CP5-1'）
  chapter: number;
  optionId?: string;       // 玩家刚选的选项
  /** 引擎解析后的完整变体键（直接作 manifest 索引，如 'CP5-1.pathA' / 'CP4-4.drunkReport' / 'ending.E6'） */
  variant: string;
  endingId?: EndingId;     // 终局表现标签（引擎解析，非原始 flags）
}

/**
 * 引擎侧解析：读取 GameState、复用一期谓词/分支逻辑，输出已解析的 variant。
 * 视频层不调用本函数、不 import GameState/FlagKey/predicates/judgeEnding。
 */
export function deriveResolvedScene(runner: StoryRunner, lastChoice?: { cpId: string; optionId: string }): SceneSignal {
  const s = runner.getState();
  const cpId = runner.current()?.id ?? lastChoice?.cpId ?? '';
  let variant: string;
  if (runner.isFinished()) variant = 'ending.' + judgeEnding(s).endingId;
  else if (cpId === 'CP4-4') variant = s.flags.drunkDriving ? 'CP4-4.drunkReport' : 'CP4-4.sober';
  else if (cpId === 'CP5-1') variant = evalPredicate('integrityGe50AndNoFlags', s) ? 'CP5-1.pathA' : 'CP5-1.pathB';
  else variant = cpId + '.default';
  return {
    cpId,
    chapter: runner.current()?.chapter ?? 0,
    optionId: lastChoice?.optionId,
    variant,
    endingId: runner.isFinished() ? judgeEnding(s).endingId : undefined,
  };
}
```

```ts
// src/video/manifest/resolve.ts（视频侧，纯查表，零判定）
import type { SceneSignal } from '@core/videoProjection';
import type { VideoBranchManifest } from './types';

/** 视频层唯一需要的解析：manifest[variant] 查表，无谓词、无 flags */
export function resolveBranch(m: VideoBranchManifest, sig: SceneSignal) {
  return m.branches[sig.variant] ?? null;   // 缺键→null→占位，不抛不崩
}
```

**解耦的三道保证（含红线）**
1. **解析在引擎侧、消费在视频侧**：`StoryRunner → deriveResolvedScene(@core) → SceneSignal(仅路由键) → resolveBranch(@video, 查表) → VideoBranchPlayer`；视频层不调用 `applyChoice`、不读 `integrity`/`flags`、不评估谓词（沿用 `App.tsx` + `DrunkDrivingTransition` 既有只读范式）。
2. **Import 黑名单（CI 架构约束测试，比白名单更硬）**：`src/video/**` **禁止** import `@core/types`（含 `GameState`/`FlagKey`）、`@core/endingJudge`（`judgeEnding`）、`@core/predicates`（`evalPredicate`）、`@core/state`（`applyChoice`/`deriveState`）、`@core/storyRunner`。允许 import 的引擎符号**仅** `@core/videoProjection`（其导出面不含 integrity/flags/谓词）。通过 `tests/unit/video/decoupling.test.ts` 静态断言（见 §5.2）。
3. **无判定数据泄露**：`SceneSignal` 字段仅为 `cpId/chapter/optionId/variant/endingId`，**无任何数值或标志位**；`variant` 是引擎已解析的字符串，视频层无法据此反推 `integrity`/`flags`。

---

## 2. 交互分支视频运行时

### 2.1 选择点 → 视频分支播放控制

`VideoBranchPlayer`（React 组件，位于 `src/presentation/video/`）是运行时唯一视频入口：

```
选择点出现 / 玩家选择
   → App 调 runner.choose(optId)（一期逻辑，零改动）
   → deriveResolvedScene(runner, {cpId, optionId})（@core 引擎侧解析，输出已解析 variant）
   → SceneSignal.variant（如 'CP5-1.pathA' / 'CP4-4.drunkReport'）下发 <SceneVideoLayer>
   → resolveBranch(manifest, signal.variant) → VideoBranchRef（视频侧纯查表）
   → VideoBranchPlayer.resolve(ref):
        connector.online && AssetCache.get(ref.cacheKey)
          ? 播放 <video src=asset>
          : 渲染占位（色块 + 字幕 + poster + 徽标）
```

**播放控制状态机**（组件内局部状态，非游戏状态）：
- `loading`（资产拉取中，显示 poster + 进度）
- `playing`（`<video>` 播放，提供静音/字幕/重播）
- `placeholder`（断开/未命中，色块 + 字幕）
- `ended`（播放完，释放控制回选择点/下一 CP）

**与一期文本层的关系**：视频是**叠加/并存的氛围表现**，不是替换。每个选择点仍由 `ChapterView` 驱动文本与选项；`VideoBranchPlayer` 在关键高光时刻（如 CP4-4 酒驾、CP5-1 分流、终局）作为背景/转场层出现。这保证「视频缺失 → 纯文本仍可完整游玩」（R4 缓解）。

### 2.2 与 `ChapterView` / `OptionCard` 的集成或并存方案

**推荐：并存（并存而非替换）**，零侵入一期组件：

- `App.tsx` 在既有的 `handleChoose` 中追加一行 `deriveResolvedScene`（`@core` 引擎侧解析，与既有 `isDrunkDrivingTriggered` 调用并列，同为只读），将 `signal` 注入一个新的 `<SceneVideoLayer signal={signal} />` 兄弟节点。
- `ChapterView` / `OptionCard` **完全不动**（遵守铁律「判定逻辑不动」）。
- `SceneVideoLayer` 内部按 `signal.variant` 决定：是否展示视频、展示哪段、何时淡入淡出。文本层照常渲染 narration 与选项。
- 终局：`EndingView` 旁挂 `ending.<endingId>` 视频分支（如 E6 醉驾报告升华片段），同样走占位 fallback。

> 不采用「替换 ChapterView」方案：会引入判定/渲染回归风险，且违背「视频仅表现层」铁律。并存方案把影响面压到最小。

### 2.3 占位资源（poster / 色块 / 字幕）在连接器断开时的验证方案

占位**不是缺陷态，而是默认态**。连接器断开（`status()==='offline'` 或 `VITE_VIDEO_OFFLINE=1`）时：

- `VideoBranchPlayer` 渲染：
  - **色块（posterColor）**：来自 `VideoBranchRef.placeholder.posterColor`（中性暗色，守美术圣经 §1.4 默认不染色、不娱乐化，与 `DrunkDrivingTransition` 基调一致）；
  - **字幕（subtitle）**：来自 `placeholder.subtitle`（人工预设的情境描述文本，纯表现，可送审）；
  - **徽标**：「AI 视频占位（生成管线待接入）」，明示当前为占位而非漏播；
  - 体积≈0、无网络依赖，**保证构建/测试/离线演示全绿**。
- **验证方案（关键）**：占位路径被当作「一等功能」用单测+集成测试覆盖（见 §5.2）——即「连接器断开也能完整跑通垂直切片、且分支键（variant）解析正确」。这意味着视频层从第一天起就可测，无需等待连接器启用。

---

## 3. 垂直切片工程落地（以「CP4-4 酒驾警笛节点」与「CP5-1 纪检分流」为例）

### 3.1 模块 / 文件划分

> **节点 id 裁定（已确认，内容侧 scoping §0 已勘误）**：经与文策渊核对——**酒驾节点确指 `CP4-4`（选项 B `setFlags:["drunkDriving"]`），醉驾报告由 `DrunkDrivingTransition` 呈现**；`CP5-1` 为「纪检约谈通知/廉洁提醒」分流节点（`branch:{when:"integrityGe50AndNoFlags",use:"pathA",else:"pathB"}`）。任务书「CP5-1 酒驾节点」为笔误。本文两例皆保留：①「酒驾一票否决→醉驾报告视频分支」= **CP4-4 酒驾警笛节点**；②「状态信号→视频分支」= **CP5-1 纪检分流节点**，且其分支选择统一为「引擎解析 `variant` 驱动」（见 §1.4 红线），不出现视频读状态的例外。

新增目录（建议），遵循一期 `@core`(逻辑)/`@presentation`(React) 分层；**分支解析上移至引擎侧，视频层零判定**：

```
src/core/
  videoProjection.ts             # 【引擎侧】deriveResolvedScene：解析 variant（复用谓词/分支，已引擎测试覆盖）

src/video/                        # 视频逻辑层（非 React，纯 TS；黑名单见 §1.4，永不 import GameState/FlagKey/谓词）
  signal/
    types.ts                     # SceneSignal（仅路由键，无 integrity/flags）— 亦可复用 @core/videoProjection 导出
  manifest/
    types.ts                     # VideoBranchRef / VideoBranchManifest 类型
    loader.ts                    # 加载并校验 content/video/manifest.json
    resolve.ts                   # resolveBranch(manifest, signal.variant)：纯查表，零判定（§1.4）
  connector/
    VideoConnector.ts            # 抽象接口（§1.1）
    offlineConnector.ts          # 默认实现：永远 offline，纯占位
    queue.ts                     # 批处理作业队列 + 限流（作者态用）
  cache/
    AssetCache.ts                # IndexedDB / LRU 缓存（§1.3）
  index.ts                       # 视频层对外统一出口

src/presentation/video/           # 视频 React 组件（表现层）
  SceneVideoLayer.tsx             # 兄弟节点，订阅 SceneSignal（仅 variant）
  VideoBranchPlayer.tsx           # 播放控制 + 占位 fallback（§2.1/§2.3）
  PlaceholderOverlay.tsx          # 色块 + 字幕 + 徽标

content/video/
  manifest.json                   # 视频分支清单（与引擎 schema 平行，不污染）
  styles.json                     # 风格锚点（一致性，R2）
  schema/videoBranch.schema.json  # manifest 独立校验 schema
```

**tsconfig 路径别名**：复用闲置的 `@persistence` 或新增 `@video/* → src/video/*`、`@presentation/video/* → src/presentation/video/*`（仅改 `tsconfig.json` 一处，不影响一期构建）。

### 3.2 占位资源策略

- `content/video/manifest.json` 中每个 `VideoBranchRef` 必带 `placeholder:{ posterColor, subtitle }`，**与真实 asset 同键共存**。
- 默认 `offlineConnector` 使 `VideoBranchPlayer` 永远走占位——垂直切片在连接器启用前即可 demo「完整交互 + 正确分支 + 占位表现」。
- 真实资产到位后，仅需在 `manifest.json` 补全 `assetUrl` / `cacheKey`，`AssetCache` 命中即自动切真视频，**代码零改动**。

### 3.3 如何接一期状态机（CP4-4 酒驾警笛节点 → 醉驾报告；CP5-1 分流 → pathA/pathB）

两例**统一为「引擎解析 `variant` 驱动」**，视频层零判定（红线见 §1.4）。端到端接线（**不改 `StoryRunner`/`state`/`endingJudge` 一行**）：

```ts
// src/App.tsx（设计草案，仅展示增量）
import { deriveResolvedScene } from '@core/videoProjection';   // 引擎侧解析，视频层不碰
const handleChoose = (optId: string) => {
  const prevDrunk = runner.getState().flags.drunkDriving;     // 既有只读（引擎侧/组合根）
  runner.choose(optId);                                        // 一期逻辑，零改动
  const nextDrunk = runner.getState().flags.drunkDriving;      // 既有只读
  if (isDrunkDrivingTriggered(prevDrunk, nextDrunk)) setDrunkOverlay(true); // 既有（醉驾报告转场）

  // —— 影视化增量：拿引擎已解析的 variant，不写回、不重算 ——
  const signal = deriveResolvedScene(runner, { cpId: runner.current()?.id ?? '', optionId: optId });
  setSceneSignal(signal);   // <SceneVideoLayer signal={signal} /> 只收 variant
  setFrame(toFrameViewModel(runner, chapters));
};
```

`deriveResolvedScene`（**位于 `@core/videoProjection.ts`，引擎侧，复用一期谓词**——视频层永不调用、永不 import）：

```ts
// 引擎侧解析（已被引擎单测覆盖，与 renderAdapter 同源，保证视频分支=文本分支）
if (cpId === 'CP4-4') return { ...signal, variant: s.flags.drunkDriving ? 'CP4-4.drunkReport' : 'CP4-4.sober' };
if (cpId === 'CP5-1') return { ...signal, variant: evalPredicate('integrityGe50AndNoFlags', s) ? 'CP5-1.pathA' : 'CP5-1.pathB' };
```

视频层只做查表（零判定）：

```ts
// src/video/manifest/resolve.ts
const ref = resolveBranch(manifest, signal.variant);  // manifest.branches['CP5-1.pathA'] …
```

`manifest.json` 片段（与引擎内容平行、独立 schema；键 = 引擎解析出的 variant）：

```json
{
  "version": "v1",
  "branches": {
    "CP4-4.drunkReport": {
      "cacheKey": "CP4-4.drunkReport@anchor-v1@10s",
      "assetUrl": "video/cp4-4-drunk-report.mp4",
      "durationSec": 10,
      "prompt": "深夜道路，车辆被拦停，中性纪实基调，无娱乐化，无真实人物肖像",
      "styleAnchorId": "anchor-sober-report",
      "placeholder": { "posterColor": "#0b0e14", "subtitle": "【醉驾报告】涉嫌危险驾驶，已依法采取刑事强制措施。" }
    },
    "CP5-1.pathA": { "/* ... 廉洁提醒路径（工作群短信氛围）... */" },
    "CP5-1.pathB": { "/* ... 纪检约谈路径（陈组长来电氛围）... */" }
  }
}
```

`SceneVideoLayer` 消费 `signal.variant` → `resolveBranch(manifest, variant)` → `VideoBranchPlayer` 播放/占位。**判定（drunkDriving→E6、CP5-1 分流）始终由引擎负责，视频只消费已解析的 `variant` 做表现投影**——与现有 `DrunkDrivingTransition` 完全同构，且 CP4-4 与 CP5-1 的分支机制统一，不出现「视频读状态信号」的例外。

---

## 4. 连接器 / 额度技术路线

### 4.1 云端视频连接器启用后的接入步骤（回填清单）

连接器启用后，按序补齐（均不改动游戏判定逻辑）：

1. **凭证接入**：配置 `VITE_VIDEO_CONNECTOR_TOKEN`（密钥管理，不进仓库）；网关代理到连接器。
2. **实现 `OnlineVideoConnector`**：实现 §1.1 抽象接口的 `submit/fetch/getQuota/on`；先以 `degraded` 模式灰度。
3. **批处理预生成**：用 `src/video/connector/queue.ts` 按 `manifest.json` 全量提交生成作业（并发受限流），产物落 `public/video/` 并回填 `assetUrl`。
4. **资产校验 + 人工合规审签**：每段生成视频按 R3 做版权/合规/风格审查（沿用 `release-gate.md` 签字放行门控），通过后入 `dist/`。
5. **运行时切换**：将 `offlineConnector` 换为 `onlineConnector`；运行时因已静态托管资产，`AssetCache` 命中即从占位切真视频，**零代码路径改动**。
6. **可观测**：配额/限流事件上报到既有遥测（`id` 字段已为 key 预留，`UI渲染层接口` §7 K5），不引入新监控栈。

### 4.2 配额与限流

- **配额**：月额度在连接器侧；`getQuota()` 缓存快照；`submit` 前校验余量，不足→占位 + 上报（不静默失败）。
- **限流**：客户端令牌桶（默认 2–4 并发）+ 指数退避（429 时）；仅作用于作者态批处理（运行时预生成策略下无在线提交）。
- **成本护栏**：`manifest.json` 提交前估算总段数与时长，超阈值阻断并告警。

### 4.3 当前断开时占位验证 → 真实生成无缝切换

- **断开态（现在）**：`offlineConnector` + `manifest` 占位 → 垂直切片全程可跑、可测、可演示。
- **无缝切换机制**：切换仅改变「资产来源」（`offlineConnector`→`onlineConnector` + `assetUrl` 回填），`VideoBranchPlayer` 的「命中即播、未命中即占位」逻辑不变。**无特性开关、无代码分叉、无运行时分支判断「是否启用连接器」**——连接器状态只影响「资产能否拿到」，不影响「播放/占位决策」。
- **渐进填充**：可先只生成 1 个高光分支（如 `CP4-4.drunkReport`）验证链路，其余仍占位；逐段补全，每一步都可独立回归。

---

## 5. 质量门对齐

### 5.1 typecheck / test / build 如何覆盖视频层

- **typecheck**：`src/video/**` 与 `src/presentation/video/**` 纳入 `tsconfig` 的 `include:["src"]`，`npm run typecheck` 自然覆盖；`src/video/**` 的 import 黑名单在编译期可被 `decoupling.test.ts` 静态校验（红线见 §1.4）。
- **build**：`npm run build`（tsc -b + vite build）覆盖视频层编译与静态资产打包；`public/video/` 占位/真实资产随 `dist/` 发布。
- **test**：沿用 `test:unit`（`tests/unit/`）、`test:integration`（`tests/integration/`）。新增 `tests/unit/video/`（视频侧查表/占位/解耦）与 `tests/unit/core/`（引擎侧 `deriveResolvedScene`）及 `tests/integration/video/`，纳入既有脚本（无需新增 npm 脚本）。
- **既有门禁继承**：无死局穷举、结局判定、a/d 一致性——视频层**不引入任何新判定**，故这些门禁对视频层天然成立；仅新增「视频层不破坏既有门禁」的回归（见下）。

### 5.2 新增测试策略（视频分支加载 / 回退 / 状态解耦）

| 测试 | 层 | 覆盖点 | 关键断言 |
|:--|:--|:--|:--|
| `decoupling.test.ts` | 单测 | **脱耦红线**（铁律核心） | `src/video/**` 静态 import **黑名单**：**禁止** `@core/types`(GameState/FlagKey)、`@core/endingJudge`、`@core/predicates`、`@core/state`、`@core/storyRunner`；仅允许 `@core/videoProjection`（其导出不含 integrity/flags/谓词）。断言视频层任何文件不含 `integrity`/`flags`/`evalPredicate` 引用 |
| `videoProjection.test.ts` | 单测（引擎侧） | 引擎解析正确 | `deriveResolvedScene` 给定 `GameState`+选择，输出 `variant` 与一期谓词/分支逻辑一致（CP4-4 酒驾→`CP4-4.drunkReport`；CP5-1→`CP5-1.pathA`/`pathB`）；该测试落在 `tests/unit/core/`，由引擎测试覆盖 |
| `resolveBranch.test.ts` | 单测 | manifest 查表 | `variant` → `VideoBranchRef` 命中；缺键→明确回退（不抛、不崩） |
| `placeholder.test.tsx` | 单测 | **连接器断开占位** | `offlineConnector` 下 `VideoBranchPlayer` 渲染色块+字幕+徽标，无网络请求 |
| `videoBranchLoad.test.tsx` | 集成 | **加载/回退** | `AssetCache` 命中→`<video>`；未命中→占位；`connector.status` 切换时播放源无缝替换 |
| `sceneVideoLayer.test.tsx` | 集成 | 与一期并存 | 注入 `SceneSignal` 后 `ChapterView`/`OptionCard` 行为不变（选项可点、文本照常）；视频层挂载/卸载不报错 |
| `noStateWrite.test.ts`（架构约束） | 集成 | 不反向写入 | 跑通垂直切片全流程后断言 `GameState` 与一期基线**逐字节一致**（视频层零副作用） |

> 上述测试保证：**连接器断开期即可 100% 跑通垂直切片并验证分支正确**，真实生成只是「资产源替换」，不影响测试结论。

---

## 6. 风险与缓解

| ID | 风险 | 严重 | 缓解（对应本文章节） |
|:--|:--|:--:|:--|
| **R1** | 生成延迟 / 排队（影游体验卡顿） | ★★★★ | **预生成优先**（§1.3/§4.1）：运行时只流式播放静态托管资产，生成不确定性移出关键路径；按需生成仅未来可选兜底；`loading` 态 + poster 过渡 |
| **R2** | 风格一致性（跨分支/跨段人物与基调漂移） | ★★★ | `styles.json` 统一风格锚点（§1.2 `styleAnchorId`）；固定 `refImageUrl` 关键帧；每段生成后人工风格审签（§4.1.4）；`cacheKey` 含 `styleAnchorId` 防混用 |
| **R3** | 版权合规（受版权素材/真实肖像/判定文本外泄） | ★★★★ | prompt 禁真实肖像/受版权素材/判定文本（§1.2）；所有 prompt/参考图人工预设审核（设计 §6.1）；生成资产走 `release-gate.md` 签字放行门控；内网静态托管不进公网 CDN（§1.3） |
| **R4** | 与一期文本层割裂（视频分支≠文本分支） | ★★★ | 视频 `variant` **由引擎侧解析、与 `renderAdapter` 同源**（§1.4/§3.3），保证视频分支=文本分支；并存而非替换（§2.2）；视频缺失→纯文本仍可完整游玩 |
| **R5** | 视频层越权读状态/评估谓词（违反脱耦红线） | ★★★★ | 解析在引擎侧、消费在视频侧 + import 黑名单 + `SceneSignal` 无判定字段 + `noStateWrite`/`decoupling` 架构约束测试（§1.4/§5.2） |
| **R6** | 连接器厂商/API 未知（当前全断） | ★★★ | 抽象 `VideoConnector` 接口 + `offlineConnector` 默认实现；启用后仅实现接口、回填 §4.1 清单，不波及游戏逻辑（知识缺口 K0） |
| **R7** | 音频层未建（警笛待补） | ★★ | 视频切黑转场先就位，警笛 SFX 预留 `audioNote`（§1.2），待音频层接入，不阻塞本期 |

---

## 7. 知识缺口 / 待主理人确认项（Handoff）

> **🔴 脱耦红线（已写入 §1.4，与主理人/文策渊对齐）**：视频层**永不接触 `integrity`/`flags`，永不评估 `integrityGe50AndNoFlags` 等谓词，永不持有判定逻辑**；CP4-4 与 CP5-1 的分支选择统一为「引擎解析 `variant` 驱动」。该红线为硬约束，不为例外，类型层（`SceneSignal` 无判定字段 + import 黑名单）与 CI（`decoupling.test.ts`）双重保证。

| # | 缺口 / 待确认 | 处置建议 |
|:--|:--|:--|
| K0 | 云端视频连接器厂商 / API / 配额模型未知（用户将开启） | 本文以抽象接口 + 离线默认实现规划；启用后由 §4.1 清单回填，不臆造 API |
| K1 | **节点 id 已裁定**：酒驾 = `CP4-4`（选项 B `setFlags:["drunkDriving"]`），`CP5-1` = 纪检约谈分流节点（`branch` pathA/pathB）。任务书「CP5-1 酒驾节点」为笔误，内容侧 scoping §0 已勘误 | 命名已统一为「CP4-4 酒驾警笛节点」「CP5-1 纪检分流节点」；本文两例皆保留，分支机制统一为 `variant` 驱动 |
| K2 | 垂直切片最终选哪 1–2 个高光场景 | 建议：① CP4-4 酒驾→醉驾报告（强示范「一票否决→视频分支」）；② CP5-1 分流（强示范「引擎解析 `variant`→分支」）；可加终局 E6 升华 |
| K3 | 信创内网对 `<video>` 静态托管 / 自动播放 / 静音策略的具体限制 | 需与发布环境确认；占位方案已规避外链，影响面低 |
| K4 | 音频层（R7 警笛）排期 | 不阻塞本期；影视化切黑转场先行 |
| K5 | `release-gate.md` 签字放行门控是否需扩展「AI 生成视频资产合规审签」条目 | 建议扩展（R3），与主理人/quality-lead 对齐 |
| K6 | 占位字幕 / prompt 文案模板（纯氛围，不含脚本/对话/法规） | 文策渊可配合起草模板文档供党建部定稿；我方不写判定/法规（设计 §6.1） |

---

## 8. 附：本期不写代码声明

按主理人铁律，本 scoping 阶段**仅产出本文档**，不在 `src/` 写入任何实现文件（含占位骨架）。上述所有 TypeScript 片段均为**设计草案 / 接口契约**，用于对齐技术路线；落地实现待主理人批准 scoping 后，由 sprint 计划拆 Story 再按「验证驱动」实现。仓库**不提交**。

---

> **文档结束** — 第二期 AI 影视化技术路线 v1.1（勘误版）：① 视频生成管线（连接器抽象 / 预生成优先 / 缓存 / **引擎侧解析·视频层只收路由键的解耦接口**）；② 交互分支视频运行时（并存方案 / 占位即默认态）；③ 垂直切片（**CP4-4 酒驾警笛节点** + **CP5-1 纪检分流**，零改状态机，分支统一 `variant` 驱动）；④ 连接器/额度路线（离线占位→无缝切真）；⑤ 质量门对齐（typecheck/test/build + 解耦黑名单单测/集成测试）；⑥ 风险与缓解（R1–R7）。核心结论：**影视化是表现层升维，状态机一行不动，视频层只读已解析的 `variant`、绝不回写、绝不读状态**。
