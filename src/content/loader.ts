/**
 * loader.ts —— 内容加载 + 不变量校验（浏览器可玩，零 node:* 依赖）
 *
 * 生产级改进（spike → 生产）：
 *   1. 去除 import 中的 .ts 后缀
 *   2. 内容路径现为 content/v3/chapters/（模块2 v3.2；旧 v1.2 在 content/chapters/ 保留不加载）
 *   3. 内容加载改用 Vite `import.meta.glob` 在构建期静态聚合（S3.8）
 *      —— 彻底去掉 node:fs 读盘路径，浏览器运行时不再有 node:* 依赖，
 *         解决「真实浏览器初始化即崩 + 构建 node:* externalize 告警」。
 *   4. 内容不变量校验（checkContentInvariants）纯内存，不碰 fs，保持完全不变。
 *
 * 模块2（v3.2 内容整合，2026-09-09）：
 *   - 章节内容切换到 content/v3/chapters/（36 CP，v3.2 剧本重构版）；
 *     旧 v1.2 内容（content/chapters/）保留在仓库但不再加载。
 *   - 新增聚合：暗线（darklines.json）、NPC 内心戏（innerVoice.json）、
 *     结局判定矩阵（rules/ending-matrix.json）。
 *   - 不变量⑤规则 id 合法集扩为 a-h；新增不变量⑦（暗线/内心戏引用合法性）。
 *
 * Schema 校验（validateAllSchemas 等）已拆到 dev/CI-only 模块
 * `src/content/validateContent.ts`，该模块含 node:* 静态导入，但仅被
 * 测试/CI 引入，app 入口（main.tsx）不引入，故不进入浏览器 rollup 图，
 * 构建期零 node:* 告警。
 *
 * 迁移来源：src/spike/loader.ts（S1.5）/ src/content/loader.ts（S3.7）
 */
import type {
  ChapterContent,
  DarkLine,
  DarkLinesContent,
  EndingMatrixContent,
  InnerVoice,
  InnerVoicesContent,
  Option,
  RulesContent,
} from '../core/types';
import { PREDICATES } from '../core/predicates';

// ============================================================================
// 构建期静态聚合（S3.8：替代 node:fs 读盘，浏览器零依赖）
// ============================================================================

/**
 * 章节内容：构建期由 Vite `import.meta.glob` 急切（eager）打包进产物。
 * 键为相对路径（如 '../../content/v3/chapters/chapter1.json'），值即 JSON 默认导出。
 */
