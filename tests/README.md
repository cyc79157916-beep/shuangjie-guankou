# 测试框架 · 《双节·关口》

> **版本**：v1.0（脚手架）
> **编制**：程基岩（Cheng Jiyan）
> **日期**：2026-07-19
> **关联**：`MVP技术方案-v1.2.md` §5；`spike-验证报告.md`；`epics.md` E7

---

## 1. 目录结构

```
tests/
├── vitest.config.ts           # Vitest 配置（覆盖率门禁/别名/超时）
├── ci.yml                     # CI 流水线配置（GitHub Actions / npm scripts）
├── pre-commit.sh              # pre-commit hook 脚本（spike 风险#4 缓解）
├── runInvariants.ts           # 不变量校验独立脚本（pre-commit 调用）
├── README.md                  # 本文件
│
├── helpers/                   # 测试工具（可复用，不依赖引擎实现）
│   ├── stateEnumerator.ts     # 状态穷举器（enumerateChoices / cartesianMerge）
│   ├── invariantChecker.ts    # 不变量校验器（5 项 CI 闸门，spike loader.ts 升级）
│   ├── schemaValidator.ts     # JSON Schema 校验器（ajv v8 API，spike 修复#1 防回归）
│   └── contentCoverage.ts     # 内容节点覆盖率探针（24 CP / 4 规则 / 6 结局覆盖统计）
│
├── unit/                      # 单元测试（引擎纯函数）
│   ├── stateEnumerator.test.ts  # ✅ 可立即运行（测试工具本身）
│   ├── invariantChecker.test.ts # ✅ 可立即运行（测试工具本身）
│   ├── state.test.ts            # ⏳ S1.3 完成后激活（StateStore 单测 + spike 修复#2 防回归）
│   └── ruleEngine.test.ts       # ⏳ S1.4 完成后激活（a/b/c/d 谓词 + 可用性 + a/d 不冲突）
│
├── integration/               # 集成测试（全路径推演 + 死局穷举）
│   └── noDeadEnd.test.ts        # ⏳ S1.3-S1.5+S3.4 完成后激活（59,049 状态穷举，spike validate.ts 移植）
│
├── e2e/                       # 端到端测试（Sprint 3+ 启用，Playwright）
│   └── (待创建)
│
└── fixtures/                  # 测试数据
    └── sampleStates.ts          # 状态向量样本（清廉/债务/酒驾/深陷等）+ P1-P9 路径
```

---

## 2. 三层测试架构

| 层 | 目录 | 测试对象 | 运行命令 | 何时启用 |
|:---|:---|:---|:---|:---|
| **Unit** | `tests/unit/` | 引擎纯函数（state / ruleEngine / endingJudge / loader） | `npm run test:unit` | Sprint 1 起 |
| **Integration** | `tests/integration/` | 全路径推演 + 死局穷举 + 不变量 | `npm run test:integration` | Sprint 1 末起 |
| **E2E** | `tests/e2e/` | 浏览器端到端（5 章通关 / 存档 / 总结） | `npm run test:e2e` | Sprint 3+ |

---

## 3. 测试工具说明

### 3.1 stateEnumerator.ts（状态穷举器）

从 spike `validate.ts` 的 `enumerateChoices` 升级。给定选择点列表，枚举所有选项组合（笛卡尔积）。

```typescript
import { enumerateChoices, cartesianMerge } from '../helpers/stateEnumerator';

// 第1章 4 选择点 × 3 选项 = 81 组合
const ch1Combos = enumerateChoices(ch1.choicePoints);
// 第2章 6 选择点 × 3 选项 = 729 组合
const ch2Combos = enumerateChoices(ch2.choicePoints);
// 笛卡尔积：81 × 729 = 59,049 个"进入第4章前"状态
const allCombos = cartesianMerge(ch1Combos, ch2Combos);
```

### 3.2 invariantChecker.ts（不变量校验器）

从 spike `loader.ts` 的 `checkContentInvariants` 升级。五项不变量（设计 §5.3 CI 闸门）：

| 不变量 | 说明 |
|:---|:---|
| ① | 移除锁定选项后剩余可用 ≥ 2（无死局下限） |
| ② | CP4-4.A 含 alwaysAvailable（酒驾一票否决永不锁） |
| ③ | variantWhen 引用的变体存在 |
| ④ | lockedBy 引用的规则 id 合法 |
| ⑤ | rules.json 的 id 合法（a/b/c/d） |

同时被 `loader`（运行时）和测试（CI 闸门）复用。

### 3.3 schemaValidator.ts（Schema 校验器）

从 spike `loader.ts` 的 Schema 校验升级。使用 ajv v8 API（spike 修复#1 防回归）。

```typescript
// spike 修复#1 核心：ajv v8 的 validate(data) 返回 boolean
const valid = validate(data) as boolean;  // ✅ 正确
// const valid = validate(data).valid;    // ❌ ajv v6 旧 API，spike 已修复
```

### 3.4 contentCoverage.ts（内容节点覆盖率探针）

Vitest 原生覆盖率只覆盖代码行/分支，无法度量"内容节点"覆盖。本探针统计测试实际触发的：
- 选择点 × 选项（全部 ~24 CP × A/B/C）
- 规则（a/b/c/d）
- 结局（E1-E6）

CI 门禁：内容节点覆盖率 ≥ 95%。

---

## 4. 可立即运行的测试

