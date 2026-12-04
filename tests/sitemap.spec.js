// @ts-check
// The sitemap lists every live page, and robots.txt points to it (spec ghostype-chrome #145).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const { sitePages } = require('../scripts/live-from');

const ROOT = path.resolve(__dirname, '..');

const SITE = 'https://docs.ghostype.ca';
const listed = async request => {
  const xml = await (await request.get('/sitemap.xml')).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
};

test('the sitemap lists every page that is live, once, and no page that is not yet', async ({ request }) => {
  // A page not live yet (live-from.json) carries noindex until its day; tests/live-from.spec.js checks the days.
  const pages = sitePages().filter(p => !fs.readFileSync(path.join(ROOT, p.file), 'utf8').includes('<meta name="robots" content="noindex">'));
  const locs = await listed(request);
  expect([...locs].sort()).toEqual(pages.map(p => p.address).sort());
  expect(locs).toContain(`${SITE}/custom-gpts-retiring`);
});

test('every address in the sitemap is served', async ({ request }) => {
  for (const loc of await listed(request)) {
    const response = await request.get(loc.replace(SITE, ''));
    expect(response.status(), loc).toBe(200);
  }
});

test('the sitemap is valid sitemap XML', async ({ request }) => {
  const response = await request.get('/sitemap.xml');
  expect(response.status()).toBe(200);
  const xml = await response.text();
  expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/);
  expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
});

test('robots.txt allows the site and points to the sitemap', async ({ request }) => {
  const response = await request.get('/robots.txt');
  expect(response.status()).toBe(200);
  const robots = await response.text();
  expect(robots).toMatch(/^User-agent: \*$/m);
  expect(robots).not.toMatch(/^Disallow: \/\s*$/m);
  expect(robots).toMatch(new RegExp(`^Sitemap: ${SITE}/sitemap.xml$`, 'm'));
});
