// @ts-check
// Carried tags (assets/carry-tags.js): a visitor who arrives from a Carrier, on a link tagged
// ?utm_source=<Carrier>&utm_campaign=<Growth experiment>, and then clicks the page's "Add to
// Chrome" is attributed by the store to that Carrier and experiment, not to the page's own tags.
// The store's Google Analytics receives only utm_source, utm_medium and utm_campaign, so those are
// carried; utm_content stays the page's. Nothing is stored: the tags live in this page view only.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { SITE_PAGES, SITE_PAGE_FILE } = require('./helpers');

const ROOT = path.join(__dirname, '..');
const STORE_LINK = 'a[href^="https://chromewebstore.google.com/"]';
const ARRIVAL = '?utm_source=reddit-openai&utm_campaign=launch-converter';

/** The store links of a page as its HTML has them (what a visitor without JavaScript gets). */
const ownLinks = file => [...fs.readFileSync(path.join(ROOT, file), 'utf8')
  .matchAll(/href="(https:\/\/chromewebstore\.google\.com\/[^"]*)"/g)].map(m => m[1].replace(/&amp;/g, '&'));

/** Keeps the page offline; the store answers with a stand-in page. */
async function offlineWithStore(page) {
  await page.route(url => url.hostname !== 'localhost', route =>
    new URL(route.request().url()).hostname === 'chromewebstore.google.com'
      ? route.fulfill({ status: 200, contentType: 'text/html', body: '<p>store</p>' })
      : route.abort());
}

const hrefs = page => page.locator(STORE_LINK).evaluateAll(links => links.map(a => a.getAttribute('href')));

test('every page loads the carried tags script', () => {
  expect(SITE_PAGES).toContain('/custom-gpts-retiring');
  for (const page of SITE_PAGES) {
    const file = SITE_PAGE_FILE(page);
    const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
    expect(html, `${file} loads assets/carry-tags.js in its <head>`).toMatch(/<head>[\s\S]*<script src="assets\/carry-tags\.js" defer><\/script>[\s\S]*<\/head>/);
  }
});

for (const pagePath of SITE_PAGES.filter(p => ownLinks(SITE_PAGE_FILE(p)).length)) {
  const own = ownLinks(SITE_PAGE_FILE(pagePath));

  test(`${pagePath}: arriving from a Carrier, every store link carries its tags and keeps its own utm_content`, async ({ page }) => {
    await offlineWithStore(page);
    await page.goto(`${pagePath}${ARRIVAL}#converter`);
    await expect.poll(() => hrefs(page)).toEqual(own.map(href => {
      const url = new URL(href);
      url.searchParams.set('utm_source', 'reddit-openai');
      url.searchParams.set('utm_campaign', 'launch-converter');
      return url.href;
    }));
    const contents = (await hrefs(page)).map(href => new URL(href || '').searchParams.get('utm_content'));
    expect(contents).toEqual(own.map(href => new URL(href).searchParams.get('utm_content')));
  });

  test(`${pagePath}: arriving untagged, the store links keep the page's own tags`, async ({ page }) => {
    await offlineWithStore(page);
    await page.goto(pagePath);
    await page.waitForLoadState('load');
    expect(await hrefs(page)).toEqual(own);
  });
}

test('the store opens with the Carrier\'s tags, and the next page view has its own again: nothing is stored', async ({ page, context }) => {
  await offlineWithStore(page);
  await page.goto(`/custom-gpts-retiring${ARRIVAL}`);
  const store = page.locator(`.final ${STORE_LINK}`);
  await expect(store).toHaveAttribute('href', /utm_source=reddit-openai/);
  await Promise.all([page.waitForURL(/^https:\/\/chromewebstore\.google\.com\//), store.dispatchEvent('click')]);
  const url = new URL(page.url());
  expect(url.searchParams.get('utm_source')).toBe('reddit-openai');
  expect(url.searchParams.get('utm_campaign')).toBe('launch-converter');
  expect(url.searchParams.get('utm_content')).toBe('final');

  expect(await context.cookies()).toEqual([]);
  await page.goto('/custom-gpts-retiring');
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
  expect(await hrefs(page)).toEqual(ownLinks('custom-gpts-retiring.html'));
});

test('only the tags the visitor arrived with are carried', async ({ page }) => {
  await offlineWithStore(page);
  await page.goto('/custom-gpts-retiring?utm_source=hn-converter&utm_medium=social&fbclid=x');
  const href = new URL(await page.locator(STORE_LINK).first().getAttribute('href') || '');
  expect(Object.fromEntries(href.searchParams)).toEqual({
    utm_source: 'hn-converter', utm_campaign: 'hub-pages', utm_content: 'header', utm_medium: 'social'
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the store links are the page\'s own, correct links', async ({ page }) => {
    await offlineWithStore(page);
    await page.goto(`/custom-gpts-retiring${ARRIVAL}`);
    expect(await hrefs(page)).toEqual(ownLinks('custom-gpts-retiring.html'));
  });
});
