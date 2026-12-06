// src/presentation/renderAdapter.ts
// 适配点（S3.2 §5）：StoryRunner 输出 → FrameViewModel（纯函数，可单测）。
import type { StoryRunner, RenderView, RenderOption } from '../core/storyRunner';
import type { ChapterContent, DarkLine, GameState, InnerVoice, Option, FlagKey, LockRuleId, StageMonologue, StageMonologueTier } from '../core/types';
import { judgeEnding, ENDINGS } from '../core/endingJudge';
import { getInnerVoicesForCP, getTriggeredDarklines } from '../core/darklines';
import { ABSENT_SENTINEL, deriveState, INITIAL_INTEGRITY, SKIP_SENTINEL, getEffectiveOptions } from '../core/state';
import type { CurrentCP, FrameViewModel, InnerVoiceData, OptionCardData, EndingSummary, BranchReview, IntegrityPoint, RegulationEntry } from './types';
import { resolveRegulationRefs } from './regulations';

/**
 * 模块6 展示扩展数据（暗线 / 内心戏内容）。
 * 由页面层从 loadContent() 取出后随调用传入；缺席时投影自动跳过（向后兼容旧调用）。
 */
export interface DisplayExtras {
  darklines?: DarkLine[];
  innerVoices?: InnerVoice[];
}

/**
 * 锁定原因文案表：仅规则 c 实际置灰（ADR §4）。
 * 文案属内容层维护，tone 待党建工作部审批（美术 S3.1 §9 #3）。
 */
export const LOCK_REASONS: Record<LockRuleId, string> = {
  a: '',
  b: '',
  c: '退路已焊死，抽身之路关闭',
  d: '',
  // 2026-09-14 体验打磨：去掉「XX锁定：」规则名前缀，改纯叙事句（避免元信息出戏）
  e: '之前给过的面子，此刻让你开不了口',
  f: '之前答应过的人情，此刻让你无法反悔',
  g: '一次次的从众，此刻让你划不清界限',
  h: '家人渐起的疑心，此刻让你瞒不下去',
};

/** 单选项投影：RenderOption → OptionCardData（showTier 为辅助模式风险标注开关，模块6） */
export function mapOption(o: RenderOption, showTier?: boolean): OptionCardData {
  const locked = !o.available;
  return {
    id: o.option.id,
    type: o.option.type,
    text: o.option.text,
    locked,
    lockedReason: locked ? LOCK_REASONS[o.lockedBy ?? 'c'] : undefined,
    alwaysAvailable: o.option.alwaysAvailable ?? false,
    regulationRefs: o.option.regulationRefs,
    // 2026-09-14：后果时刻——选中后展示该选项的内心独白
    innerThought: o.option.innerThought,
    ...(showTier ? { showTier: true } : {}),
  };
}

/**
 * 阶段内心独白分档（P1-3）：取「min ≤ 当前廉洁值」的最高档。
 *
 * 各 CP 的阈值恒满足 clean.min ≥ flawed.min ≥ risk.min，故按 clean→flawed→risk
 * 降序取首个命中的档；若无任何档命中（理论上不会，因 risk.min=0 恒成立）则回退 risk。
 * 纯函数，可单测（tests/unit/stageMonologue.test.ts）。
 *
 * @param m 该 CP 的三档独白（阈值 + 文本）
 * @param integrity 当前廉洁值（0~100）
 * @returns 应选档位
 */
export function selectStageMonologueTier(m: StageMonologue, integrity: number): StageMonologueTier {
  let best: StageMonologueTier = 'risk';
  let bestMin = -Infinity;
  for (const tier of ['clean', 'flawed', 'risk'] as StageMonologueTier[]) {
    const min = m[tier].min;
    if (min <= integrity && min > bestMin) {
      best = tier;
      bestMin = min;
    }
  }
  return best;
}

