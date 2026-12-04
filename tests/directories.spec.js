// @ts-check
// Directory listings (README, "Directories"): the list of directories and articles that invite
// submissions through their own form, one entry per directory, the owner's approval issue, the
// muse.ai hand-off and the status lines the weekly Growth report reads. scripts/directories.js.
// Nothing here reaches the network, opens an issue, calls muse.ai or submits anything.
const { test, expect } = require('@playwright/test');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const dirs = require('../scripts/directories.js');

const ROOT = path.resolve(__dirname, '..');
const FIXTURES = path.join(__dirname, 'fixtures', 'directories');
const fixture = () => dirs.loadDirectories(FIXTURES);
const CHECK = { carriers: [] };
const entryOf = (all, carrier) => all.entries.find(e => e.carrier === carrier);

test.skip(() => test.info().project.name === 'phone', 'runs once: no browser involved');

// ── The list and the entries ────────────────────────────────────────────────────────────────

test('every entry under directories/ passes the check, and the list keeps every rule', () => {
  const all = dirs.loadDirectories();
  expect(all.entries.map(e => e.carrier).sort()).toEqual(['alternativeto', 'futuretools', 'saashub']);
  expect(dirs.checkDirectories(all)).toEqual([]);
});

test('a fixture list and entries that keep every rule pass the check', () => {
  expect(dirs.checkDirectories(fixture(), CHECK)).toEqual([]);
});

test('a link to Ghostype without the directory\'s Carrier and the directories tag fails the check', () => {
  const all = fixture();
  entryOf(all, 'fixture-dir').fields[2].value = 'https://chromewebstore.google.com/detail/oigaibkppeamhdagigbnleokjolbdmfa';
  expect(dirs.checkDirectories(all, CHECK)).toEqual([
    expect.stringMatching(/fixture-dir\.json: Store link: .* not tagged utm_source=fixture-dir&utm_campaign=directories/)
  ]);
  // An entry with no tagged link at all could never be attributed.
  entryOf(all, 'fixture-dir').fields.splice(2, 1);
  expect(dirs.checkDirectories(all, CHECK)).toEqual([expect.stringMatching(/fixture-dir\.json: no tagged link to Ghostype/)]);
});

