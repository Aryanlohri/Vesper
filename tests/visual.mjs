import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { PNG } from 'pngjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' });
const baseURL = 'http://127.0.0.1:' + (process.env.PORT || 3421);
const update = process.argv.includes('--update') && !process.env.CI;
const failures = [];
// Compare regional ink and contrast rather than OS-dependent glyph antialiasing.
function compare(a, b) {
  const { width, height } = a;
  assert.equal(width, b.width);
  assert.equal(height, b.height);
  let total = 0,
    tiles = 0,
    changed = 0;
  for (let y = 0; y < height; y += 32)
    for (let x = 0; x < width; x += 32) {
      let sum = 0,
        count = 0;
      for (let j = y; j < Math.min(y + 32, height); j++)
        for (let i = x; i < Math.min(x + 32, width); i++) {
          const idx = (j * width + i) * 4;
          for (let c = 0; c < 3; c++) sum += a.data[idx + c] - b.data[idx + c];
          count += 3;
        }
      const delta = Math.abs(sum / count);
      total += delta;
      tiles++;
      if (delta > 18) changed++;
    }
  return { mean: total / tiles, fraction: changed / tiles };
}
try {
  for (const width of [390, 768, 1366])
    for (const theme of ['eclipse', 'paper']) {
      const context = await browser.newContext({
        baseURL,
        viewport: { width, height: width === 390 ? 844 : 900 },
        reducedMotion: 'reduce',
        timezoneId: 'UTC',
        locale: 'en-US',
      });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(45000);
      await page.clock.setFixedTime(new Date('2026-01-11T12:00:00Z'));
      await page.addInitScript((t) => localStorage.setItem('wg:theme', t), theme);
      page.on('pageerror', (e) => failures.push(e.message));
      page.on('response', (r) => {
        if (
          ['font', 'script', 'stylesheet', 'image'].includes(r.request().resourceType()) &&
          r.status() >= 400
        )
          failures.push(r.url());
      });
      for (const [name, url, ready] of [
        ['home', '/', '.lp-hero-title'],
        ['report', '/repo/sample/orbit', '.vs-dossier'],
      ]) {
        const id = name + '-' + width + '-' + theme;
        await page.goto(url);
        await page.waitForSelector(ready);
        await page.waitForSelector('.wg-intro', { state: 'detached' });
        if (name === 'home') await page.waitForSelector('.wl-hero--landing canvas[data-rendered="true"]');
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        });
        const metrics = await page.evaluate(() => {
          const title = document.querySelector('h1');
          return {
            theme: document.documentElement.dataset.theme,
            overflow: document.documentElement.scrollWidth - innerWidth,
            clipped: title.scrollWidth - title.clientWidth,
            motion: document.getAnimations().filter((a) => a.playState === 'running').length,
            broken: [...document.images].filter((i) => i.complete && !i.naturalWidth).length,
            serif: getComputedStyle(title).fontFamily.includes(
              getComputedStyle(document.documentElement)
                .getPropertyValue('--font-display')
                .trim()
                .split(',')[0]
                .replaceAll('"', ''),
            ),
          };
        });
        if (
          metrics.theme !== theme ||
          metrics.overflow > 2 ||
          metrics.clipped > 3 ||
          metrics.motion ||
          metrics.broken ||
          !metrics.serif
        )
          failures.push([id, metrics]);
        const img = await page.screenshot({
          animations: 'disabled',
          caret: 'hide',
          style: '.vs-cover small,.lp-hud--tr{visibility:hidden!important}',
        });
        const path = 'tests/baselines/' + id + '.png';
        if (update) {
          mkdirSync('tests/baselines', { recursive: true });
          writeFileSync(path, img);
        }
        const result = compare(PNG.sync.read(img), PNG.sync.read(readFileSync(path)));
        console.log(id, result);
        if (result.mean > 5 || result.fraction > 0.075) {
          mkdirSync('.data/visual', { recursive: true });
          writeFileSync('.data/visual/' + id + '.png', img);
          failures.push([id, result]);
        }
        if (theme === 'eclipse') {
          const scan = await new AxeBuilder({ page })
            .withRules([
              'button-name',
              'link-name',
              'image-alt',
              'html-has-lang',
              'document-title',
              'aria-valid-attr',
              'aria-valid-attr-value',
              'aria-hidden-focus',
              'duplicate-id-aria',
              'tabindex',
            ])
            .analyze();
          for (const v of scan.violations)
            failures.push([id, v.id, v.nodes.slice(0, 4).map((n) => n.target)]);
        }
      }
      await context.close();
    }
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