/** RenderView + 嵌套标志 + 当前廉洁值 → CurrentCP 投影（纯函数，可单测） */
export function mapRenderView(
  rv: RenderView,
  ctx: {
    isNestedStep: boolean;
    integrity: number;
    state?: GameState;
    innerVoices?: InnerVoice[];
    darklines?: DarkLine[];
  },
): CurrentCP {
  // P1-3 阶段内心独白：按当前廉洁值投影对应档位文本（CP 无 stageMonologue 时为 undefined）。
  const staged = rv.cp.stageMonologue
    ? (() => {
        const tier = selectStageMonologueTier(rv.cp.stageMonologue, ctx.integrity);
        return { tier, text: rv.cp.stageMonologue[tier].text };
      })()
    : undefined;

  // 模块6 内心戏投影：三周目且当前 CP 命中时投影全部命中条目（同一 CP 可挂多条）。
  const innerVoices: InnerVoiceData[] | undefined =
    ctx.state && ctx.innerVoices
      ? (() => {
          const hits = getInnerVoicesForCP(ctx.innerVoices, rv.cp.id, ctx.state);
          return hits.length > 0
            ? hits.map((hit) => ({
                npc: hit.npc,
                sceneTitle: hit.sceneTitle,
                surfaceBehavior: hit.surfaceBehavior,
                content: hit.content,
              }))
            : undefined;
        })()
      : undefined;

  // 模块6 暗线提示角标：二周目起，当前章暗线中条件已成立者透出标题（零新增文案）。
  // 排除 unlockPlaythrough=1（D6 当场已展示）与 always 恒真条件（D8 定于结局判定前展示）。
  const darklineHints: CurrentCP['darklineHints'] =
    ctx.state && ctx.darklines
      ? (() => {
          const hits = getTriggeredDarklines(ctx.darklines, ctx.state, rv.cp.chapter ?? 0).filter(
            (dl) => dl.unlockPlaythrough >= 2 && dl.condition.key !== 'always',
          );
          return hits.length > 0 ? hits.map((dl) => ({ id: dl.id, title: dl.title })) : undefined;
        })()
      : undefined;

  return {
    id: rv.cp.id,
    chapter: rv.cp.chapter ?? 0,
    title: rv.cp.title,
    narration: rv.narration,
    detail: rv.cp.detail,
    isNestedStep: ctx.isNestedStep,
    stageMonologue: staged,
    innerVoices,
    darklineHints,
    options: rv.options.map((o) => mapOption(o, ctx.state?.playthrough.assistMode)),
  };
}

const EMPTY_CP: CurrentCP = {
  id: '',
  chapter: 0,
  title: '',
  narration: '',
  isNestedStep: false,
  options: [],
};

/**
 * 在章节内容中查找某选择点的某选项（含嵌套子选项与各变体选项集）。
 * 用于结局回顾时回填选项的展示文本与三档类型。
 */
function findOption(
  chapters: ChapterContent[] | undefined,
  cpId: string,
  optId: string,
): Option | undefined {
  if (!chapters) return undefined;
  for (const ch of chapters) {
    const cp = ch.choicePoints.find((c) => c.id === cpId);
    if (!cp) continue;
    const match = (opts: Option[] | undefined) => opts?.find((o) => o.id === optId);
    let o = match(cp.options);
    if (o) return o;
    if (cp.nested) {
      o = match(cp.nested);
      if (o) return o;
    }
    if (cp.variants) {
      for (const key of Object.keys(cp.variants)) {
        o = match(cp.variants[key].options);
        if (o) return o;
      }
    }
  }
  return undefined;
}

/**
 * 安全回放完整状态（供生效选项集解析使用）；不收敛时返回 null（调用方回退 findOption）。
 */
function safeDeriveState(
  acc: Record<string, string>,
  chapters: ChapterContent[] | undefined,
): GameState | null {
  if (!chapters) return null;
  try {
    return deriveState(acc, chapters);
  } catch {
    return null;
  }
}

/**
 * 安全回放：对累积选择集合派生状态，捕获定点迭代不收敛异常并回退到上一已知点。
 * deriveState 在 59,049 状态穷举中均收敛，此处仅为防御性兜底，避免单点异常破坏回顾渲染。
 */
function safeDerive(acc: Record<string, string>, chapters: ChapterContent[] | undefined, fallback: number): number {
  if (!chapters) return fallback;
  try {
    return deriveState(acc, chapters).integrity;
  } catch {
    return fallback;
  }
}

