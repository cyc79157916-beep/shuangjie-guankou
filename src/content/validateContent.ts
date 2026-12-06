/**
 * validateContent.ts —— JSON Schema 校验（dev / CI-only）
 *
 * 从 src/content/loader.ts（S3.7）拆出（S3.8）：
 *   - 原 loader.ts 顶部有 `import * as nodeFs from 'node:fs'` 等静态 node:* 导入，
 *     浏览器构建会被 externalize 为 __vite-browser-external，导致真实浏览器初始化即崩。
 *   - 把「仅 dev/CI 用到的 Schema 校验」整段迁移到本模块：含 node:* 静态导入，
 *     但**仅被测试 / CI 脚本引入**（见 tests/integration/chapter35.test.ts），
 *     app 入口 main.tsx 不引入 → 不进入浏览器 rollup 图 → 构建期零 node:* 告警。
 *
 * 浏览器运行时的内容加载已改为 import.meta.glob（见 loader.ts），本模块不参与。
 */
import * as nodeFs from 'node:fs';
import * as nodeUrl from 'node:url';
import * as nodePath from 'node:path';
import * as nodeModule from 'node:module';

const require = nodeModule.createRequire(import.meta.url);
const __dirname = nodePath.dirname(nodeUrl.fileURLToPath(import.meta.url));

// ============================================================================
// 路径常量
// ============================================================================

/**
 * 项目根目录。
 * src/content/validateContent.ts → 上两级为项目根。
 */
const ROOT = nodePath.join(__dirname, '..', '..');

/** Schema 目录 */
const SCHEMA_DIR = nodePath.join(ROOT, 'content', 'schema');

/** 章节内容目录（模块2 v3.2：切换到 v3 剧本） */
const CHAPTERS_DIR = nodePath.join(ROOT, 'content', 'v3', 'chapters');

/** v3 暗线/内心戏目录（模块2 v3.2 新增） */
const V3_DIR = nodePath.join(ROOT, 'content', 'v3');

/** v1.2 设计侧载体目录 */
const V12_DIR = nodePath.join(ROOT, 'content', 'v1.2');

/** 全部 5 章的文件名（3/5 章暂不存在时 gracefully 跳过） */
const ALL_CHAPTER_FILES = [
  'chapter1.json',
  'chapter2.json',
  'chapter3.json',
  'chapter4.json',
  'chapter5.json',
];

// ============================================================================
// JSON 加载工具
// ============================================================================

/** 读取并解析 JSON 文件 */
function loadJson<T>(p: string): T {
  return JSON.parse(nodeFs.readFileSync(p, 'utf-8')) as T;
}

// ============================================================================
// ajv 加载（可选依赖，未安装时降级为最小结构检查）
// ============================================================================

/** ajv 模块类型 */
interface AjvModule {
  new (o?: unknown): {
    compile: (s: unknown) => ((d: unknown) => boolean) & { errors?: unknown[] };
  };
}

/**
 * 尝试加载 ajv；未安装返回 null（零依赖运行降级）。
 * spike 修复#1：使用 createRequire + require('ajv') 兼容 ESM 环境。
 */
function loadAjv(): AjvModule | null {
  try {
    const mod = require('ajv') as { default?: AjvModule } & AjvModule;
    return mod.default ?? mod;
  } catch {
    return null;
  }
}

// ============================================================================
// Schema 校验
// ============================================================================

/** Schema 校验结果 */
export interface SchemaCheckResult {
  /** 被校验的文件路径 */
  file: string;
  /** Schema 名称 */
  schema: string;
  /** 是否通过 */
  ok: boolean;
  /** true = ajv 未安装，走降级检查 */
  skipped?: boolean;
  /** 错误信息列表 */
  errors: string[];
}

/**
 * 最小结构检查（ajv 未安装时降级用）。
 * 检查关键字段是否存在，不做完整 Schema 校验。
 */
