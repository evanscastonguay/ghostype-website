// @ts-check
// The PAUSE switch (README, "Pause"; ghostype-chrome ADR 0008, hard limits): a file named PAUSE at
// the site's root stops everything that would reach the outside. The scripts refuse to make a kit's
// issue, a directory's approval issue or a muse.ai brief; the scheduled workflow commits and comments
// nothing. Each test runs the scripts in a copy of the site.
const { test, expect } = require('@playwright/test');
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { siteCopy } = require('./helpers');

test.skip(() => test.info().project.name === 'phone', 'runs once: no browser involved');

const node = (dir, ...args) => spawnSync('node', args, { cwd: dir, encoding: 'utf8' });
const approved = dir => {
  const file = path.join(dir, 'comments.json');
  fs.writeFileSync(file, JSON.stringify([{ author_association: 'OWNER', created_at: '2026-12-20T10:00:00Z',
    body: 'Listing: approved (utm_source=alternativeto, utm_campaign=directories)' }]));
  return file;
};

test('with PAUSE at the root, no kit issue, directory issue or muse.ai brief is made; without it, they are', () => {
  const dir = siteCopy();
  const made = [
    () => node(dir, 'scripts/kits.js', 'issue', 'kits/launch-converter', '--version', '0.3.3'),
    () => node(dir, 'scripts/directories.js', 'issue', 'alternativeto', '--version', '0.5.1'),
    () => node(dir, 'scripts/directories.js', 'brief', 'alternativeto', '--comments', approved(dir), '--version', '0.5.1')
  ];
  for (const make of made) expect(make().status, make().stderr).toBe(0);

  fs.writeFileSync(path.join(dir, 'PAUSE'), 'Paused by the owner.\n');
  for (const make of made) {
    const r = make();
    expect(r.status).toBe(1);
    expect(r.stdout).toBe('');
    expect(r.stderr).toMatch(/Paused: PAUSE is at the site's root/);
  }
  // Checking stays possible while paused: it makes nothing.
  expect(node(dir, 'scripts/kits.js', '--check').status).toBe(0);
  expect(node(dir, 'scripts/directories.js', '--check').status).toBe(0);
});

test('the scheduled workflow commits and comments nothing while PAUSE is at the root', () => {
  const workflow = fs.readFileSync(path.join(__dirname, '..', '.github', 'workflows', 'store-version.yml'), 'utf8');
  // Its first step after checkout reads the switch; every step that reads the store, writes, commits or comments waits on it.
  expect(workflow).toMatch(/- id: pause\n\s+run: \|\n\s+if \[ -f PAUSE \]/);
  const steps = workflow.split(/\n {6}- /).slice(1);
  const acting = steps.filter(s => /git push|gh issue comment|scripts\/store-version\.js|scripts\/live-from\.js/.test(s));
  expect(acting.length).toBeGreaterThanOrEqual(3);
  for (const step of acting) expect(step, step.split('\n')[0]).toMatch(/steps\.pause\.outputs\.paused != 'true'/);
});
