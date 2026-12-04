#!/usr/bin/env node
// Which pages are live. live-from.json gives each new page the day it goes live, at most 2 new pages
// a week (README, "Which pages go live in which week"). Before its day a page is built and committed,
// but this script keeps it unpublished in every way a search engine or a visitor would find it:
//   - it is not in sitemap.xml (this script writes the sitemap: every page of the site that is live);
//   - it carries <meta name="robots" content="noindex">;
//   - every link to it from another page sits in a live block, <!-- live:<page> --> … <!-- /live:<page> -->,
//     which this script turns into an HTML comment until the page is live, and back after.
// The daily workflow (.github/workflows/store-version.yml) runs it and commits what changes to main.
//
//   node scripts/live-from.js [--today YYYY-MM-DD]          write the pages and the sitemap for that day (default: today, UTC)
//   node scripts/live-from.js --check [--today YYYY-MM-DD]  fail if a page or the sitemap is not up to date for that day
//
// No dependencies: Node's own modules only.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://docs.ghostype.ca';
const NOINDEX = '<meta name="robots" content="noindex">';
const BLOCK = /<!-- live:([a-z0-9-]+) -->([\s\S]*?)<!-- \/live:\1 -->/g;
const OPENING = /<!-- live:([a-z0-9-]+) -->/g;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The site's pages, the one definition of them: each .html file at the root, except Google's Search
 * Console check and pages that only redirect elsewhere. { file, slug, path, address } each, where
 * `path` is how the site links to it and `address` its public address (the privacy policy keeps its
 * long-standing .html address).
 */
function sitePages(root = ROOT) {
  return fs.readdirSync(root)
    .filter(f => f.endsWith('.html') && !f.startsWith('google'))
    .filter(f => !/http-equiv="refresh"/.test(fs.readFileSync(path.join(root, f), 'utf8')))
    .sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)))
    .map(file => {
      const slug = file.replace(/\.html$/, '');
      const p = file === 'index.html' ? '/' : `/${slug}`;
      return { file, slug, path: p, address: `${SITE}${file === 'privacy.html' ? '/privacy.html' : p}` };
    });
}

/** The schedule: [{ page, from }], from live-from.json. */
const loadSchedule = (root = ROOT) => JSON.parse(fs.readFileSync(path.join(root, 'live-from.json'), 'utf8')).pages;

/** Whether a page is live on `today`: a page with no day in the schedule always is. */
function isLive(slug, today, schedule) {
  const entry = schedule.find(p => p.page === slug);
  return !entry || entry.from <= today;
}

/** The Monday of a day's week, YYYY-MM-DD. */
const mondayOf = day => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

/** What is wrong with a schedule: a page that is not a page of the site, a bad day, or more than 2 new pages in a week. */
function scheduleProblems(schedule, root = ROOT) {
  const problems = [];
  const weeks = {};
  for (const { page, from } of schedule) {
    if (!fs.existsSync(path.join(root, `${page}.html`))) problems.push(`live-from.json: ${page}: there is no ${page}.html`);
    if (!DATE.test(from || '')) problems.push(`live-from.json: ${page}: from must be a day, YYYY-MM-DD`);
    else (weeks[mondayOf(from)] ||= []).push(page);
  }
  for (const [week, pages] of Object.entries(weeks)) {
    if (pages.length > 2) problems.push(`live-from.json: ${pages.length} new pages go live in the week of ${week} (${pages.join(', ')}); at most 2 a week`);
  }
  return problems;
}

