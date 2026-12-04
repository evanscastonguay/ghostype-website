#!/usr/bin/env node
// Claims: every statement the site makes about Ghostype comes from claims/claims.json, and each
// claim records the store version it needs. A page holds claim blocks,
//   <!-- claim:<id> --> … <!-- /claim:<id> -->
// and this script writes into each block the claim for the version the Chrome Web Store serves
// (claims/store-version.json). The output is committed, so the claims are in the served HTML.
//
//   node scripts/claims.js                   write every page for the store's version
//   node scripts/claims.js --check           fail if a page is not up to date (CI runs it)
//   node scripts/claims.js --version 0.5.1   preview another version: writes the pages to a
//                                            temporary folder it names, never to the site
//   node scripts/claims.js --version 0.5.1 --write   write the site's pages for that version
//
// No dependencies: Node's own modules only. See README, "Claims".
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CLAIMS = path.join(ROOT, 'claims', 'claims.json');
const STORE_VERSION = path.join(ROOT, 'claims', 'store-version.json');
const BLOCK = /<!-- claim:([a-z0-9-]+) -->([\s\S]*?)<!-- \/claim:\1 -->/g;
const OPENING = /<!-- claim:([a-z0-9-]+) -->/g;
const VERSION = /^\d+\.\d+\.\d+$/;

/** -1, 0 or 1, comparing two versions such as 0.3.3 and 0.5.1. */
function compareVersions(a, b) {
  const [x, y] = [a, b].map(v => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  return 0;
}

/** Records the version the Chrome Web Store serves: { version, checked, source }. */
function writeStoreVersion(store, file = STORE_VERSION) {
  if (!VERSION.test(store.version || '')) throw new Error(`store-version: bad version ${JSON.stringify(store.version)}`);
  fs.writeFileSync(file, JSON.stringify(store, null, 2) + '\n');
}

/** The claims list, checked: each claim has an id, the version it needs, and its HTML. */
function loadClaims(file = CLAIMS) {
  const { claims } = JSON.parse(fs.readFileSync(file, 'utf8'));
  const seen = new Set();
  for (const c of claims) {
    if (!/^[a-z0-9-]+$/.test(c.id || '')) throw new Error(`claims: bad id ${JSON.stringify(c.id)}`);
    if (!VERSION.test(c.needs || '')) throw new Error(`claims: ${c.id} needs a version like 0.3.3, not ${JSON.stringify(c.needs)}`);
    if (typeof c.html !== 'string' || !c.html.trim()) throw new Error(`claims: ${c.id} (${c.needs}) has no html`);
    const key = `${c.id}@${c.needs}`;
    if (seen.has(key)) throw new Error(`claims: ${key} is listed twice`);
    seen.add(key);
  }
  return claims;
}

/** The version the Chrome Web Store serves, as last read: { version, checked }. */
function storeVersion(file = STORE_VERSION) {
  const store = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!VERSION.test(store.version || '')) throw new Error(`store-version: bad version ${JSON.stringify(store.version)}`);
  return store;
}

/**
 * The claim with this id that is true when the store serves this version: the one needing the
 * highest version not above it. null when every claim with this id needs a later version.
 */
function claimFor(id, version, claims = loadClaims()) {
  const variants = claims.filter(c => c.id === id);
  if (!variants.length) throw new Error(`claims: no claim "${id}" in claims/claims.json`);
  return variants
    .filter(c => compareVersions(c.needs, version) <= 0)
    .sort((a, b) => compareVersions(b.needs, a.needs))[0] || null;
}

/** A claim's words without markup, for places that are not HTML (kits). */
const text = claim => claim.html.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** The page's HTML with each claim block holding the claim for this store version (empty if none is true yet). */
function render(html, version, claims = loadClaims()) {
  const opened = [...html.matchAll(OPENING)].length;
  const blocks = [...html.matchAll(BLOCK)].length;
  if (opened !== blocks) throw new Error('claims: a claim block has no matching <!-- /claim:<id> -->');
  return html.replace(BLOCK, (_, id) => `<!-- claim:${id} -->${claimFor(id, version, claims)?.html ?? ''}<!-- /claim:${id} -->`);
}

/** The site's pages: the .html files at its root. */
const pages = () => fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).map(f => path.join(ROOT, f));

/**
 * Writes (or, with check, only compares) every page for the version: in place, or into the folder
 * `out` (a preview, leaving the site's pages as they are). Returns the pages that differ.
 */
function run({ version = storeVersion().version, check = false, out = null } = {}) {
  const claims = loadClaims();
  const changed = [];
  for (const file of pages()) {
    const html = fs.readFileSync(file, 'utf8');
    const rendered = render(html, version, claims);
    if (out) fs.writeFileSync(path.join(out, path.basename(file)), rendered);
    if (rendered === html) continue;
    changed.push(path.relative(ROOT, file));
    if (!check && !out) fs.writeFileSync(file, rendered);
  }
  return changed;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const at = args.indexOf('--version');
  const version = at >= 0 ? args[at + 1] : storeVersion().version;
  if (!VERSION.test(version || '')) {
    console.error('Usage: node scripts/claims.js [--check] [--version 0.5.1 [--write]]');
    process.exit(2);
  }
  // Another version than the store's is a preview unless --write says otherwise.
  if (at >= 0 && !check && !args.includes('--write')) {
    const out = fs.mkdtempSync(path.join(require('os').tmpdir(), `claims-${version}-`));
    const changed = run({ version, out });
    console.log(`Preview for ${version} in ${out}`);
    console.log(changed.length ? `Differs from the site: ${changed.join(', ')}` : 'Same as the site.');
    process.exit(0);
  }
  const changed = run({ version, check });
  if (check && changed.length) {
    console.error(`Not up to date with claims/ for store version ${version}: ${changed.join(', ')}. Run: node scripts/claims.js`);
    process.exit(1);
  }
  console.log(changed.length ? `${check ? 'Out of date' : 'Wrote'}: ${changed.join(', ')}` : `Up to date for store version ${version}.`);
}

module.exports = { STORE_VERSION, compareVersions, loadClaims, storeVersion, writeStoreVersion, claimFor, text, render, pages, run };