test('a field the site wants untagged must be untagged, and must cite one of the site\'s rules', () => {
  const all = fixture();
  const website = entryOf(all, 'fixture-dir').fields[1];
  website.value = 'https://docs.ghostype.ca/?utm_source=fixture-dir&utm_campaign=directories';
  website.untagged = 'https://example.com/elsewhere';
  expect(dirs.checkDirectories(all, CHECK)).toEqual([
    expect.stringMatching(/Website: untagged, but https:\/\/example\.com\/elsewhere is not one of Fixture Directory's rules/),
    expect.stringMatching(/Website: Fixture Directory allows no tag here/)
  ]);
});

test('a field over the site\'s limit, or with a link where the site allows none, fails the check', () => {
  const all = fixture();
  const [, , , tagline, description] = entryOf(all, 'fixture-dir').fields;
  tagline.max = 20;
  description.value += ' https://docs.ghostype.ca/?utm_source=fixture-dir&utm_campaign=directories';
  expect(dirs.checkDirectories(all, CHECK)).toEqual([
    expect.stringMatching(/Tagline: \d+ characters, over the site's limit of 20/),
    expect.stringMatching(/Description: the site allows no links here/)
  ]);
});

test('a claim that is unknown, or not true for the version the entry needs, fails the check', () => {
  const all = fixture();
  const entry = entryOf(all, 'fixture-dir');
  entry.fields[0].value = '{{claim:no-such-claim}}';
  expect(dirs.checkDirectories(all, CHECK)).toEqual([expect.stringMatching(/Name: no claim "no-such-claim"/)]);
  entry.fields[0].value = 'Ghostype';
  entry.needs = '0.3.3'; // dir-ghostype-short needs 0.4.0: four sites
  expect(dirs.checkDirectories(all, CHECK)).toEqual([expect.stringMatching(/Tagline: claim dir-ghostype-short is not true when the store serves 0\.3\.3/)]);
});

test('a paid directory, an email form, and missing dates, sources or reasons fail the check', () => {
  const all = fixture();
  const [dir, byhand] = all.list.included;
  dir.cost = '$5';
  dir.checked = 'last week';
  dir.rules[0].source = '';
  byhand.form = 'mailto:listings@example.org';
  delete byhand.submitterWhy;
  delete all.list.excluded[0].why;
  const problems = dirs.checkDirectories(all, CHECK);
  for (const p of [
    /Fixture Directory: is not free/,
    /Fixture Directory: needs the date its rules were checked/,
    /Fixture Directory: rule "Descriptions hold no links\." has no source/,
    /Fixture By Hand: needs the url of its own submission form/,
    /Fixture By Hand: submits by email/,
    /Fixture By Hand: says the owner submits it, but not why/,
    /excluded Paid Place: needs why/
  ]) expect(problems).toContainEqual(expect.stringMatching(p));
});

test('an entry for a site that is not an included directory, or whose Carrier a kit uses, fails the check', () => {
  const all = fixture();
  all.list.included.pop();
  expect(dirs.checkDirectories(all, CHECK)).toEqual([expect.stringMatching(/fixture-byhand\.json: fixture-byhand is not an included directory/)]);
  expect(dirs.checkDirectories(fixture(), { carriers: ['fixture-dir'] })).toEqual([expect.stringMatching(/Carrier fixture-dir is used by a kit/)]);
});

test('an entry is submittable only once the store serves the version it needs', () => {
  const entry = entryOf(fixture(), 'fixture-dir');
  expect(dirs.submittable(entry, '0.3.3')).toBe(false);
  expect(dirs.submittable(entry, '0.5.1')).toBe(true);
  expect(dirs.submittable(entry, '0.6.0')).toBe(true);
});

// ── The owner's approval issue ──────────────────────────────────────────────────────────────

const ISSUE = { ...CHECK, today: '2026-12-08' };

test('the approval issue gives the form, the cost, the dated rules with sources, who submits and every field\'s value', () => {
  const all = fixture();
  const body = dirs.renderApprovalIssue(entryOf(all, 'fixture-dir'), all, { ...ISSUE, version: '0.5.1' });
  expect(dirs.issueTitle(entryOf(all, 'fixture-dir'), all.list)).toBe('Directory listing: Fixture Directory (approve before it is submitted)');
  expect(body).toContain('**Form:** https://example.com/submit');
  expect(body).toContain('**Cost:** free.');
  expect(body).toContain('Nothing is paid, emailed or sent by direct message.');
  expect(body).toContain('**Rules of Fixture Directory, checked on 2026-12-04**');
  expect(body).toContain('- Descriptions hold no links. ([source](https://example.com/rules))');
  expect(body).toMatch(/\*\*Who submits:\*\* muse\.ai/);
  expect(body).toContain('| Store link | https://chromewebstore.google.com/detail/oigaibkppeamhdagigbnleokjolbdmfa?utm_source=fixture-dir&utm_campaign=directories |');
  // Claims are worded for the store's version: four sites from 0.4.0 on.
  expect(body).not.toContain('{{claim:');
  expect(body).toContain('type a short Trigger and press Tab in ChatGPT, Gemini, Claude or Grok');
  expect(body).toMatch(/\| Tagline \| .* \| \d+\/120 \|/);
  expect(body).toContain('| Notes | (leave blank) |');
  // The owner's email is asked for when submitting, never written in the issue.
  expect(body).toContain('| Your Email | your email (asked when submitting; never stored here) |');
  expect(body).toContain('**Submittable:** the Chrome Web Store serves 0.5.1');
  expect(body).toContain('Listing: approved (utm_source=fixture-dir, utm_campaign=directories)');
});

test('while the store serves an older version, the issue says the entry waits, with words for the version it needs', () => {
  const all = fixture();
  const body = dirs.renderApprovalIssue(entryOf(all, 'fixture-dir'), all, { ...ISSUE, version: '0.3.3' });
  expect(body).toContain('**Waits for the store.** The Chrome Web Store serves 0.3.3; this entry needs 0.5.1');
  expect(body).toContain('ChatGPT, Gemini, Claude or Grok');
});

test('a directory the owner submits by hand says so, and why', () => {
  const all = fixture();
  const body = dirs.renderApprovalIssue(entryOf(all, 'fixture-byhand'), all, { ...ISSUE, version: '0.5.1' });
  expect(body).toContain('**Who submits:** you, by hand. It asks AI agents to let their human submit.');
  expect(body).toContain('(needs your account, signed in)');
});

test('an entry that fails the check gets no issue', () => {
  const all = fixture();
  entryOf(all, 'fixture-dir').fields[2].value = 'https://chromewebstore.google.com/detail/x';
  expect(() => dirs.renderApprovalIssue(entryOf(all, 'fixture-dir'), all, ISSUE)).toThrow(/fails the check/);
});

// ── Status lines: the owner's approval and muse.ai's result, read by the Growth report ────────

const comment = (body, author = 'OWNER', date = '2026-12-10') => ({ body, author_association: author, created_at: `${date}T12:00:00Z` });
// The Growth report's Posted line (ghostype-chrome scripts/growth/posted.js, LINE).
const POSTED = /^[ \t]*Posted:[ \t]*(https?:\/\/\S+)[ \t]*\(utm_source=([^,\s)]+),[ \t]*utm_campaign=([^,\s)]+)\)/gm;

