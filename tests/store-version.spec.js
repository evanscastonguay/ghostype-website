// @ts-check
// The store-version check (scripts/store-version.js, run by .github/workflows/store-version.yml):
// it reads the version the Chrome Web Store serves and, when it changes, updates
// claims/store-version.json and rewrites the pages' claim blocks for it (README, "Claims").
// Each test runs the script in a copy of the site, on a recorded store page; nothing reaches the network.
const { test, expect } = require('@playwright/test');
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { siteCopy: copyOfSite } = require('./helpers');

const ROOT = path.resolve(__dirname, '..');
const RECORDED = name => path.join(__dirname, 'fixtures', 'store', `${name}.html`);

test.skip(() => test.info().project.name === 'phone', 'runs once: no browser involved');

/** A copy of the site in a temporary folder, its store serving `version`. */
const siteCopy = (version = '0.3.3') => copyOfSite({ version });

/** Runs the check in the copy; `args` say where the store page comes from. */
function check(dir, args) {
  const report = path.join(dir, 'report.md');
  const run = spawnSync('node', ['scripts/store-version.js', ...args, '--report', report, '--today', '2026-12-09'], { cwd: dir, encoding: 'utf8' });
  return {
    status: run.status,
    output: run.stdout + run.stderr,
    report: fs.existsSync(report) ? fs.readFileSync(report, 'utf8') : null,
    stored: JSON.parse(fs.readFileSync(path.join(dir, 'claims', 'store-version.json'), 'utf8')),
    page: name => fs.readFileSync(path.join(dir, name), 'utf8')
  };
}

const upToDate = dir => spawnSync('node', ['scripts/claims.js', '--check'], { cwd: dir }).status === 0;

test('when the store starts serving 0.5.1, the stored version and the pages switch to it and the change is reported', async () => {
  const dir = siteCopy('0.3.3');
  const before = fs.readFileSync(path.join(dir, 'custom-gpts-retiring.html'), 'utf8');
  expect(before).not.toContain('ChatGPT, Gemini, Claude and Grok');

  const result = check(dir, ['--page', RECORDED('0.5.1')]);

  expect(result.status, result.output).toBe(0);
  expect(result.stored.version).toBe('0.5.1');
  expect(result.stored.checked).toBe('2026-12-09');
  expect(result.page('custom-gpts-retiring.html')).toContain('ChatGPT, Gemini, Claude and Grok');
  expect(upToDate(dir)).toBe(true);
  expect(result.report).toContain('0.3.3 to 0.5.1');
  expect(result.report).toContain('custom-gpts-retiring.html');
});

test('while the store still serves 0.3.3, nothing changes and nothing is reported', async () => {
  const dir = siteCopy('0.3.3');
  const before = fs.readFileSync(path.join(dir, 'custom-gpts-retiring.html'), 'utf8');

  const result = check(dir, ['--page', RECORDED('0.3.3')]);

  expect(result.status, result.output).toBe(0);
  expect(result.stored.version).toBe('0.3.3');
  expect(result.page('custom-gpts-retiring.html')).toBe(before);
  expect(result.report).toBeNull();
});

// The store's page with no version in it (its layout changed, or it erred), and a store that can't be reached.
for (const [what, args] of [
  ['the store page shows no version', ['--page', RECORDED('no-version')]],
  ['the store can\'t be reached', ['--url', 'http://127.0.0.1:9/detail/oigaibkppeamhdagigbnleokjolbdmfa']]
]) {
  test(`when ${what}, the last known version and its pages stay, and the failure is reported`, async () => {
    const dir = siteCopy('0.3.3');
    const before = fs.readFileSync(path.join(dir, 'custom-gpts-retiring.html'), 'utf8');

    const result = check(dir, args);

    expect(result.status, result.output).toBe(1);
    expect(result.stored.version).toBe('0.3.3');
    expect(result.page('custom-gpts-retiring.html')).toBe(before);
    expect(result.report).toContain('could not be read');
    expect(result.report).toContain('keeps the claims for 0.3.3');
  });
}

test('the check reads the listing the site\'s store links point to, in English', async () => {
  const { listingUrl } = require('../scripts/store-version');
  const { source } = JSON.parse(fs.readFileSync(path.join(ROOT, 'claims', 'store-version.json'), 'utf8'));
  const id = 'oigaibkppeamhdagigbnleokjolbdmfa';
  expect(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8')).toContain(`chromewebstore.google.com/detail/${id}?`);
  expect(listingUrl(source)).toBe(`https://chromewebstore.google.com/detail/${id}?hl=en`);
});

test('when the store changed but the site could not be published, the report says so instead of "claims now follow it"', () => {
  const dir = siteCopy('0.3.3');
  const report = path.join(dir, 'report.md');
  const run = spawnSync('node', ['scripts/store-version.js', '--unpublished', '--from', '0.3.3', '--to', '0.5.1', '--report', report, '--today', '2026-12-09'], { cwd: dir, encoding: 'utf8' });
  expect(run.status, run.stderr).toBe(0);
  const text = fs.readFileSync(report, 'utf8');
  expect(text).toContain('0.3.3 to 0.5.1');
  expect(text).toMatch(/not published/);
  expect(text).toMatch(/still makes the claims for 0\.3\.3/);
  expect(text).not.toMatch(/claims now follow it/);
});

/** The workflow's steps, each as its YAML text. */
const STEPS = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'store-version.yml'), 'utf8').split(/\n {6}- /).slice(1);
const step = id => STEPS.find(s => s.startsWith(`id: ${id}\n`)) || '';

test('the workflow runs the site\'s checks and tests before it pushes to main', () => {
  const publish = step('publish');
  expect(publish).toContain('git push origin HEAD:main');
  const pushAt = publish.indexOf('git push');
  for (const check of ['node scripts/claims.js --check', 'node scripts/live-from.js --check', 'npm test']) {
    expect(publish.indexOf(check), check).toBeGreaterThan(-1);
    expect(publish.indexOf(check), `${check} before the push`).toBeLessThan(pushAt);
  }
  // A shell step stops at the first failing command, so a failed test means no push.
  expect(publish).not.toMatch(/npm test \|\||set \+e/);
});

test('the workflow says the claims follow the store only once the push succeeded, and reports a failed one', () => {
  const comment = STEPS.find(s => s.includes('gh issue comment')) || '';
  expect(comment).toContain('${{ steps.publish.outcome }}');
  expect(comment).toMatch(/if \[ "\$STATUS" = changed \] && \[ "\$PUBLISHED" != success \]; then\n\s+node scripts\/store-version\.js --unpublished/);
});

test('the workflow runs every day, by hand and on each push to main, so a page goes live on its day and as soon as it is merged', () => {
  const workflow = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'store-version.yml'), 'utf8');
  expect(workflow).toMatch(/schedule:\n\s+- cron: '\d+ \d+ \* \* \*'/);
  expect(workflow).toMatch(/push:\n\s+branches: \[main\]/);
  expect(step('live')).toContain('node scripts/live-from.js');
  expect(step('publish')).toMatch(/git add [^\n]*sitemap\.xml/);
});