/**
 * 由最终状态 + 章节内容构建终局视图（EndingSummary）。
 *
 * - id/title/body 来自 judgeEnding + ENDINGS 定义；
 * - 关键选择回顾：遍历 state.choices（跳过 __SKIP__ 哨兵与嵌套子步键），
 *   回填选项文本、三档类型（type，供 EndingView .reveal-type 区分着色）与触发标志（flags）；
 * - 廉洁值轨迹（integrityTrack）：按选择序列逐点回放 deriveState，得到「风险曲线」数据源；
 * - 支线回顾：来自 judgeEnding 的 sideLineReview；
 * - 法规引用：从被选中选项聚合去重（regulationRefs），并解析为条目明细（regulationEntries）；
 * - 反思文案（reflection）：由「第一次失守」点数据驱动生成。
 *
 * @param state 最终游戏状态
 * @param chapters 章节内容（可选；提供时 keyChoices 携带 type/flags 与法规引用，并产出风险曲线）
 */
export function buildEndingSummary(
  state: GameState,
  chapters?: ChapterContent[],
  extras?: DisplayExtras,
): EndingSummary {
  const result = judgeEnding(state);
  const ending = ENDINGS[result.endingId];

  const keyChoices: BranchReview['keyChoices'] = [];
  const regulationSet = new Set<string>();

  // 廉洁值轨迹：起点 50（v3.1 口径）+ 逐选择点回放（含跳过哨兵与嵌套步，保证数值与引擎一致）
  const integrityTrack: IntegrityPoint[] = [
    { step: 0, cpId: 'initial', integrity: INITIAL_INTEGRITY, flagged: false },
  ];
  let acc: Record<string, string> = {};
  let step = 1;

  for (const [cpId, optId] of Object.entries(state.choices)) {
    // 缺席哨兵（路由分章接力：presentIf 为假整节未出现的已过 CP）：不进回顾、不进风险曲线
    if (optId === ABSENT_SENTINEL) continue;
    const isSkip = optId === SKIP_SENTINEL;
    const isNested = cpId.includes('#nested');
    const baseCpId = cpId.replace(/#nested$/, '');

    // 选项解析（v3.2 修复）：优先在「该选择做出时的生效选项集」中查找——
    // 用选择前状态解析 branch/variantWhen/e-h 锁定改写，保证 branch 变体
    // （如 CP4-2B afterRefuse/afterAccept）的文本与三档 type 准确；
    // 找不到时回退 findOption 全量搜索（嵌套/防御）。
    let opt: Option | undefined;
    if (!isSkip && chapters) {
      const cp = chapters.flatMap((c) => c.choicePoints).find((c) => c.id === baseCpId);
      if (cp && !isNested) {
        const prevState = safeDeriveState(acc, chapters);
        if (prevState) {
          opt = getEffectiveOptions(cp, prevState).find((o) => o.id === optId);
        }
      }
      if (!opt) opt = findOption(chapters, baseCpId, optId);
    }

    const flags = ((opt?.effect?.setFlags ?? []) as FlagKey[]).filter(Boolean);
    const flagged = flags.length > 0;

    // 关键选择回顾：仅收录真实父选项（跳过哨兵与嵌套子步键）
    if (!isSkip && !isNested) {
      keyChoices.push({
        cpId,
        optionId: optId,
        label: opt?.text ?? `${cpId}.${optId}`,
        ...(opt ? { type: opt.type } : {}),
        ...(flags.length ? { flags } : {}),
      });
      for (const ref of opt?.regulationRefs ?? []) regulationSet.add(ref);
      // 非稳妥选择同时展示场景关联条款，条款适用仍须满足其法定条件。
      if (opt && opt.type !== 'green') {
        const cp = chapters?.flatMap(c => c.choicePoints).find(c => c.id === baseCpId);
        for (const ref of cp?.regulationRefs ?? []) regulationSet.add(ref);
      }
    }

    // 回放累积选择，记录该步廉洁值（用于风险曲线）
    acc = { ...acc, [cpId]: optId };
    const integrity = safeDerive(acc, chapters, integrityTrack[integrityTrack.length - 1].integrity);
    integrityTrack.push({ step: step++, cpId, integrity, flagged });
  }

  // 结局级法规（ENDINGS 定义，只读）：保证「法规对照」与最终结局一致且非空。
  // 内容侧将 regulationRefs 标注在 ChoicePoint / 选项 / ENDINGS 多处，此处合并去重，
  // 仅取「玩家所选选项的法规引用」与「结局映射的法规引用」，避免把未触发的场景法条误列。
  for (const ref of ending.regulationRefs ?? []) regulationSet.add(ref);

  const regulationEntries: RegulationEntry[] = resolveRegulationRefs([...regulationSet]);
  const regulationRefs = regulationEntries.map(e => e.id);
  const reflection = buildReflection(keyChoices, ending.id);

  // 模块6：结局内心戏（三周目，'ENDING' 挂点）+ 第 5 章触发暗线（二周目，章末回顾条目）。
  // ⚠️ 必须用传入的「本局 state」投影——结果页读取时周目已推进，现算会错用下一周目。
  const endingHit = extras?.innerVoices
    ? getInnerVoicesForCP(extras.innerVoices, 'ENDING', state)[0]
    : undefined;
  const endingInnerVoice: InnerVoiceData | undefined = endingHit
    ? {
        npc: endingHit.npc,
        sceneTitle: endingHit.sceneTitle,
        surfaceBehavior: endingHit.surfaceBehavior,
        content: endingHit.content,
      }
    : undefined;
  const darklineIds = extras?.darklines
    ? getTriggeredDarklines(extras.darklines, state, 5)
        .filter((dl) => dl.unlockPlaythrough >= 2)
        .map((dl) => dl.id)
    : undefined;

  return {
    id: result.endingId,
    title: ending.title,
    body: ending.description,
    // 判定理由结构化投影（judgeEnding 已算出，此前被丢弃导致结局解释不到位）：
    // reason 全文 + 基础档 + 封顶/加重/组合调整 + 收受计数（派生 receivedSevere 展示用）。
    judgement: {
      reason: result.reason,
      baseTier: result.baseTier,
      adjustments: result.adjustments,
      repented: result.repented,
      receivedCount: state.receivedCount,
    },
    integrityTrack,
    branchReview: {
      keyChoices,
      sideLines: result.sideLineReview.lines,
      regulationRefs,
      regulationEntries,
    },
    reflection,
    endingInnerVoice,
    darklineIds,
  };
}

/**
 * 反思/结语文案（设计 §5.3「反思与重来」）。
 * 数据驱动：找出「第一次失守」（首个非 green 的关键选择），引导玩家回溯起点；
 * 若全程克制，则给予正向肯定。不进入 content/*.json，纯表现层生成。
 */
function buildReflection(
  keyChoices: BranchReview['keyChoices'],
  endingId: string,
): string {
  const firstFall = keyChoices.find((kc) => kc.type && kc.type !== 'green');
  if (firstFall) {
    return (
      `你的「第一次失守」出现在 ${firstFall.cpId}：「${firstFall.label}」。 ` +
      `此后每一步妥协都在结构性收窄退路——结局（${endingId}）并非一瞬间坠入，而是一次次微小让步的累积。 ` +
      `如果可以重来，也许最初的那次选择，就是改变的起点。`
    );
  }
  return (
    `全程守住底线，并非易事。双节的诱惑与人情往来中，你每一次都选择了克制。 ` +
    `这份清醒值得珍视，也请在未来继续保持——慎独慎微，方得始终。`
  );
}

/** 适配点：StoryRunner → 每帧数据视图（纯函数）。 */
export function toFrameViewModel(
  runner: StoryRunner,
  chapters?: ChapterContent[],
  extras?: DisplayExtras,
): FrameViewModel {
  const rv = runner.render();
  if (!rv) {
    // 剧情走完：计算结局并产出 endingSummary（S4 EndingJudge 接入，设计 §4）。
    return { currentCP: EMPTY_CP, endingSummary: buildEndingSummary(runner.getState(), chapters, extras) };
  }
  return {
    currentCP: mapRenderView(rv, {
      isNestedStep: runner.isNestedStep(),
      integrity: runner.getState().integrity,
      state: runner.getState(),
      innerVoices: extras?.innerVoices,
      darklines: extras?.darklines,
    }),
  };
}
