import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => ({
  // 离线试玩包（2026-09-15）：--mode offline 时 JS/CSS 全部内联进 index.html，
  // 消除 file:// 直接打开时 Chrome 对 ES module 的 CORS 拦截；图片仍走 assets/ 相对路径
  plugins: [react(), ...(mode === 'offline' ? [viteSingleFile()] : [])],
  // 模块7：相对路径构建（E8 S8.2 口径），适配任意托管路径（含 KIMI 二级路径）；
  // 配合 HashRouter 无需服务端 SPA fallback
  base: './',
  build: {
    rollupOptions: {
      output: {
        // 模块7 性能：vendor 分包（react/router 长缓存），业务与内容 chunk 分离
        // （offline 模式下由 viteSingleFile 全部内联，manualChunks 不参与）
        manualChunks: mode === 'offline' ? undefined : {
          vendor: ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
  // 模块4：开发模式下将 /api 代理到后端（默认 3001），与 src/utils/api.ts 的 API_BASE 配套
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
  resolve: {
    alias: {
      '@core': resolve(__dirname, 'src', 'core'),
      '@content': resolve(__dirname, 'src', 'content'),
      '@presentation': resolve(__dirname, 'src', 'presentation'),
      '@persistence': resolve(__dirname, 'src', 'persistence'),
      '@tests': resolve(__dirname, 'tests'),
    },
  },
  test: {
    include: [
      'tests/unit/**/*.test.ts',
      'tests/integration/**/*.test.ts',
    ],
    exclude: ['tests/e2e/**', 'node_modules/**'],
    environment: 'node',
    testTimeout: 30_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'text-summary', 'html', 'json-summary'],
      reportsDirectory: 'tests/coverage-report',
      include: [
        'src/core/**/*.ts',
        'src/content/**/*.ts',
      ],
      exclude: [
        'src/core/types.ts',
        'src/**/*.d.ts',
        'src/spike/**',
      ],
      thresholds: {
        lines: 90,
        branches: 90,
        functions: 90,
        statements: 90,
      },
    },
  },
}));