以下两个测试不依赖引擎代码，仅测试工具本身，可立即运行：

```bash
# 安装 vitest 后
npx vitest run tests/unit/stateEnumerator.test.ts
npx vitest run tests/unit/invariantChecker.test.ts
```

---

## 5. 激活时序

| 测试文件 | 激活条件 | 对应 Story |
|:---|:---|:---|
| `stateEnumerator.test.ts` | ✅ 已可用 | S7.1 |
| `invariantChecker.test.ts` | ✅ 已可用 | S7.1 |
| `state.test.ts` | S1.3 完成后取消注释 import | S7.2a |
| `ruleEngine.test.ts` | S1.4 完成后取消注释 import | S7.2a |
| `noDeadEnd.test.ts` | S1.3-S1.5 + S3.4 完成后取消注释 import | S7.3 |
| `endingJudge.test.ts` | S2.3 完成后创建 | S7.2b |
| `loader.test.ts` | S1.5 完成后创建 | S7.2b |

激活方式：打开测试文件，取消 `import` 注释，将 `describe.skip` 改为 `describe`，取消测试体注释。

---

## 6. CI 集成方案

### 方案 A：GitHub Actions（推荐，如有 CI 服务器）

配置文件：`tests/ci.yml` → 复制至 `.github/workflows/ci.yml`

流水线步骤：
1. `npm ci`（锁定依赖，spike 风险#3 缓解）
2. `npm run typecheck`
3. `npm run lint`
4. `npm run test:unit`
5. `npm run test:integration`（含穷举验证）
6. `npm run test:coverage`
7. 覆盖率阈值检查（lines/branches ≥ 90%）

### 方案 B：npm scripts（内网/无 CI 服务器）

在 `package.json` 中配置：

```json
{
  "scripts": {
    "test": "vitest run",
    "test:unit": "vitest run tests/unit/",
    "test:integration": "vitest run tests/integration/",
    "test:coverage": "vitest run --coverage",
    "precommit": "npm run typecheck && npm run test:unit && npm run test:integration",
    "prepush": "npm run precommit && npm run test:coverage"
  }
}
```

手动跑全量验证：`npm run prepush`

---

## 7. pre-commit hook 方案（spike 风险#4 缓解）

### 安装方式

**方案 A（husky + lint-staged，推荐）**：

```bash
npm install -D husky lint-staged
npx husky init
echo "npx lint-staged" > .husky/pre-commit
```

在 `package.json` 中配置 `lint-staged`：

```json
{
  "lint-staged": {
    "content/**/*.json": ["npx tsx tests/runInvariants.ts"],
    "src/**/*.{ts,tsx}": ["npx tsc --noEmit", "npx eslint --fix"]
  }
}
```

**方案 B（原生 git hook，零依赖）**：

```bash
cp tests/pre-commit.sh .git/hooks/pre-commit
chmod +x .git/hooks/pre-commit
```

### 效果

- 内容 JSON 变更 → 自动跑不变量校验（5 项 CI 闸门）
- TS 文件变更 → 自动跑类型检查
- 校验失败 → 阻断提交

---

## 8. spike 风险缓解对应

| spike 风险 | 缓解措施 | 对应文件 |
|:---|:---|:---|
| #1 CP5-4 presentIf 未穷举 | `noDeadEnd.test.ts` 中 G/H 测试用例（Sprint 7.3 激活） | `tests/integration/noDeadEnd.test.ts` |
| #2 定点迭代收敛性 | `state.test.ts` 中收敛断言测试（Sprint 7.2 激活） | `tests/unit/state.test.ts` |
| #3 ajv 版本兼容 | `schemaValidator.ts` 锁定 v8 API + `ci.yml` 用 `npm ci` | `tests/helpers/schemaValidator.ts`, `tests/ci.yml` |
| #4 内容编辑不变量保障 | `pre-commit.sh` + `runInvariants.ts` + `invariantChecker.ts` | `tests/pre-commit.sh`, `tests/runInvariants.ts` |

---

## 9. spike 修复防回归

| spike 修复 | 防回归测试 | 位置 |
|:---|:---|:---|
| #1 ajv v8 API | schemaValidator.ts 用 `validate(data) as boolean` | `tests/helpers/schemaValidator.ts` |
| #2 cleanLine 含 !humanDebt | `state.test.ts`: "cleanLine=true 时 humanDebt 必为 false" | `tests/unit/state.test.ts` |
| #2 cleanLine 含 !humanDebt | `noDeadEnd.test.ts`: "a/d 一致性反例数 = 0" | `tests/integration/noDeadEnd.test.ts` |

---

## 10. package.json 测试依赖（参考）

```json
{
  "devDependencies": {
    "vitest": "^2.0.0",
    "@vitest/coverage-v8": "^2.0.0",
    "ajv": "^8.17.1",
    "tsx": "^4.16.2",
    "typescript": "^5.4.5",
    "eslint": "^9.0.0",
    "husky": "^9.0.0",
    "lint-staged": "^15.0.0"
  }
}
```

> 注：ajv 版本锁定 v8（spike 风险#3）；package-lock.json 必须入库；CI 用 `npm ci` 安装。

---

> **文档结束** — 测试框架脚手架已就位。两个测试可立即运行验证工具本身；引擎测试模板待 S1.3-S1.5 完成后激活。spike 4 风险 + 2 修复均有对应缓解/防回归措施。
