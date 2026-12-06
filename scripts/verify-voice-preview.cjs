const { chromium, expect } = require('@playwright/test');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch();
  const out = path.resolve('test-results/voice-preview');
  fs.mkdirSync(out, { recursive: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(() => {
      const Original = window.Audio;
      window.__voiceMedia = [];
      window.Audio = class extends Original {
        constructor(...args) { super(...args); window.__voiceMedia.push(this); }
      };
    });
    await page.goto(pathToFileURL(path.resolve('dist-offline/index.html')).href + '#/voice-preview');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('不同的声音，陪你走过双节。');
    await expect(page.getByRole('button', { name: '试听', exact: true })).toHaveCount(208);
    for (let i = 0; i < 5; i++) {
      await page.locator('.voice-preview li').nth(i).getByRole('button', { name: '试听', exact: true }).click();
      await expect(page.locator('.voice-preview [role=status]')).toContainText('正在播放');
      await expect.poll(() => page.evaluate(() => window.__voiceMedia.filter(a => a.src.includes('/voice/') || a.src.includes('/phase3/phase3-')).at(-1).currentTime)).toBeGreaterThan(0);
      const media = await page.evaluate(() => window.__voiceMedia.map(a => ({ paused: a.paused, duration: a.duration })));
      if (!(media.at(-1).duration > 3) || media.slice(0, -1).some(a => !a.paused)) throw Error('Invalid media or overlapping voice');
    }
    await page.getByRole('button', { name: '试听', exact: true }).nth(25).click();
    await expect(page.locator('.voice-preview [role=status]')).toContainText('正在播放');
    await expect.poll(() => page.evaluate(() => window.__voiceMedia.at(-1).currentTime)).toBeGreaterThan(0);
    await page.getByRole('button', { name: '声音设置', exact: true }).click();
    await page.getByRole('checkbox', { name: '开启声音' }).uncheck();
    await expect(page.locator('.voice-preview [role=status]')).toContainText('点击任一样段');
    if (!await page.evaluate(() => window.__voiceMedia.every(a => a.paused))) throw Error('Mute did not stop voice');
    await page.getByRole('checkbox', { name: '开启声音' }).check();
    await page.getByRole('button', { name: '收起', exact: true }).click();
    await page.getByRole('button', { name: '试听', exact: true }).first().click();
    await expect(page.locator('.voice-preview [role=status]')).toContainText('正在播放');
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    await expect(page.locator('.voice-preview [role=status]')).toContainText('点击任一样段');
    await page.evaluate(() => window.dispatchEvent(new Event('pageshow')));
    await page.getByRole('button', { name: '试听', exact: true }).first().click();
    await expect(page.locator('.voice-preview [role=status]')).toContainText('正在播放');
    await page.getByRole('link', { name: '返回主界面', exact: true }).click();
    if (!await page.evaluate(() => window.__voiceMedia.every(a => a.paused))) throw Error('Route exit did not stop voice');
    await page.getByRole('button', { name: '声音设置', exact: true }).click();
    await page.getByRole('link', { name: '配音样段', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('不同的声音，陪你走过双节。');
    await page.screenshot({ path: path.join(out, 'desktop.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: path.join(out, 'mobile.png'), fullPage: true });
    if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) throw Error('Mobile horizontal overflow');
    if (errors.length) throw Error(errors.join('\n'));
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ passed: true, checks: ['file protocol playback: 5 phase-two samples + 1 phase-three character sample', 'no overlap', 'master mute', 'pagehide', 'route exit', 'settings entry', 'mobile overflow'], errors }, null, 2));
    console.log('Voice preview: 5 phase-two + 1 phase-three offline samples played; lifecycle, entry and mobile overflow checks passed.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
