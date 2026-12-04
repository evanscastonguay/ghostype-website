// @ts-check
const { test, expect } = require('@playwright/test');
const { words, offline, shownTextPx, MEDIA, clock, asStoreServes, SUPPORTED_SITES } = require('./helpers');
const claims = require('../scripts/claims');

// The Tutorial's YouTube Chapters, from the Media record (assets/media.json, the same Chapters as
// its YouTube description). The page must match them.
const YOUTUBE_CHAPTERS = MEDIA.tutorial.chapters.map(c => ({ anchor: c.id, time: clock(c.seconds), start: c.seconds, title: c.title }));
const TUTORIAL_ID = MEDIA.tutorial.youtubeId;

test('/tutorial shows the Media record\'s Chapters as steps, titled and timed as on YouTube', async ({ page }) => {
  await page.goto('/tutorial');
  const steps = page.locator('.chapter');
  await expect(steps).toHaveCount(YOUTUBE_CHAPTERS.length);
  await expect(steps.locator('h2')).toHaveText(YOUTUBE_CHAPTERS.map(c => c.title));
  await expect(steps.locator('.chapter-time')).toHaveText(YOUTUBE_CHAPTERS.map(c => c.time));
  expect(await steps.evaluateAll(els => els.map(e => e.id))).toEqual(YOUTUBE_CHAPTERS.map(c => c.anchor));
});

test.describe('with JavaScript off', () => {
  test.use({ javaScriptEnabled: false });

  test('/tutorial\'s served HTML holds every step\'s heading and time', async ({ page }) => {
    await page.goto('/tutorial');
    const steps = page.locator('.chapter');
    await expect(steps).toHaveCount(YOUTUBE_CHAPTERS.length);
    await expect(steps.locator('h2')).toHaveText(YOUTUBE_CHAPTERS.map(c => c.title));
    await expect(steps.locator('.chapter-time')).toHaveText(YOUTUBE_CHAPTERS.map(c => c.time));
  });
});

/** The iframe's embed URL once the Tutorial player has loaded. */
async function embedUrl(page) {
  const iframe = page.locator('#tutorial iframe');
  await expect(iframe).toHaveCount(1);
  return new URL(await iframe.getAttribute('src') || '');
}

test(`the Tutorial preview shows its length, ${MEDIA.tutorial.label}`, async ({ page }) => {
  await page.goto('/tutorial');
  await expect(page.locator('#tutorial .len')).toHaveText(MEDIA.tutorial.label);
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
  const chapter = YOUTUBE_CHAPTERS[2];
  await page.locator(`#${chapter.anchor}`).getByRole('link', { name: '▶ Watch this part' }).click();
  const src = await embedUrl(page);
  expect(src.origin).toBe('https://www.youtube-nocookie.com');
  expect(src.pathname).toBe(`/embed/${TUTORIAL_ID}`);
  expect(src.searchParams.get('start')).toBe(String(chapter.start));
  expect(src.searchParams.get('autoplay')).toBe('1');
  expect(src.searchParams.get('cc_load_policy')).toBe('1');
  await expect(page.locator('#tutorial')).toBeInViewport();
});

test('each "Watch this part" link points at its Chapter on YouTube', async ({ page }) => {
  await page.goto('/tutorial');
  const hrefs = await page.locator('.chapter .watch').evaluateAll(links => links.map(a => a.getAttribute('href')));
  expect(hrefs).toEqual(YOUTUBE_CHAPTERS.map(c =>
    `https://www.youtube.com/watch?v=${TUTORIAL_ID}${c.start ? `&t=${c.start}s` : ''}`));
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
  const last = YOUTUBE_CHAPTERS.at(-1);
  await page.evaluate(id => { location.hash = id; }, last.anchor);
  await expect(page.locator(`#${last.anchor} h2`)).toBeInViewport();
  await page.locator('#tutorial').scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: /Play the Tutorial/ }).click();
  expect((await embedUrl(page)).searchParams.get('start')).toBe(String(last.start));
});

test('the Chapter list is the one place a title or start time is set', async ({ page }) => {
  await offline(page);
  // Re-time and rename one Chapter in the list only, as a re-cut would. (Registered after
  // offline(), so this route answers the page request first.)
  const { anchor, title, start } = YOUTUBE_CHAPTERS[2];
  await page.route('**/tutorial', async route => {
    const response = await route.fetch();
    const entry = `{ "id": "${anchor}", "title": "${title}", "start": ${start} }`;
    const body = await response.text();
    expect(body).toContain(entry);
    const html = body.replace(entry, `{ "id": "${anchor}", "title": "Make a Quickprompt", "start": 45 }`);
    await route.fulfill({ response, body: html });
  });
  await page.goto(`/tutorial#${anchor}`);
  const step = page.locator(`#${anchor}`);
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
  expect(texts).toHaveLength(YOUTUBE_CHAPTERS.length);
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

// Claims (README, "Claims"): what the Tutorial says about where Ghostype works and the Dock follows
// the version the Chrome Web Store serves. asStoreServes() shows the page as scripts/claims.js writes it.
// The Tutorial video itself is the Media's (0.5.0), outside the claims.
test.describe('claims', () => {
  const OTHER_SITES = SUPPORTED_SITES.filter(s => s !== 'ChatGPT');
  const seen = async page => {
    const main = await page.locator('main').innerText();
    const labels = await page.locator('main video').evaluateAll(vs => vs.map(v => v.getAttribute('aria-label')).join(' '));
    return `${await page.title()} ${await page.locator('meta[name="description"]').getAttribute('content')} ${main} ${labels}`;
  };

  test('with the store serving 0.3.3, the Tutorial describes ChatGPT only and no Dock', async ({ page }) => {
    await asStoreServes(page, '0.3.3');
    await page.goto('/tutorial');
    const text = await seen(page);
    expect(text).toContain('ChatGPT');
    for (const site of OTHER_SITES) expect(text).not.toContain(site);
    expect(text).not.toContain('Dock');
    await expect(page.locator('#what .loop video')).toHaveAttribute('poster', 'assets/loop-tab.webp');
    await expect(page.locator('.also')).toContainText(/buttons .* jump between your messages/);
  });

  test('with the store serving 0.5.1, the Tutorial names the four Supported sites and the Dock', async ({ page }) => {
    await asStoreServes(page, '0.5.1');
    await page.goto('/tutorial');
    const text = await seen(page);
    for (const site of SUPPORTED_SITES) expect(text).toContain(site);
    await expect(page.locator('#triggers .chapter-text')).toContainText('Dock');
    await expect(page.locator('.also')).toContainText('Dock');
  });

  test('the published page carries the claims for the version the store serves', async ({ page }) => {
    const served = await (await page.request.get('/tutorial')).text();
    expect(served).toContain('<!-- claim:tutorial-what -->');
    expect(served).toBe(claims.render(served, claims.storeVersion().version));
  });
});
