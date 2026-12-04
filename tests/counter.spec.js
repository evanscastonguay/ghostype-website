// @ts-check
// The cookieless counter (assets/counter.js, ADR 0007 in ghostype-chrome): every page counts its
// visit and its store-link clicks with GoatCounter, sets no cookie and no storage, and sends
// nothing until the owner fills in the site code.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { SITE_PAGES: PAGES, SITE_PAGE_FILE } = require('./helpers');

const ROOT = path.join(__dirname, '..');
const COUNTER = fs.readFileSync(path.join(ROOT, 'assets/counter.js'), 'utf8');
const CODE = 'ghostype-test';
const COUNT = `https://${CODE}.goatcounter.com/count`;

/**
 * Serves the counter with the site code the owner's setup session would fill in, answers the
 * counter's endpoint and the store, and blocks everything else that leaves localhost. Returns
 * every request that left localhost, and the counter's own requests, parsed.
 */
async function withCounter(page, code = CODE) {
  const left = [];
  const counts = [];
  await page.route('**/assets/counter.js', route => route.fulfill({
    contentType: 'text/javascript',
    body: COUNTER.replace(/const SITE_CODE = '[^']*';/, `const SITE_CODE = '${code}';`)
  }));
  await page.route(url => url.hostname !== 'localhost', route => {
    const url = new URL(route.request().url());
    left.push(url.href);
    if (url.href.startsWith(COUNT)) {
      counts.push(Object.fromEntries(url.searchParams));
      return route.fulfill({ status: 200, body: '' });
    }
    if (url.hostname === 'chromewebstore.google.com') return route.fulfill({ status: 200, contentType: 'text/html', body: '<p>store</p>' });
    return route.abort();
  });
  return { left, counts };
}

/** Waits until the counter has sent `n` requests. */
const sent = (counts, n) => expect.poll(() => counts.length).toBe(n);

test('every page loads the counter', () => {
  expect(PAGES).toContain('/');
  expect(PAGES).toContain('/tutorial');
  for (const page of PAGES) {
    const file = SITE_PAGE_FILE(page);
    const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
    expect(html, `${file} loads assets/counter.js in its <head>`).toMatch(/<head>[\s\S]*<script src="assets\/counter\.js" defer><\/script>[\s\S]*<\/head>/);
  }
});

for (const pagePath of PAGES) {
  test(`${pagePath}: the visit is counted, and only the counter's request leaves the page`, async ({ page, context }) => {
    const { left, counts } = await withCounter(page);
    await page.goto(`${pagePath}?utm_source=reddit&utm_campaign=g01`);
    await sent(counts, 1);
    expect(counts[0].p).toBe(pagePath);
    expect(counts[0].e).toBeUndefined();
    expect(counts[0].q, 'the visit keeps its Carrier tags').toBe('?utm_source=reddit&utm_campaign=g01');
    await page.waitForLoadState('networkidle');
    expect(left.every(url => url.startsWith(COUNT)), left.join('\n')).toBe(true);
    expect(await context.cookies()).toEqual([]);
    expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
  });

  test(`${pagePath}: a store-link click is counted for the page`, async ({ page, context }) => {
    const { left, counts } = await withCounter(page);
    await page.goto(pagePath);
    await sent(counts, 1);
    const store = page.locator('a[href^="https://chromewebstore.google.com/"]').last();
    const href = await store.getAttribute('href') || '';
    await Promise.all([page.waitForURL(href), store.dispatchEvent('click')]);
    await sent(counts, 2);
    expect(counts[1].p).toBe(`store-link: ${pagePath}`);
    expect(counts[1].e).toBe('true');
    expect(left.filter(url => !url.startsWith(COUNT))).toEqual([href]);
    expect(await context.cookies()).toEqual([]);
  });
}

test('until the owner sets the site code, nothing is sent', async ({ page }) => {
  // Served with an empty code, whatever code assets/counter.js holds.
  const { left } = await withCounter(page, '');
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const store = page.locator('.hero a.cta').first();
  const href = await store.getAttribute('href') || '';
  await Promise.all([page.waitForURL(href), store.dispatchEvent('click')]);
  await page.waitForTimeout(300);
  // The click itself opens the store; nothing else leaves.
  expect(left).toEqual([href]);
});

test('a page counts as one page, whichever address opened it', async ({ page }) => {
  const { counts } = await withCounter(page);
  await page.goto('/privacy.html');
  await sent(counts, 1);
  await page.goto('/index.html');
  await sent(counts, 2);
  expect(counts.map(c => c.p)).toEqual(['/privacy', '/']);
});

test('arriving from a Carrier, a store-link click is still counted and opens the store with the carried tags', async ({ page }) => {
  const { left, counts } = await withCounter(page);
  await page.goto('/custom-gpts-retiring?utm_source=reddit-openai&utm_campaign=launch-converter');
  await sent(counts, 1);
  const store = page.locator('a[href^="https://chromewebstore.google.com/"]').last();
  await expect(store).toHaveAttribute('href', /utm_source=reddit-openai/);
  const href = await store.getAttribute('href') || '';
  await Promise.all([page.waitForURL(href), store.dispatchEvent('click')]);
  await sent(counts, 2);
  expect(counts[1].p).toBe('store-link: /custom-gpts-retiring');
  expect(left.filter(url => !url.startsWith(COUNT))).toEqual([href]);
});
