const { chromium, expect } = require(process.cwd() + '/node_modules/@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const output = path.resolve(process.env.EXPERIENCE_QA_OUTPUT || 'test-results/experience-qa');
const base = process.env.EXPERIENCE_QA_URL || 'http://127.0.0.1:4178';
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const report = { viewports: [], errors: [] };
  try {
    const page = await browser.newPage();
    // Visual fixtures are local-only users. Real synchronization is covered by e2e.
    await page.route('**/api/achievements/sync', route => route.fulfill({ json: { success: true, data: {} } }));
    page.on('pageerror', error => report.errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
    await page.goto(base);
    // Build saved results through the real engine, with deterministic playable paths.
    const fixtures = await page.evaluate(async () => {
      const { loadContent } = await import('/src/content/loader.ts');
      const { StoryRunner } = await import('/src/core/storyRunner.ts');
      const { judgeEnding } = await import('/src/core/endingJudge.ts');
      const { buildEndingSummary } = await import('/src/presentation/renderAdapter.ts');
      const { chapters } = loadContent();
      const endings = {}, stages = {};
      let seed = 723;
      const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
      for (let attempt = 0; attempt < 1200 && Object.keys(endings).length < 6; attempt++) {
        const runner = new StoryRunner(chapters);
        const risk = attempt === 0 ? 0 : (attempt % 20 + 1) / 25;
        let previousChapter = 1, startIntegrity = 50;
        for (let step = 0; !runner.isFinished() && step < 200; step++) {
          const view = runner.render();
          const options = view.options.filter(o => o.available).map(o => o.option);
          const green = options.find(o => o.type === 'green') || options[0];
          const pick = random() < risk ? options[Math.floor(random() * options.length)] : green;
          runner.choose(pick.id);
          const next = runner.render();
          if (attempt === 0 && (!next || next.cp.chapter !== previousChapter)) {
            if (previousChapter < 5) stages[previousChapter] = {
              chapterId: previousChapter, chapterStartIntegrity: startIntegrity,
              integrity: runner.getState().integrity, lockDescriptions: [],
              completedAt: '2026-09-22T00:00:00.000Z',
            };
            startIntegrity = runner.getState().integrity;
            previousChapter = next?.cp.chapter;
          }
        }
        if (!runner.isFinished()) throw new Error('Engine path did not finish');
        const state = runner.getState();
        const id = judgeEnding(state).endingId;
        if (!endings[id]) endings[id] = {
          endingId: id, score: { E1: 100, E2: 80, E3: 60, E4: 40, E5: 20, E6: 0 }[id],
          summary: buildEndingSummary(state, chapters), completedAt: '2026-09-22T00:00:00.000Z',
        };
      }
      return { endings, stages };
    });
    assert.equal(Object.keys(fixtures.endings).length, 6);
    fs.writeFileSync(path.join(output, 'engine-fixtures.json'), JSON.stringify(fixtures, null, 2));
    const setState = async (screen, id = 'E1', rotated = false) => {
      await page.evaluate(({ screen, id, fixtures, rotated }) => {
        localStorage.clear();
        if (rotated) localStorage.setItem('shuangjie_orientation', 'landscape');
        if (screen !== 'welcome') localStorage.setItem('shuangjie_user', JSON.stringify({ id: 999999, department: '综合管理部', name: '李明远' }));
        if (screen === 'ending') localStorage.setItem('shuangjie_final_result', JSON.stringify(fixtures.endings[id]));
        if (screen === 'stage') localStorage.setItem('shuangjie_stage_summary', JSON.stringify(fixtures.stages));
      }, { screen, id, fixtures, rotated });
      const hash = screen === 'ending' ? '/result/5' : screen === 'stage' ? '/result/' + id : screen === 'empty' ? '/result/5' : '/';
      await page.goto(base + '/#' + hash);
      await page.reload();
      await expect(page.locator('.experience-page')).toBeVisible();
      await page.evaluate(() => Promise.all([...document.images].map(img => img.decode().catch(() => {}))));
      await page.emulateMedia({ reducedMotion: 'reduce' });
    };
    const capture = async (name, landscape) => {
      const metrics = await page.evaluate(() => {
        const root = document.querySelector('.experience-page');
        return {
          rootWidth: root.clientWidth, rootHeight: root.clientHeight,
          scrollWidth: root.scrollWidth, scrollHeight: root.scrollHeight,
          images: [...document.querySelectorAll('.experience-hero-image')].every(img => img.complete && img.naturalWidth > 0),
        };
      });
      assert(metrics.images, name + ': missing image');
      assert(metrics.scrollWidth <= metrics.rootWidth + 1, name + ': horizontal overflow');
      if (landscape) assert(metrics.scrollHeight <= metrics.rootHeight + 1, name + ': page vertical overflow');
      await page.screenshot({ path: path.join(output, name + '.png'), fullPage: true });
      if (!landscape) await page.screenshot({ path: path.join(output, name + '-viewport.png') });
      report.viewports.push({ name, ...metrics });
    };
    for (const [name, width, height] of [
      ['desktop',1440,1000], ['tablet',1024,768], ['mobile',390,844],
      ['portrait-small',375,667], ['landscape',844,390], ['landscape-small',667,375],
    ]) {
      await page.setViewportSize({ width, height });
      const landscape = width > height;
      for (const screen of ['welcome','home','stage','empty']) {
        await setState(screen, '1');
        await capture(name + '-' + screen, landscape);
        if (landscape) {
          const command = screen === 'welcome' ? '开始体验' : screen === 'home' ? '开启第一章' : screen === 'stage' ? '继续第 2 章' : '返回首页';
          await expect(page.getByRole('button', { name: command, exact: true })).toBeInViewport({ ratio: 1 });
        }
      }
      for (const id of Object.keys(fixtures.endings).sort()) {
        await setState('ending', id);
        await expect(page.locator('.ending-view__title')).toHaveText(fixtures.endings[id].summary.title.split('·')[0]);
        await capture(name + '-' + id, landscape);
        if (landscape) await expect(page.getByRole('button', { name: '重新开始', exact: true })).toBeInViewport({ ratio: 1 });
        await page.getByRole('tab', { name: '风险曲线' }).click();
        await expect(page.getByRole('img', { name: /廉洁值风险曲线/ })).toBeVisible();
        await expect.poll(() => page.locator('canvas').evaluate(canvas => {
          const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
          return pixels.filter((v, i) => i % 4 === 3 && v > 0).length;
        })).toBeGreaterThan(100);
        if (id === 'E4') await capture(name + '-risk', landscape);
        await page.getByRole('tab', { name: '风险曲线' }).press('ArrowRight');
        await expect(page.getByRole('tab', { name: '法规对照' })).toBeFocused();
        await expect(page.locator('.ending-view__regulation')).toBeVisible();
        if (id === 'E4') await capture(name + '-regulations', landscape);
        await page.getByRole('tab', { name: '法规对照' }).press('Home');
        await expect(page.getByRole('tab', { name: '选择回顾' })).toBeFocused();
        await page.getByRole('tab', { name: '选择回顾' }).press('End');
        await expect(page.getByRole('tab', { name: '法规对照' })).toBeFocused();
      }
    }
    for (const id of ['2', '3', '4']) {
      await setState('stage', id);
      await capture('landscape-stage-' + id, true);
      await expect(page.getByRole('button', { name: '继续第 ' + (Number(id) + 1) + ' 章', exact: true })).toBeInViewport({ ratio: 1 });
    }
    // CSS rotation must keep both persistent actions and dialogs usable.
    await page.setViewportSize({ width: 375, height: 812 });
    await setState('home', 'E1', true);
    await page.getByRole('button', { name: '周目与辅助' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const transform = await page.getByRole('dialog').evaluate(dialog => getComputedStyle(dialog).transform);
    assert.match(transform, /^matrix\(0, 1, -1, 0,/);
    await page.screenshot({ path: path.join(output, 'rotated-dialog.png') });
    await page.getByRole('button', { name: '关闭', exact: true }).click();
    await setState('ending', 'E4', true);
    await capture('rotated-ending', true);
    await expect(page.getByRole('button', { name: '重新开始', exact: true })).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: '下一条选择' }).click();
    await expect(page.locator('.experience-choice-pager')).toContainText('2 /');
    await page.getByRole('button', { name: '重新开始', exact: true }).click();
    await expect(page).toHaveURL(/#\/chapter\/1$/);
    assert.deepEqual(report.errors, []);
    report.result = 'passed';
    console.log(JSON.stringify({ result: report.result, screenshots: report.viewports.length, endings: Object.keys(fixtures.endings) }));
  } finally {
    fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
