#!/usr/bin/env node
/**
 * gen-qrcode.mjs —— 入口二维码生成（模块7）
 *
 * 用法：
 *   DEPLOY_URL=https://example.com/shuangjie/ node scripts/gen-qrcode.mjs
 *   （DEPLOY_URL 未提供时使用占位地址，上线后重跑即可）
 *
 * 输出：release/qrcode.png（印刷/海报用）+ release/qrcode.svg（文档内嵌用）
 * 渠道参数：?channel=mid-autumn-2026（重构方案口径，便于后续按渠道统计）
 */
import QRCode from 'qrcode';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(fileURLToPath(import.meta.url)) + '/..';
const OUT_DIR = path.resolve(ROOT, 'release');

const DEPLOY_URL = process.env.DEPLOY_URL ?? 'https://example.com/shuangjie/';
const CHANNEL = process.env.CHANNEL ?? 'mid-autumn-2026';
const url = `${DEPLOY_URL}${DEPLOY_URL.includes('?') ? '&' : '?'}channel=${CHANNEL}`;

mkdirSync(OUT_DIR, { recursive: true });

await QRCode.toFile(path.join(OUT_DIR, 'qrcode.png'), url, {
  width: 800,
  margin: 2,
  errorCorrectionLevel: 'M',
});
const svg = await QRCode.toString(url, { type: 'svg', margin: 2 });
writeFileSync(path.join(OUT_DIR, 'qrcode.svg'), svg, 'utf8');

console.log('[qrcode] 目标 URL:', url);
console.log('[qrcode] 输出: release/qrcode.png + release/qrcode.svg');
if (!process.env.DEPLOY_URL) {
  console.log('[qrcode] ⚠️ 当前为占位地址；上线后请用 DEPLOY_URL=<正式地址> 重新生成');
}
