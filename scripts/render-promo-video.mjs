// 渲染《双节·关口》宣传动画：逐帧截图 promo-animation.html → ffmpeg 合成 MP4（配乐淡入淡出）
// 用法：node scripts/render-promo-video.mjs [--preview t1,t2,...]
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'output', 'promo-video');
const HTML = path.join(OUT, 'promo-animation.html');
const FRAMES = path.join(OUT, 'frames');
const MUSIC = path.join(ROOT, 'public', 'assets', 'audio', 'phase3', 'music', 'interrogation.wav');
const FPS = 30;

const ffmpeg = execFileSync('python', ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())']).toString().trim();

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
await page.goto(pathToFileURL(HTML).href);
await page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map((i) => i.decode()));
});
const duration = await page.evaluate(() => window.DURATION);

const previewArg = process.argv.indexOf('--preview');
if (previewArg > 0) {
  for (const t of process.argv[previewArg + 1].split(',').map(Number)) {
    await page.evaluate((t) => window.seek(t), t);
    await page.screenshot({ path: path.join(OUT, `preview-${t}.png`) });
  }
  await browser.close();
  process.exit(0);
}

fs.rmSync(FRAMES, { recursive: true, force: true });
fs.mkdirSync(FRAMES, { recursive: true });
const total = Math.round(duration * FPS);
for (let i = 0; i < total; i++) {
  await page.evaluate((t) => window.seek(t), i / FPS);
  await page.screenshot({ path: path.join(FRAMES, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 93 });
  if (i % 60 === 0) console.log(`frame ${i}/${total}`);
}
await browser.close();

const mp4 = path.join(OUT, '双节关口-宣传动画-竖屏.mp4');
execFileSync(ffmpeg, [
  '-y', '-framerate', String(FPS), '-i', path.join(FRAMES, 'f%05d.jpg'),
  '-i', MUSIC,
  '-filter_complex', `[1:a]atrim=0:${duration},afade=t=in:d=1.2,afade=t=out:st=${duration - 2.5}:d=2.5,loudnorm=I=-16:TP=-1.5,aresample=48000[a];[0:v]scale=out_range=tv,format=yuv420p[v]`,
  '-map', '[v]', '-map', '[a]',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'slow', '-movflags', '+faststart',
  '-c:a', 'aac', '-b:a', '160k', '-shortest', mp4,
], { stdio: 'inherit' });
console.log('done:', mp4);
