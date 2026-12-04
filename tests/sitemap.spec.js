// @ts-check
// The sitemap lists every public page, and robots.txt points to it (spec ghostype-chrome #145).
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://docs.ghostype.ca';
/** Root .html files that are not public pages: Search Console's check, and the old policy address that redirects. */
const NOT_PAGES = ['google59dce9526b6c6ca1.html', 'privacy-policy.html'];
/** A page's public address: as the site links to it (no .html, except the privacy policy's long-standing one). */
const address = file => file === 'index.html' ? `${SITE}/` : file === 'privacy.html' ? `${SITE}/privacy.html` : `${SITE}/${file.replace(/\.html$/, '')}`;

const listed = async request => {
  const xml = await (await request.get('/sitemap.xml')).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
};

test('the sitemap lists every public page, once', async ({ request }) => {
  const pages = fs.readdirSync(ROOT).filter(f => f.endsWith('.html') && !NOT_PAGES.includes(f)).map(address);
  const locs = await listed(request);
  expect([...locs].sort()).toEqual([...pages].sort());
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
