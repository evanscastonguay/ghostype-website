// @ts-check
// scripts/claims.js on the command line (README, "Claims"). Each test runs it in a copy of the site.
const { test, expect } = require('@playwright/test');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

test.skip(() => test.info().project.name === 'phone', 'runs once: no browser involved');

/** A copy of the site's pages, claims and scripts in a temporary folder. */
function siteCopy() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claims-'));
  for (const f of fs.readdirSync(ROOT).filter(f => f.endsWith('.html'))) fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  fs.cpSync(path.join(ROOT, 'claims'), path.join(dir, 'claims'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'scripts'), path.join(dir, 'scripts'), { recursive: true });
  return dir;
}

const claims = (dir, ...args) => spawnSync('node', ['scripts/claims.js', ...args], { cwd: dir, encoding: 'utf8' });
const pagesOf = dir => Object.fromEntries(fs.readdirSync(dir).filter(f => f.endsWith('.html')).map(f => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));

test('a preview for another version leaves the pages untouched and writes them to a folder it names', () => {
  const dir = siteCopy();
  const before = pagesOf(dir);
  expect(before['custom-gpts-retiring.html']).not.toContain('ChatGPT, Gemini, Claude and Grok');

  const run = claims(dir, '--version', '0.5.1');

  expect(run.status, run.stderr).toBe(0);
  expect(pagesOf(dir)).toEqual(before);
  expect(claims(dir, '--check').status).toBe(0);
  const out = (run.stdout.match(/^Preview for 0\.5\.1 in (\S+)$/m) || [])[1];
  expect(out, run.stdout).toBeTruthy();
  expect(fs.readFileSync(path.join(out, 'custom-gpts-retiring.html'), 'utf8')).toContain('ChatGPT, Gemini, Claude and Grok');
});

test('--write writes the pages for another version in place', () => {
  const dir = siteCopy();
  const run = claims(dir, '--version', '0.5.1', '--write');
  expect(run.status, run.stderr).toBe(0);
  expect(fs.readFileSync(path.join(dir, 'custom-gpts-retiring.html'), 'utf8')).toContain('ChatGPT, Gemini, Claude and Grok');
});