test('the approve line the issue prefills is read back as approved; only trusted authors count, and the latest line wins', () => {
  const all = fixture();
  const body = dirs.renderApprovalIssue(entryOf(all, 'fixture-dir'), all, { ...ISSUE, version: '0.5.1' });
  const approve = body.split('\n').find(l => l.startsWith('Listing: approved'));
  expect(dirs.listingStatus([comment(approve)])).toEqual({ 'fixture-dir': { state: 'approved', link: null, note: null, date: '2026-12-10' } });
  expect(dirs.listingStatus([comment(approve, 'NONE')])).toEqual({});
  const later = comment(`Thanks.\n${dirs.statusLine('fixture-dir', 'listed', { link: 'https://example.com/software/ghostype' })}`, 'OWNER', '2026-12-20');
  expect(dirs.listingStatus([comment(approve), later])['fixture-dir']).toEqual({ state: 'listed', link: 'https://example.com/software/ghostype', note: null, date: '2026-12-20' });
  // Lines of another Growth experiment are not a directory's.
  expect(dirs.listingStatus([comment('Listing: approved (utm_source=fixture-dir, utm_campaign=launch-converter)')])).toEqual({});
});

test('a listing that went live is recorded with the Posted line the Growth report already reads', () => {
  const line = dirs.postedLine('alternativeto', 'https://alternativeto.net/software/ghostype/about/');
  expect([...line.matchAll(POSTED)].map(m => m.slice(1))).toEqual([['https://alternativeto.net/software/ghostype/about/', 'alternativeto', 'directories']]);
});

// ── The muse.ai hand-off ────────────────────────────────────────────────────────────────────

const APPROVED = [comment('Listing: approved (utm_source=fixture-dir, utm_campaign=directories)')];
const HANDOFF = { ...CHECK, version: '0.5.1', comments: APPROVED, owner: { email: 'owner@example.com' } };

test('an approved entry gets a muse.ai brief: fill exactly these values, do not submit yet, answer with JSON', () => {
  const all = fixture();
  const { mode, form, fields, brief, submit } = dirs.museBrief(entryOf(all, 'fixture-dir'), all, HANDOFF);
  expect(mode).toBe('public');
  expect(form).toBe('https://example.com/submit');
  expect(fields['Your Email']).toBe('owner@example.com');
  expect(brief).toContain('Open https://example.com/submit and fill it with EXACTLY these values:');
  expect(brief).toContain('- Store link: https://chromewebstore.google.com/detail/oigaibkppeamhdagigbnleokjolbdmfa?utm_source=fixture-dir&utm_campaign=directories');
  expect(brief).toContain('- Tagline: Save your prompts once, then type a short Trigger and press Tab in ChatGPT, Gemini, Claude or Grok.');
  expect(brief).toContain('- Notes: (leave blank)');
  expect(brief).toContain('Do NOT submit yet.');
  expect(brief).toContain('Do not pay for anything, send any email or message anyone.');
  expect(brief).toContain('{"status":"filled","fields":{...values you actually entered...},"issues":[...]}');
  expect(submit).toContain('{"status":"submitted"');
});

