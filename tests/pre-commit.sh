#!/bin/bash
# pre-commit hook · 《双节·关口》
#
# spike 风险#4 缓解：内容 JSON 变更时自动跑不变量校验 + Schema 校验
#
# 安装方式（S7.4 实现）：
#   方案 A（husky + lint-staged，推荐）：
#     npm install -D husky lint-staged
#     npx husky init
#     echo "npx lint-staged" > .husky/pre-commit
#     # 在 package.json 中配置 lint-staged（见下方）
#
#   方案 B（原生 git hook，零依赖）：
#     cp tests/pre-commit.sh .git/hooks/pre-commit
#     chmod +x .git/hooks/pre-commit
#
# === husky + lint-staged 配置（package.json） ===
#
# {
#   "lint-staged": {
#     "content/**/*.json": [
#       "node -e \"const {checkContentInvariants} = require('./tests/helpers/invariantChecker.ts'); /* 运行不变量校验 */\"",
#       "npx tsx tests/runInvariants.ts"
#     ],
#     "src/**/*.{ts,tsx}": [
#       "npx tsc --noEmit",
#       "npx eslint --fix"
#     ],
#     "tests/**/*.{ts,tsx}": [
#       "npx eslint --fix"
#     ]
#   }
# }
#
# === 原生 git hook 逻辑（本脚本） ===

set -e

echo "🔍 pre-commit: 检查内容变更..."

# 检查是否有 content/ 目录下的 JSON 文件变更
CONTENT_CHANGED=$(git diff --cached --name-only --diff-filter=ACM | grep "^content/.*\.json$" || true)

if [ -n "$CONTENT_CHANGED" ]; then
  echo "📦 检测到内容文件变更："
  echo "$CONTENT_CHANGED"
  echo ""
  echo "🔍 运行内容不变量校验（spike 风险#4 缓解）..."

  # 运行不变量校验（需要 tsx 或 ts-node）
  if command -v npx &> /dev/null; then
    npx tsx tests/runInvariants.ts || {
      echo "❌ 内容不变量校验失败！请修复后再提交。"
      echo "   违规详情见上方输出。"
      exit 1
    }
    echo "✅ 内容不变量校验通过。"
  else
    echo "⚠️  tsx 不可用，跳过不变量校验（建议安装 tsx）。"
  fi
fi

# 检查是否有 src/ 或 tests/ 下的 TS 文件变更
TS_CHANGED=$(git diff --cached --name-only --diff-filter=ACM | grep -E "\.(ts|tsx)$" || true)

if [ -n "$TS_CHANGED" ]; then
  echo ""
  echo "🔧 运行 TypeScript 类型检查..."
  npx tsc --noEmit || {
    echo "❌ 类型检查失败！请修复后再提交。"
    exit 1
  }
  echo "✅ 类型检查通过。"
fi

echo ""
echo "✅ pre-commit 检查全部通过。"
