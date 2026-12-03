// @ts-check
const { test, expect } = require('@playwright/test');
const { words, shownTextPx } = require('./helpers');

test('home page leads with the gesture headline over a loop of it', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Type /rew. Press Tab. Done.');
  const loop = page.locator('.hero .loop video');
  await expect(loop).toBeVisible();
  await expect(loop).toHaveAttribute('aria-label', /\/rew/);
});

for (const width of [320, 390, 1280]) test(`at ${width} px the headline wraps between phrases, never before a full stop`, async ({ page }) => {
  await page.setViewportSize({ width, height: 800 });
  await page.goto('/');
  // Each visible character's line (its top), in reading order.
  const chars = await page.locator('h1').evaluate(h1 => {
    const out = [];
    const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent || '';
      for (let i = 0; i < text.length; i++) {
        if (!text[i].trim()) continue;
        const range = document.createRange();
        range.setStart(n, i);
        range.setEnd(n, i + 1);
        out.push({ ch: text[i], top: Math.round(range.getBoundingClientRect().top) });
      }
    }
    return out;
  });
  const lines = [];
  for (const { ch, top } of chars) {
    const line = lines.find(l => Math.abs(l.top - top) < 12);
    if (line) line.text += ch; else lines.push({ top, text: ch });
  }
  const phrases = ['Type/rew.', 'PressTab.', 'Done.'];
  for (const line of lines) {
    expect(line.text, `line "${line.text}"`).not.toMatch(/^[.,]/);
    // A line holds whole phrases only.
    let rest = line.text;
    while (rest) {
      const phrase = phrases.find(p => rest.startsWith(p));
      expect(phrase, `line "${line.text}" holds whole phrases`).toBeTruthy();
      rest = rest.slice(String(phrase).length);
    }
  }
});

test('the home page has at most 150 words', async ({ page }) => {
  await page.goto('/');
  const count = words(await page.locator('body').innerText()).length;
  expect(count).toBeLessThanOrEqual(150);
});

test('the three steps sit side by side on desktop and stack on a phone', async ({ page }, testInfo) => {
  await page.goto('/');
  const tops = await page.locator('.step').evaluateAll(steps => steps.map(s => Math.round(s.getBoundingClientRect().top)));
  expect(tops).toHaveLength(3);
  if (testInfo.project.name === 'desktop') expect(new Set(tops).size).toBe(1);
  else expect(tops[0] < tops[1] && tops[1] < tops[2]).toBe(true);
});

test('the home loop is legible at this screen size', async ({ page }) => {
  await page.goto('/');
  expect(await shownTextPx(page.locator('.hero .loop video'))).toBeGreaterThanOrEqual(10);
});

// Each step picture records the size of its UI text, in image pixels, as data-text-px.
test('the three step pictures are legible at this screen size', async ({ page }) => {
  await page.goto('/');
  const pictures = page.locator('.step img');
  await expect(pictures).toHaveCount(3);
  for (const picture of await pictures.all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate(i => /** @type {HTMLImageElement} */ (i).naturalWidth)).toBeGreaterThan(0);
    expect(await shownTextPx(picture), `UI text size in ${await picture.getAttribute('src')}`).toBeGreaterThanOrEqual(10);
  }
});

test('/ links to the Walkthrough with "See an example"', async ({ page }) => {
  await page.goto('/');
  const link = page.locator('main').getByRole('link', { name: /See an example/ });
  await expect(link).toHaveCount(1);
  await link.click();
  await expect(page).toHaveURL(/\/example$/);
  await expect(page.locator('.walk-step')).toHaveCount(6);
});