test('muse.ai gets no brief before the owner approves, after it was submitted, or while the store serves an older version', () => {
  const all = fixture();
  const entry = entryOf(all, 'fixture-dir');
  expect(() => dirs.museBrief(entry, all, { ...HANDOFF, comments: [] })).toThrow(/has not approved fixture-dir/);
  expect(() => dirs.museBrief(entry, all, { ...HANDOFF, comments: [comment('Listing: approved (utm_source=fixture-dir, utm_campaign=directories)', 'CONTRIBUTOR')] })).toThrow(/has not approved/);
  expect(() => dirs.museBrief(entry, all, { ...HANDOFF, comments: [...APPROVED, comment(dirs.statusLine('fixture-dir', 'submitted'))] })).toThrow(/is submitted, not approved/);
  expect(() => dirs.museBrief(entry, all, { ...HANDOFF, version: '0.3.3' })).toThrow(/not submittable: the store serves 0\.3\.3/);
});

test('muse.ai never submits a directory the owner submits by hand, and asks for missing owner values', () => {
  const all = fixture();
  const comments = [comment('Listing: approved (utm_source=fixture-byhand, utm_campaign=directories)')];
  expect(() => dirs.museBrief(entryOf(all, 'fixture-byhand'), all, { ...HANDOFF, comments })).toThrow(/submitted by the owner, by hand/);
  expect(() => dirs.museBrief(entryOf(all, 'fixture-dir'), all, { ...HANDOFF, owner: {} })).toThrow(/owner's email is needed/);
});

test('what muse.ai filled is compared with the brief, field by field', () => {
  const all = fixture();
  const { fields } = dirs.museBrief(entryOf(all, 'fixture-dir'), all, HANDOFF);
  expect(dirs.filledDifferences(fields, { status: 'filled', fields: { ...fields } })).toEqual([]);
  expect(dirs.filledDifferences(fields, { status: 'filled', fields: { ...fields, Name: 'GhostType' } }))
    .toEqual([{ label: 'Name', expected: 'Ghostype', filled: 'GhostType' }]);
});

test('muse.ai\'s answer becomes the status line to comment, which reads back as the listing\'s state', () => {
  const submitted = dirs.recordLine('fixture-dir', { status: 'submitted', confirmation: 'Thanks, we review in 2 weeks' });
  expect(submitted).toBe('Listing: submitted (utm_source=fixture-dir, utm_campaign=directories) — Thanks, we review in 2 weeks');
  expect(dirs.listingStatus([...APPROVED, comment(submitted)])['fixture-dir']).toMatchObject({ state: 'submitted', note: '— Thanks, we review in 2 weeks' });
  const blocked = dirs.recordLine('fixture-dir', { status: 'blocked', issues: ['CAPTCHA'] });
  expect(dirs.listingStatus([comment(blocked)])['fixture-dir'].state).toBe('blocked');
  expect(() => dirs.recordLine('fixture-dir', { status: 'filled' })).toThrow(/only "submitted" or "blocked"/);
});

// ── The script ──────────────────────────────────────────────────────────────────────────────

test('the script checks, prints an issue, a brief for an approved entry and a status line, and refuses the rest', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'directories-'));
  const write = (name, value) => {
    const file = path.join(dir, name);
    fs.writeFileSync(file, JSON.stringify(value));
    return file;
  };
  const run = (...args) => spawnSync('node', ['scripts/directories.js', ...args], { cwd: ROOT, encoding: 'utf8' });

  const check = run('--check');
  expect(check.status, check.stderr).toBe(0);
  expect(check.stdout).toContain('Every directory entry passes the check.');

  const issue = run('issue', 'alternativeto', '--version', '0.5.1');
  expect(issue.status, issue.stderr).toBe(0);
  expect(issue.stdout).toContain('# Directory listing: AlternativeTo');
  expect(issue.stdout).toContain('https://alternativeto.net/manage-item/');

  const approved = write('comments.json', [comment('Listing: approved (utm_source=alternativeto, utm_campaign=directories)')]);
  const brief = run('brief', 'alternativeto', '--comments', approved, '--version', '0.5.1');
  expect(brief.status, brief.stderr).toBe(0);
  expect(JSON.parse(brief.stdout)).toMatchObject({ mode: 'logged-in', form: 'https://alternativeto.net/manage-item/' });

  const early = run('brief', 'alternativeto', '--comments', approved, '--version', '0.3.3');
  expect(early.status).toBe(1);
  expect(early.stderr).toMatch(/not submittable/);

  const record = run('record', 'alternativeto', '--muse', write('muse.json', { status: 'submitted', confirmation: 'Queued' }));
  expect(record.stdout.trim()).toBe('Listing: submitted (utm_source=alternativeto, utm_campaign=directories) — Queued');
});
