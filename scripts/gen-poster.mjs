#!/usr/bin/env node
/** 生成《双节·关口》推广海报用二维码：整数倍缩放（scale 6、margin 2 模块），模块边缘锐利，保证可扫 */
import QRCode from 'qrcode';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const OUT_DIR = 'output/posters';
const PLAY_URL = 'https://shuangjie-guankou.app.workbuddy.host/?channel=wechat-poster-2026';

mkdirSync(OUT_DIR, { recursive: true });

await QRCode.toFile(path.join(OUT_DIR, 'poster-qr.png'), PLAY_URL, {
  scale: 6,          // 每模块 6px，整数倍不重采样
  margin: 2,         // 2 模块静区
  errorCorrectionLevel: 'M',
  color: { dark: '#1a1a1a', light: '#ffffff' },
});
console.log('[qr] 已生成 output/posters/poster-qr.png ->', PLAY_URL);
