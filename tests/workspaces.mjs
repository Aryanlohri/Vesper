import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const baseURL = 'http://127.0.0.1:' + (process.env.PORT || 3421);
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome' });
try {
  const page = await browser.newPage({ baseURL, viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(45000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const click = (name) => button(name).click();
  const dialog = page.getByRole('dialog');
  const close = async () => {
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
  };
  await page.goto('/dashboard');
  await button('Investigate').focus();
  await page.keyboard.press('Enter');
  await dialog.getByText('Blast Radius').waitFor();
  await close();
  for (const group of ['Explore', 'Compare', 'Practice']) {
    await click(group);
    await dialog.getByRole('link').first().waitFor();
    await close();
  }
  await page.getByPlaceholder(/Pin owner/).fill('sample/orbit');
  await click('Pin');
  await page.locator('.vs-brief').waitFor();
  await page.evaluate(() =>
    localStorage.setItem(
      'wg:snapshots',
      JSON.stringify([
        {
          name: 'sample/orbit',
          time: 1750000000000,
          score: 51,
          grade: 'D',
          share: 68,
          bus: 2,
          activity: Array(24).fill(0),
        },
      ]),
    ),
  );
  await page.getByRole('link', { name: 'sample/orbit', exact: true }).click();
  await page.getByText(/Moon legend/).click();
  await page.getByText(/Analysis coverage/).click();
  await click('Save to workspace');
  await page.getByLabel('Workspace name').fill('Release review');
  await click('Create workspace');
  await click('Add current report');
  await page.getByLabel('Workspace notes').fill('Recheck ownership');
  await click('Save notes');
  const file = page.waitForEvent('download');
  await click('Export JSON');
  assert.equal((await file).suggestedFilename(), 'vesper-workspace.json');
  await close();
  await page.getByText(/Investigation timeline/).click();
  await click('Play evolution');
  await button('Play evolution').waitFor();
  assert.equal(await page.getByRole('slider').inputValue(), '1');
  for (const lens of ['bus', 'graveyard', 'tarot', 'blast']) {
    await page.goto('/repo/sample/orbit?tab=' + lens);
    await page.locator('[data-instrument="' + lens + '"]').waitFor();
  }
  await page.goto('/dashboard');
  await page.locator('.vs-brief small').waitFor();
  assert.doesNotMatch(await page.locator('.vs-brief small').innerText(), /No saved/);
  await click('Workspaces');
  assert.equal(await page.getByLabel('Workspace notes').inputValue(), 'Recheck ownership');
  await close();
  await click('Privacy center');
  await page.getByLabel('Pause history and snapshots').check();
  await dialog
    .locator('summary')
    .filter({ hasText: /workspaces/i })
    .click();
  page.once('dialog', (d) => d.accept());
  await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  await close();
  assert.equal(await page.evaluate(() => localStorage.getItem('wg:workspaces')), '[]');
  await page.goto('/repo/sample/orbit');
  await page.locator('.vs-cover').waitFor();
  assert.equal(await page.locator('.atlas-time').count(), 0);
  for (const [path, lens] of [
    ['/crime-scene', 'diff'],
    ['/blackbox', 'log'],
    ['/arena', 'arena'],
    ['/night-watch/sample', 'night'],
    ['/war?a=sample/orbit&b=sample/orbit', 'war'],
  ]) {
    await page.goto(path);
    await page.locator('[data-instrument="' + lens + '"]').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 2), path);
  }
  assert.deepEqual(errors, []);
  console.log('Navigation, workspace, privacy, briefing, playback and report checks passed');
} finally {
  await browser.close();
}
