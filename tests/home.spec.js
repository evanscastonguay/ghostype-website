// @ts-check
const { test, expect } = require('@playwright/test');

const STORE = 'https://chromewebstore.google.com/detail/oigaibkppeamhdagigbnleokjolbdmfa';

test('home page leads with the gesture headline over a still of it', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Type /rew. Press Tab. Done.');
  const still = page.locator('.hero img');
  await expect(still).toBeVisible();
  await expect(still).toHaveAttribute('alt', /\/rew/);
  expect(await still.evaluate(img => /** @type {HTMLImageElement} */ (img).naturalWidth)).toBeGreaterThan(0);
});

for (const path of ['/', '/tutorial']) test(`${path}: "Add to Chrome" is the only call to action`, async ({ page }) => {
  await page.goto(path);
  // A call to action is anything styled as a button, plus any real <button> outside the video player.
  const ctas = page.locator('.cta, button:not(.player *), [role="button"]');
  const count = await ctas.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    await expect(ctas.nth(i)).toHaveText('Add to Chrome');
    await expect(ctas.nth(i)).toHaveAttribute('href', STORE);
  }
});
