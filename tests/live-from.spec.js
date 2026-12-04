// @ts-check
// Which new pages are live (README, "Which pages go live in which week"): live-from.json gives each
// new page the day it goes live, at most 2 a week. Before that day scripts/live-from.js leaves the
// page out of sitemap.xml, marks it noindex, and hides every other page's link to it. Each test runs
// the script in a copy of the site, for a fixed day.
const { test, expect } = require('@playwright/test');
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { siteCopy } = require('./helpers');
const live = require('../scripts/live-from');

test.skip(() => test.info().project.name === 'phone', 'runs once: no browser involved');

const ROOT = path.resolve(__dirname, '..');
const NEW_PAGES = ['custom-gpts-retiring', 'gems-moving-to-skills', 'save-prompts', 'save-prompts-claude', 'save-prompts-gemini', 'save-prompts-chatgpt'];

const run = (dir, ...args) => spawnSync('node', ['scripts/live-from.js', ...args], { cwd: dir, encoding: 'utf8' });
const read = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8');
const sitemap = dir => [...read(dir, 'sitemap.xml').matchAll(/<loc>https:\/\/docs\.ghostype\.ca\/([^<]*)<\/loc>/g)].map(m => m[1]);
const noindex = html => /<meta name="robots" content="noindex">/.test(html);
/** The pages a page's HTML links to, as a visitor or a crawler sees it (comments are not links). */
const linksIn = html => [...html.replace(/<!--[\s\S]*?-->/g, '').matchAll(/href="(?:https:\/\/docs\.ghostype\.ca\/)?([a-z0-9-]+)(?:\.html)?(?:[#?][^"]*)?"/g)].map(m => m[1]);
/** Which pages link to `slug` (its own canonical link aside). */
const linkingTo = (dir, slug) => fs.readdirSync(dir).filter(f => f.endsWith('.html') && f !== `${slug}.html`)
  .filter(f => linksIn(read(dir, f)).includes(slug));

/** What a visitor and a crawler see on `day`: which new pages are in the sitemap, indexable, and linked from another page. */
function seenOn(day) {
  const dir = siteCopy();
  const r = run(dir, '--today', day);
  expect(r.status, r.stderr).toBe(0);
  const locs = sitemap(dir);
  return Object.fromEntries(NEW_PAGES.map(slug => [slug, {
    inSitemap: locs.includes(slug),
    indexable: !noindex(read(dir, `${slug}.html`)),
    linked: linkingTo(dir, slug).length > 0
  }]));
}
const LIVE = { inSitemap: true, indexable: true };
const HIDDEN = { inSitemap: false, indexable: false, linked: false };

test('the schedule puts at most 2 new pages live in any week, each an existing page', () => {
  expect(live.scheduleProblems(live.loadSchedule())).toEqual([]);
  expect(live.scheduleProblems([
    { page: 'save-prompts', from: '2026-12-14' }, { page: 'save-prompts-claude', from: '2026-12-15' }, { page: 'save-prompts-gemini', from: '2026-12-20' }
  ])).toEqual([expect.stringMatching(/3 new pages go live in the week of 2026-12-14/)]);
  expect(live.scheduleProblems([{ page: 'no-such-page', from: '2026-12-14' }])).toEqual([expect.stringMatching(/no-such-page\.html/)]);
});

test('on Dec 8 (the site PR merged), the retirement and Gems pages are live, and the "Save prompts" pages are not', () => {
  const seen = seenOn('2026-12-08');
  for (const slug of ['custom-gpts-retiring', 'gems-moving-to-skills']) expect(seen[slug], slug).toMatchObject(LIVE);
  for (const slug of ['save-prompts', 'save-prompts-claude', 'save-prompts-gemini', 'save-prompts-chatgpt']) expect(seen[slug], slug).toEqual(HIDDEN);
});

test('on Dec 14, the hub and the Claude page go live; the Gemini and ChatGPT pages stay hidden, the hub\'s links to them too', () => {
  const seen = seenOn('2026-12-14');
  for (const slug of ['custom-gpts-retiring', 'gems-moving-to-skills', 'save-prompts', 'save-prompts-claude']) expect(seen[slug], slug).toMatchObject({ ...LIVE, linked: true });
  for (const slug of ['save-prompts-gemini', 'save-prompts-chatgpt']) expect(seen[slug], slug).toEqual(HIDDEN);
});

test('on Dec 21, every page is live and linked', () => {
  const seen = seenOn('2026-12-21');
  for (const slug of NEW_PAGES) expect(seen[slug], slug).toEqual({ ...LIVE, linked: true });
});

test('a hidden link comes back as it was, and a second run on the same day changes nothing', () => {
  const dir = siteCopy();
  expect(run(dir, '--today', '2026-12-21').status).toBe(0);
  const pages = () => Object.fromEntries(fs.readdirSync(dir).filter(f => f.endsWith('.html') || f === 'sitemap.xml').map(f => [f, read(dir, f)]));
  const before = pages();
  expect(run(dir, '--today', '2026-12-08').status).toBe(0);
  expect(pages()).not.toEqual(before);
  expect(run(dir, '--today', '2026-12-21').status).toBe(0);
  expect(pages()).toEqual(before);
  const again = run(dir, '--today', '2026-12-21');
  expect(again.stdout).toMatch(/Up to date/);
});

test('--check fails while a page is out of date for the day, and says which', () => {
  const dir = siteCopy();
  expect(run(dir, '--today', '2026-12-08').status).toBe(0);
  expect(run(dir, '--check', '--today', '2026-12-08').status).toBe(0);
  const late = run(dir, '--check', '--today', '2026-12-14');
  expect(late.status).toBe(1);
  expect(late.stderr).toMatch(/save-prompts\.html/);
  expect(late.stderr).toMatch(/sitemap\.xml/);
});

test('the script tells the workflow what went live', () => {
  const dir = siteCopy();
  expect(run(dir, '--today', '2026-12-08').status).toBe(0);
  const out = path.join(dir, 'github-output');
  const r = spawnSync('node', ['scripts/live-from.js', '--today', '2026-12-14'], { cwd: dir, encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: out } });
  expect(r.status, r.stderr).toBe(0);
  expect(read(dir, 'github-output')).toContain('changed=true');
  expect(read(dir, 'github-output')).toContain('live=save-prompts save-prompts-claude');
});

test('the site as committed is what the script writes for one day of the schedule', () => {
  const days = ['2026-12-01', ...new Set(live.loadSchedule().map(p => p.from))];
  const committed = dir => Object.fromEntries(fs.readdirSync(dir).filter(f => f.endsWith('.html') || f === 'sitemap.xml').map(f => [f, read(dir, f)]));
  const site = committed(ROOT);
  const matches = days.filter(day => {
    const dir = siteCopy();
    run(dir, '--today', day);
    return JSON.stringify(committed(dir)) === JSON.stringify(site);
  });
  expect(matches.length, `the committed pages match no day of ${days.join(', ')}: run node scripts/live-from.js`).toBeGreaterThan(0);
});
