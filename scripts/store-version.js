#!/usr/bin/env node
// The store-version check: reads the version the Chrome Web Store serves for Ghostype and, when it
// differs from claims/store-version.json, stores it and rewrites the pages' claim blocks for it
// (scripts/claims.js). The scheduled workflow .github/workflows/store-version.yml runs it, commits
// the change to main and posts the report on the "Growth report" issue. README, "Claims".
//
//   node scripts/store-version.js [--report report.md]   read the store's listing page
//   node scripts/store-version.js --page saved.html       read a saved listing page instead (tests)
//   node scripts/store-version.js --url <address>         read the listing from another address
//   --today YYYY-MM-DD                                     the date to record (default: today, UTC)
//   node scripts/store-version.js --unpublished --from 0.3.3 --to 0.5.1 --report report.md
//        the report for a new version the workflow could not publish (its tests or its push failed)
//
// It writes the report (Markdown, for the issue comment) only when there is something to report:
// a new version, or a failure to read one. On a failure it keeps the last known version and the
// pages as they are, and exits 1. Exits 0 otherwise. No dependencies: Node's own modules only.
const fs = require('fs');
const claims = require('./claims');

/** The listing's Details section: <div …>Version</div><div …>0.5.1</div>. */
const DETAILS_VERSION = />\s*Version\s*<\/div>\s*<div[^>]*>\s*(\d+\.\d+\.\d+)\s*</;

/** The version a store listing page shows in its Details, or null when it shows none. */
function versionOnPage(html) {
  return html.match(DETAILS_VERSION)?.[1] ?? null;
}

/** The listing page, in English, from a file or the network. */
async function readPage({ page, url }) {
  if (page) return fs.readFileSync(page, 'utf8');
  const response = await fetch(url, { headers: { 'Accept-Language': 'en-US' }, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`the store answered ${response.status} ${response.statusText}`);
  return response.text();
}

/** The listing's address: the stored source, in English. */
function listingUrl(source) {
  const url = new URL(source);
  url.searchParams.set('hl', 'en');
  return url.href;
}

/**
 * Checks the store once. Returns { status: 'same' | 'changed' | 'failed', from, to, pages, error }:
 * on 'changed' claims/store-version.json and the pages are already rewritten.
 */
async function check({ page, url, today }) {
  const stored = claims.storeVersion();
  const from = stored.version;
  let to;
  try {
    to = versionOnPage(await readPage({ page, url: url || listingUrl(stored.source) }));
    if (!to) throw new Error('the listing page shows no version in its Details');
  } catch (e) {
    return { status: 'failed', from, error: e instanceof Error ? e.message : String(e) };
  }
  if (to === from) return { status: 'same', from, to };
  claims.writeStoreVersion({ ...stored, version: to, checked: today });
  return { status: 'changed', from, to, pages: claims.run({ version: to }) };
}

/** The comment for the Growth report issue, or null when there is nothing to report. */
function report(result, { today, runUrl }) {
  const run = runUrl ? ` ([run](${runUrl}))` : '';
  if (result.status === 'changed') {
    const pages = result.pages.length ? result.pages.map(p => `\`${p}\``).join(', ') : 'none (no claim changes wording)';
    return `**Store version: ${result.from} to ${result.to}** (${today})${run}\n\n` +
      `The Chrome Web Store now serves Ghostype ${result.to}. docs.ghostype.ca's claims now follow it; pages rewritten: ${pages}.\n`;
  }
  if (result.status === 'unpublished') {
    return `**Store version: ${result.from} to ${result.to}, not published** (${today})${run}\n\n` +
      `The Chrome Web Store now serves Ghostype ${result.to}, but the workflow could not publish the pages for it (the site's tests or the push to main failed; see the run), so docs.ghostype.ca still makes the claims for ${result.from}. Fix it, then run the workflow again by hand.\n`;
  }
  if (result.status === 'failed') {
    return `**Store version: could not be read** (${today})${run}\n\n` +
      `The scheduled check failed: ${result.error}. The site keeps the claims for ${result.from}, the last version read.\n`;
  }
  return null;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const opt = name => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined; };
  const today = opt('--today') || new Date().toISOString().slice(0, 10);
  const out = opt('--report');
  const runUrl = process.env.GITHUB_RUN_ID && `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`;
  if (args.includes('--unpublished')) {
    const text = report({ status: 'unpublished', from: opt('--from'), to: opt('--to') }, { today, runUrl });
    if (out) fs.writeFileSync(out, text);
    else process.stdout.write(text);
    process.exit(0);
  }
  check({ page: opt('--page'), url: opt('--url'), today }).then(result => {
    const text = report(result, { today, runUrl });
    if (text && out) fs.writeFileSync(out, text);
    if (result.status === 'failed') console.error(`Store version: could not be read (${result.error}); keeping ${result.from}.`);
    else if (result.status === 'same') console.log(`Store version: still ${result.from}.`);
    else console.log(`Store version: ${result.from} to ${result.to}. Wrote: ${result.pages.join(', ') || 'no page'}.`);
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `status=${result.status}\nfrom=${result.from}\nversion=${result.to || result.from}\n`);
    process.exit(result.status === 'failed' ? 1 : 0);
  });
}

module.exports = { versionOnPage, listingUrl, check, report };
