// @ts-check
// The shared click-to-play player (assets/player.js), seen through the home page's Promo and
// the Tutorial page's player.
const { test, expect } = require('@playwright/test');
const { offline, MEDIA } = require('./helpers');

const PROMO_ID = MEDIA.promo.youtubeId;

test('the Promo preview is our own thumbnail, with a YouTube note and link', async ({ page }) => {
  await page.goto('/');
  const player = page.locator('#promo');
  const thumb = player.locator('img');
  await thumb.scrollIntoViewIfNeeded();
  await expect(thumb).toHaveAttribute('src', /^assets\//);
  await expect.poll(() => thumb.evaluate(img => /** @type {HTMLImageElement} */ (img).naturalWidth)).toBeGreaterThan(0);
  const note = page.locator('.player-note');
  await expect(note).toContainText('Plays from YouTube');
  await expect(note.getByRole('link', { name: 'Open on YouTube' })).toHaveAttribute('href', `https://www.youtube.com/watch?v=${PROMO_ID}`);
});

test('the Promo preview shows its length from the Media record', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#promo .len')).toHaveText(MEDIA.promo.label);
  await expect(page.locator('.tour h2')).toHaveText(`Watch the ${MEDIA.promo.seconds}-second tour`);
});

test('clicking the player loads the Promo from youtube-nocookie with autoplay and captions on', async ({ page }) => {
  const hosts = await offline(page);
  await page.goto('/');
  await page.getByRole('button', { name: `Play the ${MEDIA.promo.seconds}-second tour. Plays from YouTube.` }).click();
  const iframe = page.locator('#promo iframe');
  await expect(iframe).toHaveCount(1);
  const src = new URL(await iframe.getAttribute('src') || '');
  expect(src.origin).toBe('https://www.youtube-nocookie.com');
  expect(src.pathname).toBe(`/embed/${PROMO_ID}`);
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
