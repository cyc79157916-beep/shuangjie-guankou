/**
 * vitest.config.ts —— 《双节·关口》测试框架配置
 *
 * 三层测试结构：
 *   unit/        — 引擎纯函数单测（state / ruleEngine / endingJudge / loader）
 *   integration/ — 全路径推演 + 死局穷举不变量
 *   e2e/         — 浏览器端到端（Playwright，Sprint 3+ 启用）
 *
 * 覆盖率门禁：
 *   - lines / branches / functions ≥ 90%（引擎核心）
 *   - 内容节点覆盖率（choicePoint / option / rule / ending）≥ 95%（自定义探针，见 helpers/contentCoverage.ts）
 *
 * 使用方式：
 *   npm run test          — 全量测试
 *   npm run test:unit     — 仅单元测试
 *   npm run test:integration — 仅集成测试（含穷举）
 *   npm run test:coverage — 生成覆盖率报告
 */
import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@core': resolve(__dirname, '..', 'src', 'core'),
      '@content': resolve(__dirname, '..', 'src', 'content'),
      '@tests': resolve(__dirname),
    },
  },
  test: {
    // 测试目录
    include: [
      'tests/unit/**/*.test.ts',
      'tests/integration/**/*.test.ts',
    ],
    // 排除 e2e（需浏览器，单独跑）
    exclude: ['tests/e2e/**', 'node_modules/**'],

    // 环境：引擎核心用 node，UI 测试用 jsdom（Sprint 3+）
    environment: 'node',

    // 超时：穷举测试可能较慢，给 30s
    testTimeout: 30_000,

    // 覆盖率配置
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'html', 'json-summary'],
      reportsDirectory: 'tests/coverage-report',

      // 覆盖率采集范围：仅引擎核心 + 内容加载
      include: [
        'src/core/**/*.ts',
        'src/content/**/*.ts',
      ],
      exclude: [
        'src/core/types.ts',        // 类型定义，无逻辑
        'src/**/*.d.ts',
        'src/spike/**',             // spike 代码不计入生产覆盖率
      ],

      // 门禁阈值（CI 中强制）
      thresholds: {
        lines: 90,
        branches: 90,
        functions: 90,
        statements: 90,
      },
    },

    // 全局 setup（如有需要）
    // setupFiles: ['tests/helpers/setup.ts'],
  },
});
