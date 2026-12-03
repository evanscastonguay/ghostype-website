// @ts-check
const { test, expect } = require('@playwright/test');
const { words, offline, shownTextPx } = require('./helpers');

// The Tutorial's YouTube Chapters, copied from its YouTube description
// (ghostype-chrome store-assets/video/youtube-tutorial.md). The page must match them.
const YOUTUBE_CHAPTERS = [
  { anchor: 'what', time: '0:00', start: 0, title: 'What Ghostype does' },
  { anchor: 'triggers', time: '0:13', start: 13, title: 'Triggers, hotkeys and buttons' },
  { anchor: 'create', time: '0:41', start: 41, title: 'Create a Quickprompt' },
  { anchor: 'organise', time: '1:08', start: 68, title: 'Organise and Undo' },
  { anchor: 'skills', time: '1:22', start: 82, title: 'Agent Skills and privacy' }
];
const TUTORIAL_ID = 'fVaxd65NPG4';

test('/tutorial shows the five Chapters as steps, titled and timed as on YouTube', async ({ page }) => {
  await page.goto('/tutorial');
  const steps = page.locator('.chapter');
  await expect(steps).toHaveCount(5);
  await expect(steps.locator('h2')).toHaveText(YOUTUBE_CHAPTERS.map(c => c.title));
  await expect(steps.locator('.chapter-time')).toHaveText(YOUTUBE_CHAPTERS.map(c => c.time));
  expect(await steps.evaluateAll(els => els.map(e => e.id))).toEqual(YOUTUBE_CHAPTERS.map(c => c.anchor));
});

/** The iframe's embed URL once the Tutorial player has loaded. */
async function embedUrl(page) {
  const iframe = page.locator('#tutorial iframe');
  await expect(iframe).toHaveCount(1);
  return new URL(await iframe.getAttribute('src') || '');
}

test('the Tutorial preview shows its length, 1:48 (108.2 s)', async ({ page }) => {
  await page.goto('/tutorial');
  await expect(page.locator('#tutorial .len')).toHaveText('1:48');
});

test('the Triggers step shows the hotkey as keycaps, for Mac and Windows', async ({ page }) => {
  await page.goto('/tutorial');
  const text = page.locator('#triggers .chapter-text');
  await expect(text).toContainText('⌥R on a Mac');
  await expect(text).toContainText('Alt+R on Windows');
  expect(await text.locator('kbd').allInnerTexts()).toEqual(['⌥', 'R', 'Alt', 'R']);
});

test('"Watch this part" plays the Tutorial from that Chapter, with captions on', async ({ page }) => {
  await offline(page);
  await page.goto('/tutorial');
  await page.locator('#create').getByRole('link', { name: '▶ Watch this part' }).click();
  const src = await embedUrl(page);
  expect(src.origin).toBe('https://www.youtube-nocookie.com');
  expect(src.pathname).toBe(`/embed/${TUTORIAL_ID}`);
  expect(src.searchParams.get('start')).toBe('41');
  expect(src.searchParams.get('autoplay')).toBe('1');
  expect(src.searchParams.get('cc_load_policy')).toBe('1');
  await expect(page.locator('#tutorial')).toBeInViewport();
});

test('each "Watch this part" link points at its Chapter on YouTube', async ({ page }) => {
  await page.goto('/tutorial');
  const hrefs = await page.locator('.chapter .watch').evaluateAll(links => links.map(a => a.getAttribute('href')));
  expect(hrefs).toEqual([
    `https://www.youtube.com/watch?v=${TUTORIAL_ID}`,
    `https://www.youtube.com/watch?v=${TUTORIAL_ID}&t=13s`,
    `https://www.youtube.com/watch?v=${TUTORIAL_ID}&t=41s`,
    `https://www.youtube.com/watch?v=${TUTORIAL_ID}&t=68s`,
    `https://www.youtube.com/watch?v=${TUTORIAL_ID}&t=82s`
  ]);
});