const chapterModules = import.meta.glob('../../content/v3/chapters/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, ChapterContent>;

/**
 * 规则表：构建期静态聚合（与章节同源方案，避免 tsconfig 开启 resolveJsonModule）。
 */
const rulesModules = import.meta.glob('../../content/rules.json', {
  eager: true,
  import: 'default',
}) as Record<string, RulesContent>;

/** 暗线片段（v3.2：8 条，二周目解锁；D6 一周目当场触发） */
const darklinesModules = import.meta.glob('../../content/v3/darklines/darklines.json', {
  eager: true,
  import: 'default',
}) as Record<string, DarkLinesContent>;

/** NPC 内心戏（v3.2：15 条，三周目解锁） */
const innerVoiceModules = import.meta.glob('../../content/v3/innerVoice/innerVoice.json', {
  eager: true,
  import: 'default',
}) as Record<string, InnerVoicesContent>;

/** 结局判定矩阵（v3.1 审核口径） */
const endingMatrixModules = import.meta.glob('../../content/v3/rules/ending-matrix.json', {
  eager: true,
  import: 'default',
}) as Record<string, EndingMatrixContent>;

/** 从 glob 键中提取章节号（chapterN.json 的 N） */
function chapterNumberFromKey(key: string): number {
  const m = key.match(/chapter(\d+)\.json$/i);
  return m ? Number(m[1]) : Number.POSITIVE_INFINITY;
}

// ============================================================================
// 内容加载
// ============================================================================

/**
 * 已加载的全部内容（loadContent 返回值）。
 * chapters/rules 为 v1.2 即有契约；darklines/innerVoices/endingMatrix 为 v3.2 模块2 新增。
 */
export interface LoadedContent {
  chapters: ChapterContent[];
  rules: RulesContent;
  /** 暗线片段（8 条，按 condition + unlockPlaythrough 触发） */
  darklines: DarkLine[];
  /** NPC 内心戏（15 条，三周目解锁，按 choicePoint 关联） */
  innerVoices: InnerVoice[];
  /** 结局判定矩阵（v3.1 审核口径） */
  endingMatrix: EndingMatrixContent;
}

/**
 * 加载全部已存在的章节内容 + 规则表 + 暗线 + 内心戏 + 结局判定矩阵。
 *
 * 通过 `import.meta.glob` 在构建期聚合，浏览器运行时无需 node:fs。
 * glob 返回对象按键名无序，故按文件名章节号（1-5）升序排序后 push，
 * 保持与旧 `ALL_CHAPTER_FILES` 顺序一致；缺失章节沿用 gracefully 跳过语义
 * （当前 5 章齐全，glob 仅含存在的文件，天然跳过不存在者）。
 */
export function loadContent(): LoadedContent {
  const chapters: ChapterContent[] = [];

  const sortedKeys = Object.keys(chapterModules)
    .filter((k) => /chapter\d+\.json$/i.test(k))
    .sort((a, b) => chapterNumberFromKey(a) - chapterNumberFromKey(b));

  for (const key of sortedKeys) {
    const ch = chapterModules[key];
    if (ch && typeof ch.chapter === 'number') {
      // 归一化（模块3）：内容 JSON 不在 CP 上冗余 chapter 字段，加载时注入所属章节号，
      // 供路由分章模式的章界检测（章节页/接力存档）与渲染投影（ChapterView 章节头）使用。
      for (const cp of ch.choicePoints) {
        if (typeof cp.chapter !== 'number') cp.chapter = ch.chapter;
      }
      chapters.push(ch);
    }
  }

  const rulesKey = Object.keys(rulesModules)[0];
  if (!rulesKey) {
    throw new Error('[loader] content/rules.json 未聚合到产物，构建期 import.meta.glob 失败');
  }
  const rules = rulesModules[rulesKey];

  const darklinesKey = Object.keys(darklinesModules)[0];
  if (!darklinesKey) {
    throw new Error('[loader] content/v3/darklines/darklines.json 未聚合到产物');
  }
  const darklines = darklinesModules[darklinesKey].darklines;

  const innerVoiceKey = Object.keys(innerVoiceModules)[0];
  if (!innerVoiceKey) {
    throw new Error('[loader] content/v3/innerVoice/innerVoice.json 未聚合到产物');
  }
  const innerVoices = innerVoiceModules[innerVoiceKey].innerVoices;

  const endingMatrixKey = Object.keys(endingMatrixModules)[0];
  if (!endingMatrixKey) {
    throw new Error('[loader] content/v3/rules/ending-matrix.json 未聚合到产物');
  }
  const endingMatrix = endingMatrixModules[endingMatrixKey];

  return { chapters, rules, darklines, innerVoices, endingMatrix };
}

// ============================================================================
// 内容不变量校验（设计 §5.3 CI 闸门）
// ============================================================================

/**
 * 内容不变量校验（设计 §5.3 CI 闸门）：
 *
 *   ① 死局防护：任何选项集移除被规则 c 命中的选项后 ≥ 1；基础选项集额外 ≥ 2
 *      （变体允许单选项漏斗，如 CP4-1B.afterAccept；v3.2 调整）
 *   ② CP4-4.A 含 alwaysAvailable（酒驾一票否决须永不锁）
 *   ③ 所有 variantWhen 引用的变体存在
 *   ④ 所有 lockedBy 引用的规则 id 合法（a-h）
 *   ⑤ 所有 rules.json 的 id 合法（a-h）
 *   ⑥ 所有 skipIf / presentIf / branch.when 引用的谓词 id 已在引擎注册；
 *      branch.use / branch.else 引用的变体存在
 *   ⑧ rules.json 每条规则的 effect 引用的 CP id 存在（nested/variantOf/locks）；
 *      nested 目标还须声明 nestedWhen+非空 nested；locks 的选项 id 须存在于该 CP 任一选项集
 *   ⑨ 死规则检查：e-h 每条承诺升级锁定规则至少被一个选项的 lockedBy 引用
 *   ⑩ presentIf 静态可达性（已知谓词白名单硬编码可达性表）：
 *      qianfangTriggered 要求 CP3-3 在其前；receivedCountGte1 要求其前有 received:true 选项；
 *      cp*_choseA 要求被引用 CP 在其前；其余已注册谓词恒可满足不检查
 *   （⑦ 暗线/内心戏引用合法性见 checkNarrativeInvariants，模块2 v3.2 新增）
 *
 * 纯内存校验，不依赖 node:fs（S3.8 保持一致，本函数完全不变）。
 *
 * @param chapters 全部章节内容
 * @param rules 规则表
 * @returns 违规描述列表（空数组 = 全部通过）
 */
export function checkContentInvariants(
  chapters: ChapterContent[],
  rules: RulesContent,
): string[] {
  const violations: string[] = [];
  const ruleIds = new Set(rules.rules.map((r) => r.id));

  for (const ch of chapters) {
    for (const cp of ch.choicePoints) {
      // 收集所有选项集（基础 + 各变体），标注是否为基础集
      const optionSets: Array<{ isBase: boolean; name: string; set: Option[] }> = [
        { isBase: true, name: 'base', set: cp.options },
      ];
      if (cp.variants) {
        for (const key of Object.keys(cp.variants)) {
          optionSets.push({ isBase: false, name: key, set: cp.variants[key].options });
        }
      }

      // ① 死局防护（v3.2 调整）：
      //   硬底线——任何选项集移除被规则 c 命中的选项后剩余 ≥ 1（保证不死局）；
      //   设计规范——基础选项集剩余 ≥ 2。
      //   （变体允许单选项漏斗：如 CP4-1B.afterAccept 刻意只留『进入包间』，
      //     体现 v3.2 承诺升级『前面怎么选，后面只能顺着走』。）
      for (const { isBase, name, set } of optionSets) {
        const lockable = set.filter((o) => (o.lockedBy ?? []).some((r) => r === 'c'));
        const remaining = set.length - lockable.length;
        if (remaining < 1) {
          violations.push(
            `[不变量①] ${cp.id}（${name}）移除锁定选项后剩余 0，存在死局`,
          );
        } else if (isBase && remaining < 2) {
          violations.push(
            `[不变量①] ${cp.id}（base）移除锁定选项后剩余 ${remaining} < 2，违反基础选项集设计规范`,
          );
        }

        // ④ 所有 lockedBy 引用的规则 id 合法
        for (const o of set) {
          for (const r of o.lockedBy ?? []) {
            if (!ruleIds.has(r)) {
              violations.push(`[不变量④] ${cp.id}.${o.id} 引用未定义规则 ${r}`);
            }
          }
        }
      }

      // ② CP4-4.A 含 alwaysAvailable
      if (cp.id === 'CP4-4') {
        const a = cp.options.find((o) => o.id === 'A');
        if (!a?.alwaysAvailable) {
          violations.push('[不变量②] CP4-4.A 缺少 alwaysAvailable（酒驾一票否决须永不锁）');
        }
      }

      // ③ 所有 variantWhen 引用的变体存在
      for (const vw of cp.variantWhen ?? []) {
        if (!cp.variants || !cp.variants[vw.use]) {
          violations.push(`[不变量③] ${cp.id} variantWhen 引用变体 ${vw.use} 不存在`);
        }
      }

      // ⑥ 谓词 id 合法性（S2.2 注册表护栏）
      // skipIf / presentIf / branch.when 必须引用已注册谓词；
      // branch.use / branch.else 必须指向本 CP 已有变体。
      if (cp.skipIf && !(cp.skipIf in PREDICATES)) {
        violations.push(`[不变量⑥] ${cp.id}.skipIf 引用未注册谓词 ${cp.skipIf}`);
      }
      if (cp.presentIf && !(cp.presentIf in PREDICATES)) {
        violations.push(`[不变量⑥] ${cp.id}.presentIf 引用未注册谓词 ${cp.presentIf}`);
      }
      if (cp.branch) {
        if (!(cp.branch.when in PREDICATES)) {
          violations.push(`[不变量⑥] ${cp.id}.branch.when 引用未注册谓词 ${cp.branch.when}`);
        }
        if (!cp.variants || !cp.variants[cp.branch.use]) {
          violations.push(`[不变量⑥] ${cp.id}.branch.use 引用变体 ${cp.branch.use} 不存在`);
        }
        if (!cp.variants || !cp.variants[cp.branch.else]) {
          violations.push(`[不变量⑥] ${cp.id}.branch.else 引用变体 ${cp.branch.else} 不存在`);
        }
      }
    }
  }

  // ⑤ 所有 rules.json 的 id 合法（a-h；e-h 为 v3.2 承诺升级锁定）
  const LEGAL_RULE_IDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  for (const r of rules.rules) {
    if (!LEGAL_RULE_IDS.includes(r.id)) {
      violations.push(`[不变量⑤] 规则 id 非法：${r.id}`);
    }
  }

  // —— 以下为跨 CP / 跨文件检查，先建全量索引 ——
  const allCps = chapters.flatMap((ch) => ch.choicePoints);
  const cpMap = new Map(allCps.map((cp) => [cp.id, cp]));

  /** 收集 CP 的全部选项（基础集 + 各变体 + 嵌套子选项） */
  const allOptionsOf = (cp: (typeof allCps)[number]): Option[] => [
    ...cp.options,
    ...Object.values(cp.variants ?? {}).flatMap((v) => v.options),
    ...(cp.nested ?? []),
  ];

  // ⑧ rules.json 每条规则的 effect 引用的 CP id 存在性
  for (const r of rules.rules) {
    if (r.effect.nested !== undefined) {
      const cp = cpMap.get(r.effect.nested);
      if (!cp) {
        violations.push(`[不变量⑧] 规则 ${r.id} effect.nested 引用不存在的选择点 ${r.effect.nested}`);
      } else if (cp.nestedWhen?.rule !== 'a' || (cp.nested?.length ?? 0) === 0) {
        violations.push(`[不变量⑧] 规则 ${r.id} effect.nested 目标 ${r.effect.nested} 未声明 nestedWhen(rule a)+非空 nested，嵌套子选项永不注入`);
      }
    }
    for (const cpId of r.effect.variantOf ?? []) {
      if (!cpMap.has(cpId)) {
        violations.push(`[不变量⑧] 规则 ${r.id} effect.variantOf 引用不存在的选择点 ${cpId}`);
      }
    }
    for (const [cpId, optId] of r.effect.locks ?? []) {
      const cp = cpMap.get(cpId);
      if (!cp) {
        violations.push(`[不变量⑧] 规则 ${r.id} effect.locks 引用不存在的选择点 ${cpId}`);
      } else if (!allOptionsOf(cp).some((o) => o.id === optId)) {
        violations.push(`[不变量⑧] 规则 ${r.id} effect.locks 引用 ${cpId} 不存在的选项 ${optId}`);
      }
    }
  }

  // ⑨ 死规则检查：e-h 每条承诺升级锁定规则至少被一个选项的 lockedBy 引用
  const lockedByRefs = new Set(
    allCps.flatMap((cp) => allOptionsOf(cp).flatMap((o) => o.lockedBy ?? [])),
  );
  for (const rid of ['e', 'f', 'g', 'h'] as const) {
    if (!lockedByRefs.has(rid)) {
      violations.push(`[不变量⑨] 规则 ${rid} 在全量内容中未被任何选项的 lockedBy 引用（死规则，永不触发）`);
    }
  }

  // ⑩ presentIf 静态可达性（已知谓词白名单硬编码可达性表）
  // 引用前序选择结果的谓词：谓词 id → 被引用的 CP id
  const CHOICE_PREDICATE_REFS: Record<string, string> = {
    cp2_2a_choseA: 'CP2-2A',
    cp4_1a_choseA: 'CP4-1A',
    cp4_2a_choseA: 'CP4-2A',
    cp4_1b_stayed: 'CP4-1B',
  };
  for (let i = 0; i < allCps.length; i++) {
    const cp = allCps[i];
    if (!cp.presentIf) continue;
    const priorCps = allCps.slice(0, i);
    if (cp.presentIf === 'qianfangTriggered') {
      if (!priorCps.some((p) => p.id === 'CP3-3')) {
        violations.push(`[不变量⑩] ${cp.id}.presentIf=qianfangTriggered 静态不可达：CP3-3 不在其之前`);
      }
    } else if (cp.presentIf === 'receivedCountGte1') {
      const priorReceived = priorCps.some((p) =>
        allOptionsOf(p).some((o) => o.effect?.received === true),
      );
      if (!priorReceived) {
        violations.push(`[不变量⑩] ${cp.id}.presentIf=receivedCountGte1 静态不可达：其之前无任何 received:true 选项`);
      }
    } else if (cp.presentIf in CHOICE_PREDICATE_REFS) {
      const refId = CHOICE_PREDICATE_REFS[cp.presentIf];
      if (!priorCps.some((p) => p.id === refId)) {
        violations.push(`[不变量⑩] ${cp.id}.presentIf=${cp.presentIf} 静态不可达：${refId} 不在其之前`);
      }
    }
    // 其余已注册谓词（关系值/周目/integrity 类）恒可满足，不检查
  }

  return violations;
}

/** 暗线条件可引用的状态键白名单（与 GameState 字段对齐；'always' 为恒真特殊键） */
const DARKLINE_CONDITION_KEYS = new Set([
  'receivedCount',
  'deepFallCount',
  'orgAttention',
  'wifeSuspicion',
  'wifeExpectation',
  'zhangweiTrust',
  'qianfangEntangle',
  'integrity',
  // 标志位（布尔比较）
  'drunkDriving',
  'gambling',
  'collusion',
  'leak',
  'lifeStyle',
  'defyInspect',
  'receivedSevere',
  // 特殊：恒触发（如 D8 结局判定前）
  'always',
]);

/**
 * 暗线 / 内心戏引用合法性校验（不变量⑦，模块2 v3.2 新增）：
 *   - darkline.chapter ∈ 1-5；unlockPlaythrough ∈ 1-3；condition.key 在状态键白名单内
 *   - innerVoice.choicePoint 必须存在于已加载章节的 CP 集合；unlockPlaythrough ∈ 1-3
 *
 * @param chapters 全部章节内容
 * @param darklines 暗线片段列表
 * @param innerVoices NPC 内心戏列表
 * @returns 违规描述列表（空数组 = 全部通过）
 */
export function checkNarrativeInvariants(
  chapters: ChapterContent[],
  darklines: DarkLine[],
  innerVoices: InnerVoice[],
): string[] {
  const violations: string[] = [];
  const cpIds = new Set(chapters.flatMap((ch) => ch.choicePoints.map((cp) => cp.id)));

  for (const dl of darklines) {
    if (dl.chapter < 1 || dl.chapter > 5) {
      violations.push(`[不变量⑦] 暗线 ${dl.id} 章节号非法：${dl.chapter}`);
    }
    if (dl.unlockPlaythrough < 1 || dl.unlockPlaythrough > 3) {
      violations.push(`[不变量⑦] 暗线 ${dl.id} 解锁周目非法：${dl.unlockPlaythrough}`);
    }
    if (!DARKLINE_CONDITION_KEYS.has(dl.condition.key)) {
      violations.push(`[不变量⑦] 暗线 ${dl.id} 条件键未注册：${dl.condition.key}`);
    }
  }

  for (const iv of innerVoices) {
    // 'ENDING' 为特殊挂点：结局判定画面的内心戏（如 IV-CZZ-ENDING 陈组长）
    if (iv.choicePoint !== 'ENDING' && !cpIds.has(iv.choicePoint)) {
      violations.push(`[不变量⑦] 内心戏 ${iv.id} 关联的选择点不存在：${iv.choicePoint}`);
    }
    if (iv.unlockPlaythrough < 1 || iv.unlockPlaythrough > 3) {
      violations.push(`[不变量⑦] 内心戏 ${iv.id} 解锁周目非法：${iv.unlockPlaythrough}`);
    }
  }

  return violations;
}