function minimalCheck(file: string, schemaName: string): SchemaCheckResult {
  const data = loadJson<Record<string, unknown>>(file);
  const errors: string[] = [];

  if (schemaName === 'chapter') {
    const cps = data.choicePoints as unknown[];
    if (!Array.isArray(cps)) {
      errors.push('缺少 choicePoints 数组');
    } else {
      cps.forEach((cp, i) => {
        const c = cp as Record<string, unknown>;
        if (!c.id || !c.title || !c.narration) {
          errors.push(`choicePoints[${i}] 缺少 id/title/narration`);
        }
        if (!Array.isArray(c.options) || (c.options as unknown[]).length < 2) {
          errors.push(`choicePoints[${i}] options 不足 2`);
        }
      });
    }
  } else if (schemaName === 'regulations') {
    if (!Array.isArray(data.regulations)) errors.push('缺少 regulations 数组');
  } else if (schemaName === 'sideLines') {
    if (!Array.isArray(data.sideLines)) errors.push('缺少 sideLines 数组');
  } else if (schemaName === 'darklines') {
    const list = data.darklines as unknown[];
    if (!Array.isArray(list)) {
      errors.push('缺少 darklines 数组');
    } else {
      list.forEach((d, i) => {
        const item = d as Record<string, unknown>;
        if (!item.id || !item.title || !item.content) {
          errors.push(`darklines[${i}] 缺少 id/title/content`);
        }
        const cond = item.condition as Record<string, unknown> | undefined;
        if (!cond || typeof cond.key !== 'string' || typeof cond.op !== 'string') {
          errors.push(`darklines[${i}] 缺少 condition.key/op`);
        }
      });
    }
  } else if (schemaName === 'innerVoice') {
    const list = data.innerVoices as unknown[];
    if (!Array.isArray(list)) {
      errors.push('缺少 innerVoices 数组');
    } else {
      list.forEach((v, i) => {
        const item = v as Record<string, unknown>;
        if (!item.id || !item.npc || !item.choicePoint || !item.content) {
          errors.push(`innerVoices[${i}] 缺少 id/npc/choicePoint/content`);
        }
      });
    }
  }

  return { file, schema: schemaName, ok: errors.length === 0, skipped: true, errors };
}

/**
 * 校验单个文件（有 ajv 走完整 Schema，无 ajv 走最小结构检查）。
 *
 * spike 修复#1 防回归：ajv v8 的 validate(data) 直接返回 boolean
 */
function checkOne(
  file: string,
  schemaName: string,
  ajvMod: AjvModule | null,
): SchemaCheckResult {
  // darklines / innerVoice 暂无独立 schema 文件，恒走最小结构检查
  if (schemaName === 'darklines' || schemaName === 'innerVoice') {
    return minimalCheck(file, schemaName);
  }
  if (!ajvMod) return minimalCheck(file, schemaName);

  try {
    const ajv = new ajvMod({ allErrors: true, strict: false });

    // 按 schemaName 取对应 schema 文件
    const schemaFile =
      schemaName === 'chapter' ? nodePath.join(SCHEMA_DIR, 'chapter.schema.json')
      : schemaName === 'regulations' ? nodePath.join(SCHEMA_DIR, 'regulations.schema.json')
      : nodePath.join(SCHEMA_DIR, 'sideLines.schema.json');

    const schemaObj = loadJson(schemaFile);
    const validate = ajv.compile(schemaObj);
    const data = loadJson(file);

    // spike 修复#1：ajv v8 的 validate(data) 直接返回 boolean
    const valid = validate(data) as boolean;

    const errors = valid
      ? []
      : ((validate.errors ?? []) as Array<{ instancePath: string; message?: string }>).map(
          (e) => `${e.instancePath} ${e.message ?? ''}`,
        );

    return { file, schema: schemaName, ok: valid, errors };
  } catch (e) {
    return { file, schema: schemaName, ok: false, errors: [`ajv 校验异常：${(e as Error).message}`] };
  }
}

/**
 * 校验设计侧既有载体 + 生产内容，证明 schema 可用。
 * 校验范围：regulations.json / sideLines.json / chapter1-5.json
 *
 * 本函数为 dev/CI 校验入口（被 tests/integration/chapter35.test.ts 调用），
 * 浏览器运行时不会走到（main.tsx 不引入本模块）。
 */
export function validateAllSchemas(): SchemaCheckResult[] {
  const ajvMod = loadAjv();
  const results: SchemaCheckResult[] = [];

  results.push(checkOne(nodePath.join(V12_DIR, 'regulations.json'), 'regulations', ajvMod));
  results.push(checkOne(nodePath.join(V12_DIR, 'sideLines.json'), 'sideLines', ajvMod));

  // v3.2 暗线 / NPC 内心戏（最小结构检查；暂无独立 schema 文件）
  results.push(checkOne(nodePath.join(V3_DIR, 'darklines', 'darklines.json'), 'darklines', ajvMod));
  results.push(checkOne(nodePath.join(V3_DIR, 'innerVoice', 'innerVoice.json'), 'innerVoice', ajvMod));

  // 校验已存在的章节（缺失则跳过）
  for (const file of ALL_CHAPTER_FILES) {
    const path = nodePath.join(CHAPTERS_DIR, file);
    if (nodeFs.existsSync(path)) {
      results.push(checkOne(path, 'chapter', ajvMod));
    }
  }

  return results;
}
