// @ts-check
const { test, expect } = require('@playwright/test');

const GOOGLE = /(^|\.)(google|googleapis|gstatic|googlevideo|googleusercontent|doubleclick|youtube|youtube-nocookie|ytimg|ggpht)\.[a-z.]+$/;

/** Records every request host, and keeps the tests offline: anything not on localhost is aborted. */
async function recordRequests(page) {
  const hosts = [];
  await page.route('**/*', route => {
    const { hostname } = new URL(route.request().url());
    hosts.push(hostname);
    return hostname === 'localhost' ? route.continue() : route.abort();
  });
  return hosts;
}

for (const path of ['/', '/tutorial']) test(`${path} makes no Google or YouTube request until a player is clicked`, async ({ page }) => {
  const hosts = await recordRequests(page);
  await page.goto(path);
  // Scroll to the bottom so lazy images (the thumbnail) load, then give stragglers a moment.
  await page.locator('.site-footer').scrollIntoViewIfNeeded();
  await page.waitForLoadState('networkidle');
  expect(hosts.filter(h => GOOGLE.test(h))).toEqual([]);
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('the Promo preview is our own thumbnail, with a YouTube note and link', async ({ page }) => {
  await page.goto('/');
  const player = page.locator('#promo');
  const thumb = player.locator('img');
  await thumb.scrollIntoViewIfNeeded();
  await expect(thumb).toHaveAttribute('src', /^assets\//);
  await expect.poll(() => thumb.evaluate(img => /** @type {HTMLImageElement} */ (img).naturalWidth)).toBeGreaterThan(0);
  const note = page.locator('.player-note');
  await expect(note).toContainText('Plays from YouTube');
  await expect(note.getByRole('link', { name: 'Open on YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=Z1kk_O_DS9I');
});

test('clicking the player loads the Promo from youtube-nocookie with autoplay and captions on', async ({ page }) => {
  const hosts = await recordRequests(page);
  await page.goto('/');
  await page.getByRole('button', { name: /Play the 41-second tour/ }).click();
  const iframe = page.locator('#promo iframe');
  await expect(iframe).toHaveCount(1);
  const src = new URL(await iframe.getAttribute('src') || '');
  expect(src.origin).toBe('https://www.youtube-nocookie.com');
  expect(src.pathname).toBe('/embed/Z1kk_O_DS9I');
  expect(src.searchParams.get('autoplay')).toBe('1');
  expect(src.searchParams.get('cc_load_policy')).toBe('1');
  await expect.poll(() => hosts).toContain('www.youtube-nocookie.com');
});

const PLAYERS = { '/': '#promo', '/tutorial': '#tutorial' };

for (const [path, player] of Object.entries(PLAYERS)) {
  test(`${path}: the player is at least 960 CSS px wide on desktop`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'desktop size only');
    await page.goto(path);
    const box = await page.locator(player).boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(960);
  });

  test(`${path}: the player fits the screen on a phone`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'phone', 'phone size only');
    await page.goto(path);
    const box = await page.locator(player).boundingBox();
    const width = page.viewportSize()?.width || 0;
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect((box?.x || 0) + (box?.width || 0)).toBeLessThanOrEqual(width);
  });
}
