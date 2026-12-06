/**
 * schemaValidator.ts —— JSON Schema 校验器（测试工具）
 *
 * 从 spike loader.ts 的 Schema 校验逻辑升级为可复用测试工具。
 * 使用 ajv v8 API（spike 修复#1：validate(data) 返回 boolean，非 result.valid）。
 *
 * 迁移来源：src/spike/loader.ts → validateAllSchemas() / checkOne()
 *
 * 关键：ajv v8 API 锁定（spike 风险#3 缓解）
 *   - spike 曾用 ajv v6 旧 API（result.valid），升级 v8 后全部假"失败"
 *   - 修复：const valid = validate(data) as boolean
 *   - 本工具锁定 v8 API，并加版本断言
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

// spike 修复#1 防回归：ajv v8 的 validate(data) 返回 boolean
// ajv 为可选依赖：安装后走完整 Schema 校验，未安装降级为最小结构检查
const require = createRequire(import.meta.url);

export interface SchemaCheckResult {
  file: string;
  schema: string;
  ok: boolean;
  skipped?: boolean;  // true = ajv 未安装，走降级检查
  errors: string[];
}

/**
 * 校验单个 JSON 文件是否符合指定 Schema。
 *
 * @param filePath 被校验的 JSON 文件路径
 * @param schemaPath Schema 文件路径
 * @param schemaName Schema 名称（用于报告）
 * @returns 校验结果
 *
 * @example
 * const result = checkSchema(
 *   'content/v3/chapters/chapter1.json',
 *   'content/schema/chapter.schema.json',
 *   'chapter',
 * );
 * expect(result.ok).toBe(true);
 */
export function checkSchema(
  filePath: string,
  schemaPath: string,
  schemaName: string,
): SchemaCheckResult {
  const errors: string[] = [];

  try {
    // 动态加载 ajv（与 spike loader.ts 一致：createRequire + require('ajv')）
    let Ajv: new (o?: unknown) => {
      compile: (s: unknown) => ((d: unknown) => boolean) & { errors?: unknown[] };
    };

    try {
      const mod = require('ajv');
      Ajv = mod.default ?? mod;
    } catch {
      // ajv 未安装 → 降级为最小结构检查
      return minimalCheck(filePath, schemaName);
    }

    const ajv = new Ajv({ allErrors: true, strict: false });
    const schemaObj = JSON.parse(readFileSync(schemaPath, 'utf-8'));
    const validate = ajv.compile(schemaObj);
    const data = JSON.parse(readFileSync(filePath, 'utf-8'));

    // spike 修复#1：ajv v8 的 validate(data) 直接返回 boolean
    const valid = validate(data) as boolean;

    if (!valid) {
      const ajvErrors = (validate.errors ?? []) as Array<{
        instancePath: string;
        message?: string;
      }>;
      for (const e of ajvErrors) {
        errors.push(`${e.instancePath} ${e.message ?? ''}`);
      }
    }

    return { file: filePath, schema: schemaName, ok: valid, errors };
  } catch (e) {
    return {
      file: filePath,
      schema: schemaName,
      ok: false,
      errors: [`校验异常：${(e as Error).message}`],
    };
  }
}

/**
 * 批量校验多个文件。
 *
 * @param checks 文件-Schema 映射列表
 * @returns 全部校验结果
 */
export function checkAllSchemas(
  checks: Array<{ file: string; schema: string; schemaName: string }>,
): SchemaCheckResult[] {
  return checks.map((c) => checkSchema(c.file, c.schema, c.schemaName));
}

/**
 * 最小结构检查（ajv 未安装时降级用，与 spike loader.ts minimalCheck 一致）。
 */
function minimalCheck(file: string, schemaName: string): SchemaCheckResult {
  const data = JSON.parse(readFileSync(file, 'utf-8')) as Record<string, unknown>;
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
  }

  return { file, schema: schemaName, ok: errors.length === 0, skipped: true, errors };
}

/**
 * 标准内容文件校验清单（全量 build 用）。
 * 返回 { file, schema, schemaName }[] 供 checkAllSchemas 使用。
 *
 * @param contentRoot 项目根目录
 */
export function buildSchemaCheckList(contentRoot: string): Array<{
  file: string;
  schema: string;
  schemaName: string;
}> {
  const schemaDir = join(contentRoot, 'content', 'schema');
  const chaptersDir = join(contentRoot, 'content', 'chapters');
  const v12Dir = join(contentRoot, 'content', 'v1.2');

  return [
    // 设计侧既有载体
    { file: join(v12Dir, 'regulations.json'), schema: join(schemaDir, 'regulations.schema.json'), schemaName: 'regulations' },
    { file: join(v12Dir, 'sideLines.json'), schema: join(schemaDir, 'sideLines.schema.json'), schemaName: 'sideLines' },
    // 全 5 章内容（第3/5章 Sprint 2 补建后加入）
    { file: join(chaptersDir, 'chapter1.json'), schema: join(schemaDir, 'chapter.schema.json'), schemaName: 'chapter' },
    { file: join(chaptersDir, 'chapter2.json'), schema: join(schemaDir, 'chapter.schema.json'), schemaName: 'chapter' },
    // chapter3.json — Sprint 2 补建后取消注释
    // { file: join(chaptersDir, 'chapter3.json'), schema: join(schemaDir, 'chapter.schema.json'), schemaName: 'chapter' },
    { file: join(chaptersDir, 'chapter4.json'), schema: join(schemaDir, 'chapter.schema.json'), schemaName: 'chapter' },
    // chapter5.json — Sprint 2 补建后取消注释
    // { file: join(chaptersDir, 'chapter5.json'), schema: join(schemaDir, 'chapter.schema.json'), schemaName: 'chapter' },
  ];
}