/** A page's HTML for `today`: noindex until its own day, and each live block shown or commented out. */
function render(html, slug, today, schedule) {
  if ([...html.matchAll(OPENING)].length !== [...html.matchAll(BLOCK)].length) {
    throw new Error(`${slug}.html: a live block has no matching <!-- /live:<page> -->`);
  }
  let out = html.replace(BLOCK, (_, target, inner) => {
    const hidden = inner.match(/^<!--([\s\S]*)-->$/);
    const content = hidden ? hidden[1] : inner;
    if (/<!--|-->/.test(content)) throw new Error(`${slug}.html: the live block for ${target} holds a comment; it can't be hidden in one`);
    return `<!-- live:${target} -->${isLive(target, today, schedule) ? content : `<!--${content}-->`}<!-- /live:${target} -->`;
  });
  // A link to a page that is not live yet must sit in its live block, so it can be hidden.
  const visible = out.replace(/<!--[\s\S]*?-->/g, '');
  for (const [, target] of visible.matchAll(/href="(?:https:\/\/docs\.ghostype\.ca\/)?([a-z0-9-]+)(?:\.html)?(?:[#?][^"]*)?"/g)) {
    if (target !== slug && !isLive(target, today, schedule)) {
      throw new Error(`${slug}.html links to ${target}, which is not live until ${schedule.find(p => p.page === target).from}: put the link in <!-- live:${target} --> … <!-- /live:${target} -->`);
    }
  }
  out = out.replace(new RegExp(`\\n[ \\t]*${NOINDEX}`, 'g'), '');
  if (!isLive(slug, today, schedule)) out = out.replace(/(\n([ \t]*)<meta name="viewport"[^>]*>)/, `$1\n$2${NOINDEX}`);
  return out;
}

/** sitemap.xml: every page of the site live on `today`. */
function sitemap(today, schedule, root = ROOT) {
  const urls = sitePages(root).filter(p => isLive(p.slug, today, schedule)).map(p => `  <url><loc>${p.address}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

/**
 * Writes (or, with check, only compares) every page and the sitemap for `today`. Returns
 * { changed: the files that differ, live: the scheduled pages live that day }.
 */
function run({ today, check = false, root = ROOT }) {
  const schedule = loadSchedule(root);
  const problems = scheduleProblems(schedule, root);
  if (problems.length) throw new Error(problems.join('\n'));
  const files = Object.fromEntries(sitePages(root).map(p => {
    const html = fs.readFileSync(path.join(root, p.file), 'utf8');
    return [p.file, render(html, p.slug, today, schedule)];
  }));
  files['sitemap.xml'] = sitemap(today, schedule, root);
  const changed = Object.keys(files).filter(f => fs.readFileSync(path.join(root, f), 'utf8') !== files[f]);
  if (!check) for (const f of changed) fs.writeFileSync(path.join(root, f), files[f]);
  return { changed, live: schedule.filter(p => isLive(p.page, today, schedule)).map(p => p.page) };
}

module.exports = { sitePages, loadSchedule, isLive, scheduleProblems, render, sitemap, run };

if (require.main === module) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--today');
  const today = at >= 0 ? args[at + 1] : new Date().toISOString().slice(0, 10);
  const check = args.includes('--check');
  if (!DATE.test(today || '')) {
    console.error('Usage: node scripts/live-from.js [--check] [--today YYYY-MM-DD]');
    process.exit(2);
  }
  try {
    const before = run({ today, check: true }).changed;
    if (check) {
      if (before.length) {
        console.error(`Not up to date with live-from.json for ${today}: ${before.join(', ')}. Run: node scripts/live-from.js`);
        process.exit(1);
      }
      console.log(`Up to date for ${today}.`);
      process.exit(0);
    }
    // Which pages go live, for the workflow's commit message: those whose noindex this run removes.
    const schedule = loadSchedule();
    const wasHidden = schedule.filter(p => fs.readFileSync(path.join(ROOT, `${p.page}.html`), 'utf8').includes(NOINDEX)).map(p => p.page);
    const { changed } = run({ today });
    const wentLive = wasHidden.filter(page => isLive(page, today, schedule));
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed.length > 0}\nlive=${wentLive.join(' ')}\n`);
    console.log(changed.length ? `Wrote for ${today}: ${changed.join(', ')}` : `Up to date for ${today}.`);
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}