for (const chapter of YOUTUBE_CHAPTERS.slice(1)) {
  test(`/tutorial#${chapter.anchor} scrolls to its step, and play starts at ${chapter.time}`, async ({ page }) => {
    await offline(page);
    await page.goto(`/tutorial#${chapter.anchor}`);
    await expect(page.locator(`#${chapter.anchor} h2`)).toBeInViewport();
    await page.locator('#tutorial').scrollIntoViewIfNeeded();
    await page.getByRole('button', { name: /Play the Tutorial/ }).click();
    expect((await embedUrl(page)).searchParams.get('start')).toBe(String(chapter.start));
  });
}

test('following a step link on the page also sets where play starts', async ({ page }) => {
  await offline(page);
  await page.goto('/tutorial');
  await page.evaluate(() => { location.hash = 'skills'; });
  await expect(page.locator('#skills h2')).toBeInViewport();
  await page.locator('#tutorial').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: /Play the Tutorial/ }).click();
  expect((await embedUrl(page)).searchParams.get('start')).toBe('82');
});

test('the Chapter list is the one place a title or start time is set', async ({ page }) => {
  await offline(page);
  // Re-time and rename one Chapter in the list only, as a re-cut would. (Registered after
  // offline(), so this route answers the page request first.)
  await page.route('**/tutorial', async route => {
    const response = await route.fetch();
    const html = (await response.text())
      .replace('{ "id": "create", "title": "Create a Quickprompt", "start": 41 }',
               '{ "id": "create", "title": "Make a Quickprompt", "start": 45 }');
    await route.fulfill({ response, body: html });
  });
  await page.goto('/tutorial#create');
  const step = page.locator('#create');
  await expect(step.locator('h2')).toHaveText('Make a Quickprompt');
  await expect(step.locator('.chapter-time')).toHaveText('0:45');
  await expect(step.locator('.watch')).toHaveAttribute('href', `https://www.youtube.com/watch?v=${TUTORIAL_ID}&t=45s`);
  await page.locator('#tutorial').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: /Play the Tutorial/ }).click();
  expect((await embedUrl(page)).searchParams.get('start')).toBe('45');
});

test('every step has at most 25 words', async ({ page }) => {
  await page.goto('/tutorial');
  const texts = await page.locator('.chapter-text').allInnerTexts();
  expect(texts).toHaveLength(5);
  for (const text of texts) {
    expect(words(text).length, text).toBeLessThanOrEqual(25);
  }
});

// Legible: the UI text inside each step picture (screenshot or loop) shows at 10 CSS px or more.
// Each picture records the size of its UI text, in image pixels, as data-text-px. A loop's image
// size is its width attribute (its poster and video are that wide).
test('step pictures are legible at this screen size', async ({ page }) => {
  await page.goto('/tutorial');
  const pictures = page.locator('.chapter-picture img, .chapter-picture video');
  await expect(pictures).toHaveCount(5);
  for (const picture of await pictures.all()) {
    await picture.scrollIntoViewIfNeeded();
    if (await picture.evaluate(el => el.tagName === 'IMG')) {
      await expect.poll(() => picture.evaluate(i => /** @type {HTMLImageElement} */ (i).naturalWidth)).toBeGreaterThan(0);
    }
    const src = await picture.evaluate(el => el.getAttribute('src') || el.getAttribute('poster'));
    expect(await shownTextPx(picture), `UI text size in ${src}`).toBeGreaterThanOrEqual(10);
  }
});

test('an "Also in Ghostype" note mentions the message navigation buttons', async ({ page }) => {
  await page.goto('/tutorial');
  const note = page.locator('.also');
  await expect(note).toBeVisible();
  await expect(note).toContainText('Also in Ghostype');
  await expect(note).toContainText(/buttons .* jump between your messages/);
});

test('/tutorial links to the Walkthrough with "See an example"', async ({ page }) => {
  await page.goto('/tutorial');
  const link = page.locator('main').getByRole('link', { name: /See an example/ });
  await expect(link).toHaveCount(1);
  await link.click();
  await expect(page).toHaveURL(/\/example$/);
  await expect(page.locator('.walk-step')).toHaveCount(6);
});
