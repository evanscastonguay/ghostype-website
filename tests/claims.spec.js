// @ts-check
// scripts/claims.js on the command line (README, "Claims"). Each test runs it in a copy of the site.
const { test, expect } = require('@playwright/test');
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { siteCopy } = require('./helpers');

test.skip(() => test.info().project.name === 'phone', 'runs once: no browser involved');

const claims = (dir, ...args) => spawnSync('node', ['scripts/claims.js', ...args], { cwd: dir, encoding: 'utf8' });
const pagesOf = dir => Object.fromEntries(fs.readdirSync(dir).filter(f => f.endsWith('.html')).map(f => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));

test('a Skill, what Ghostype imports, is capitalised; a chat\'s own skill is not (GLOSSARY.md)', () => {
  const { loadClaims, text } = require('../scripts/claims');
  const said = id => loadClaims().filter(c => c.id === id).map(text);
  expect(said('faq-skill-file')).toEqual([expect.stringContaining('Can Ghostype import a Skill file?')]);
  for (const t of said('gems-way-steps')) {
    expect(t).toContain('Download the skill Google made from your Gem');
    expect(t).toMatch(/the Skill \(its SKILL.md: a name and instructions\) becomes a Quickprompt whose Trigger is the Skill's name/);
  }
  expect(said('gems-faq-import')).toEqual([expect.stringMatching(/the skill Google made.*import it in Ghostype as a Skill/)]);
});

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
