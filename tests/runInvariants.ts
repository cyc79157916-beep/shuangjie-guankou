/**
 * runInvariants.ts —— 内容不变量校验脚本（pre-commit hook 调用）
 *
 * spike 风险#4 缓解：内容 JSON 变更时自动跑不变量校验。
 *
 * 运行方式：
 *   npx tsx tests/runInvariants.ts
 *
 * 退出码：
 *   0 = 全部通过
 *   1 = 有违规（阻断提交）
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkContentInvariants, type InvariantChapter, type InvariantRule } from './helpers/invariantChecker';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
// 模块2 v3.2：内容源切换到 v3 剧本（36 CP）；旧 content/chapters/（v1.2）不再校验
const CHAPTERS_DIR = join(ROOT, 'content', 'v3', 'chapters');
const RULES_PATH = join(ROOT, 'content', 'rules.json');

function loadJson<T>(p: string): T {
  return JSON.parse(readFileSync(p, 'utf-8')) as T;
}

function main(): void {
  console.log('🔍 内容不变量校验（spike 风险#4 缓解）\n');

  // 加载全部章节
  const chapterFiles = readdirSync(CHAPTERS_DIR)
    .filter((f) => f.match(/^chapter\d+\.json$/))
    .sort();

  const chapters: InvariantChapter[] = chapterFiles.map((f) =>
    loadJson<InvariantChapter>(join(CHAPTERS_DIR, f)),
  );

  // 加载规则表
  let rules: InvariantRule[] = [];
  try {
    const rulesContent = loadJson<{ rules: InvariantRule[] }>(RULES_PATH);
    rules = rulesContent.rules;
  } catch {
    console.error('❌ 无法加载 rules.json');
    process.exit(1);
  }

  console.log(`   章节数：${chapters.length}`);
  console.log(`   规则数：${rules.length}`);

  // 运行不变量校验
  const violations = checkContentInvariants(chapters, rules);

  if (violations.length === 0) {
    console.log('\n✅ 内容不变量校验通过，0 处违规\n');
    process.exit(0);
  } else {
    console.error(`\n❌ 内容不变量校验失败，发现 ${violations.length} 处违规：\n`);
    for (const v of violations) {
      console.error(`   [不变量${v.invariant}] ${v.choicePoint ?? ''}.${v.option ?? ''}: ${v.message}`);
    }
    console.error('');
    process.exit(1);
  }
}

main();
