// @ts-check
// Kits (README, "Kits"): what the owner posts, one file per place under kits/<Growth experiment>/.
// The kit check (scripts/kits.js) runs here on every kit, and on one fixture per rule
// (tests/fixtures/kits/). Nothing here reaches the network, and nothing is posted anywhere.
const { test, expect } = require('@playwright/test');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadKit, listKits, checkKit, checkKits, renderIssue } = require('../scripts/kits.js');

const ROOT = path.resolve(__dirname, '..');
const FIXTURE = name => loadKit(path.join(__dirname, 'fixtures', 'kits', name));

test.skip(() => test.info().project.name === 'phone', 'runs once: no browser involved');

test('every kit under kits/ passes the kit check for the store\'s version, and no two places share a Carrier', () => {
  const kits = listKits();
  expect(kits.map(k => k.experiment)).toContain('launch-converter');
  expect(checkKits(kits)).toEqual([]);
});

test('two places with the same Carrier fail the kit check, wherever they are', () => {
  const good = FIXTURE('good');
  const copy = { ...FIXTURE('good'), experiment: 'launch-fixture' };
  expect(checkKits([good, copy], { version: '0.3.3' })).toEqual(expect.arrayContaining([expect.stringMatching(/Carrier hn-fixture is used twice/)]));
});

test('a kit that keeps every rule passes the kit check', () => {
  expect(checkKit(FIXTURE('good'), { version: '0.3.3' })).toEqual([]);
});

test('a link to Ghostype without its Carrier and Growth experiment tag fails the kit check', () => {
  const problems = checkKit(FIXTURE('untagged-link'), { version: '0.3.3' });
  expect(problems).toHaveLength(1);
  expect(problems[0]).toMatch(/reddit-fixture.*not tagged utm_source=reddit-fixture&utm_campaign=launch-fixture/);
});

test('a claim the store\'s version does not make true fails the kit check', () => {
  const problems = checkKit(FIXTURE('claim-not-true'), { version: '0.3.3' });
  expect(problems).toHaveLength(1);
  expect(problems[0]).toMatch(/faq-sites@0\.4\.0.*store serves 0\.3\.3/);
  // Once the store serves 0.5.1, the same words are true.
  expect(checkKit(FIXTURE('claim-not-true'), { version: '0.5.1' })).toEqual([]);
});

test('a post that does not disclose the owner made Ghostype fails the kit check', () => {
  const problems = checkKit(FIXTURE('no-disclosure'), { version: '0.3.3' });
  expect(problems).toEqual([expect.stringMatching(/reddit-fixture.*does not disclose.*Disclosure: I made Ghostype\./)]);
  // A place with no disclosure at all fails too, even with no written text (Hacker News).
  const kit = FIXTURE('good');
  delete kit.places[0].disclosure;
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([expect.stringMatching(/hn-fixture.*no disclosure/)]);
});

test('written text in a Hacker News kit fails the kit check: facts, links and a checklist only', () => {
  const problems = checkKit(FIXTURE('hn-written-text'), { version: '0.3.3' });
  expect(problems).toEqual([expect.stringMatching(/hn-fixture.*Hacker News.*written text/)]);
});

test('written text in a Product Hunt comment kit fails the kit check', () => {
  const problems = checkKit(FIXTURE('ph-comment-written-text'), { version: '0.3.3' });
  expect(problems).toEqual([expect.stringMatching(/ph-fixture.*Product Hunt.*written text/)]);
});

test('a place must say where, when (with sources) and its rules as checked on a date, each with a source', () => {
  const kit = FIXTURE('good');
  const [hn, reddit] = kit.places;
  delete hn.when;
  reddit.rules.list[0].source = '';
  reddit.rules.checked = 'last week';
  const problems = checkKit(kit, { version: '0.3.3' });
  expect(problems).toEqual([
    expect.stringMatching(/hn-fixture.*when/),
    expect.stringMatching(/reddit-fixture.*rules.*checked/),
    expect.stringMatching(/reddit-fixture.*rule .*no source/)
  ]);
});

test('a link to Ghostype outside the kit\'s landing page fails the kit check', () => {
  const kit = FIXTURE('good');
  kit.places[1].links.push({ label: 'Store', url: 'https://chromewebstore.google.com/detail/oigaibkppeamhdagigbnleokjolbdmfa?utm_source=reddit-fixture&utm_campaign=launch-fixture' });
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([expect.stringMatching(/reddit-fixture.*chromewebstore.*not .*custom-gpts-retiring/)]);
});

// The issue the owner posts from (renderIssue, and `node scripts/kits.js issue <kit folder>`).
// The line the weekly Growth report reads from the issue's comments (ghostype-chrome
// scripts/growth/posted.js, LINE): the owner pastes the link in place of the placeholder.
const POSTED = /^[ \t]*Posted:[ \t]*(https?:\/\/\S+)[ \t]*\(utm_source=([^,\s)]+),[ \t]*utm_campaign=([^,\s)]+)\)/gm;
const pasted = body => body.replace(/<paste the link here>/g, 'https://example.com/post/1');
const RECORDED = '2026-12-05';
const accounts = reddit => ({ about: 'fixture', accounts: { reddit: { recorded: RECORDED, history: '', ...reddit } } });
const ISSUE = { version: '0.3.3', today: '2026-12-08' };

test('the issue body says where, when, the rules with their sources, the words or facts, and the tagged links of every place', () => {
  const body = renderIssue(loadKit(path.join(ROOT, 'kits', 'launch-converter')), ISSUE);
  for (const place of ['Show HN', 'r/OpenAI', 'r/ChatGPT']) expect(body).toContain(`## ${place}`);
  expect(body).toContain('https://news.ycombinator.com/submit');
  expect(body).toContain('Wednesday Dec 9, 2026, at 15:00 UTC');
  expect(body).toContain('checked on 2026-12-04');
  expect(body).toContain('https://news.ycombinator.com/newsguidelines.html');
  expect(body).toContain('https://docs.ghostype.ca/custom-gpts-retiring?utm_source=reddit-openai&utm_campaign=launch-converter#converter');
  // Claims are worded for the store's version: 0.3.3 is ChatGPT only.
  expect(body).not.toContain('{{claim:');
  expect(body).toContain('type a prompt\'s short Trigger in ChatGPT and press Tab');
  expect(body).not.toContain('Gemini, Claude or Grok and press Tab');
  // The Show HN gives no text to paste: the owner writes it.
  const hn = body.slice(body.indexOf('## Show HN'), body.indexOf('## r/OpenAI'));
  expect(hn).toContain('Write every word yourself');
  expect(hn).not.toContain('```text');
  expect(body.slice(body.indexOf('## r/OpenAI'))).toContain('```text');
});

test('the issue prefills one Posted line per place, which the Growth report reads once the link is pasted', () => {
  const body = renderIssue(loadKit(path.join(ROOT, 'kits', 'launch-converter')), ISSUE);
  expect([...body.matchAll(POSTED)]).toHaveLength(0);
  const lines = [...pasted(body).matchAll(POSTED)].map(([, link, carrier, experiment]) => ({ link, carrier, experiment }));
  expect(lines).toEqual(['hn-converter', 'reddit-openai', 'reddit-chatgpt'].map(carrier =>
    ({ link: 'https://example.com/post/1', carrier, experiment: 'launch-converter' })));
});

test('with no record of the owner\'s accounts, the Reddit posts stay, with the account-history warning', () => {
  const body = renderIssue(loadKit(path.join(ROOT, 'kits', 'launch-converter')), ISSUE);
  expect(body).toContain('## r/OpenAI');
  expect(body).toMatch(/Reddit account: not recorded/);
  expect([...pasted(body).matchAll(POSTED)]).toHaveLength(3);
});

test('when the owner\'s Reddit account has little history, the kit drops the Reddit posts and says why', () => {
  const body = renderIssue(loadKit(path.join(ROOT, 'kits', 'launch-converter')),
    { ...ISSUE, accounts: accounts({ has: true, ageMonths: 0, karma: 3, active: false }) });
  expect(body).toContain('## Show HN');
  expect(body).not.toContain('## r/OpenAI');
  expect(body).toMatch(/Dropped: r\/OpenAI.*little history.*karma 3/);
  expect(body).toMatch(/Dropped: r\/ChatGPT/);
  expect([...pasted(body).matchAll(POSTED)].map(m => m[2])).toEqual(['hn-converter']);

  const none = renderIssue(loadKit(path.join(ROOT, 'kits', 'launch-converter')),
    { ...ISSUE, accounts: accounts({ has: false, ageMonths: null, karma: null, active: false }) });
  expect(none).toMatch(/Dropped: r\/OpenAI.*no Reddit account/);
});

test('when the owner\'s Reddit account has history, the Reddit posts stay with no warning', () => {
  const body = renderIssue(loadKit(path.join(ROOT, 'kits', 'launch-converter')),
    { ...ISSUE, accounts: accounts({ has: true, ageMonths: 30, karma: 2400, active: true, history: 'comments weekly' }) });
  expect(body).toContain('## r/OpenAI');
  expect(body).not.toMatch(/Dropped:/);
  expect(body).not.toMatch(/Reddit account: not recorded/);
});

test('the issue script prints the body for a kit, reads the accounts file, and refuses a kit that fails the check', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kits-'));
  const file = path.join(dir, 'community-accounts.json');
  fs.writeFileSync(file, JSON.stringify(accounts({ has: true, ageMonths: 1, karma: 5, active: true })));
  const run = (...args) => spawnSync('node', ['scripts/kits.js', ...args], { cwd: ROOT, encoding: 'utf8' });

  const ok = run('issue', 'kits/launch-converter', '--accounts', file, '--version', '0.3.3');
  expect(ok.status, ok.stderr).toBe(0);
  expect(ok.stdout).toContain('## Show HN');
  expect(ok.stdout).toMatch(/Dropped: r\/OpenAI/);

  const bad = run('issue', 'tests/fixtures/kits/untagged-link', '--version', '0.3.3');
  expect(bad.status).toBe(1);
  expect(bad.stderr).toMatch(/not tagged/);

  expect(run('--check').status).toBe(0);
});

test('a claim that is not in the claims list fails the kit check', () => {
  const kit = FIXTURE('good');
  kit.places[1].post.body += ' {{claim:no-such-claim}}';
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([expect.stringMatching(/no claim "no-such-claim"/)]);
});

// Thread answers (ghostype-chrome #159): each week's answers are one kit, kits/thread-answers/<YYYY-MM-DD>/,
// made on the owner's Mac and never committed. Each answer is a comment in someone's thread.
const WEEK = () => loadKit(path.join(__dirname, 'fixtures', 'kits', 'thread-answers', '2026-12-07'));
const answerOf = kit => kit.places[0];

test('a thread answer that helps first, names Ghostype once and discloses the affiliation passes the kit check', () => {
  expect(checkKit(WEEK(), { version: '0.3.3' })).toEqual([]);
});

test('a thread answer that names Ghostype more than once, besides its disclosure, fails the kit check', () => {
  const kit = WEEK();
  answerOf(kit).post.body = answerOf(kit).post.body.replace('\n\nDisclosure:', ' Did I mention Ghostype?\n\nDisclosure:');
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([expect.stringMatching(/reddit-chatgpt-20261207-1.*names Ghostype 2 times.*once/)]);
});

test('a thread answer that leads with Ghostype, before it helps, fails the kit check', () => {
  const kit = WEEK();
  answerOf(kit).post.body = 'Try this. {{claim:kit-ghostype-what}} https://chromewebstore.google.com/detail/oigaibkppeamhdagigbnleokjolbdmfa?utm_source=reddit-chatgpt-20261207-1&utm_campaign=thread-answers\n\nDisclosure: I made Ghostype.';
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([expect.stringMatching(/reddit-chatgpt-20261207-1.*help without Ghostype first.*2 words/)]);
});

test('a thread in a community that bans promotion or AI-written text fails the kit check, so it gets no answer', () => {
  for (const [field, value] of [['promotion', 'banned'], ['aiText', 'banned']]) {
    const kit = WEEK();
    answerOf(kit).rules[field] = value;
    expect(checkKit(kit, { version: '0.3.3' })).toEqual([expect.stringMatching(new RegExp(`reddit-chatgpt-20261207-1.*${field === 'promotion' ? 'bans promotion' : 'bans AI-written text'}`))]);
  }
  const unknown = WEEK();
  delete answerOf(unknown).rules.promotion;
  delete answerOf(unknown).rules.disclosedAnswers;
  expect(checkKit(unknown, { version: '0.3.3' })).toEqual([
    expect.stringMatching(/rules\.promotion must be allowed or disclosed/),
    expect.stringMatching(/rules\.disclosedAnswers/)
  ]);
});

test('the week\'s issue gives each answer its thread\'s link and date, the community\'s rule on disclosed answers, the answer, its expiry and a Posted line', () => {
  const body = renderIssue(WEEK(), ISSUE);
  expect(body).toContain('Made from `kits/thread-answers/2026-12-07/`');
  const answer =body.slice(body.indexOf('## r/ChatGPT: Where do you keep'));
  expect(answer).toContain('**Thread:** [Where do you keep the prompts you reuse every day?](https://www.reddit.com/r/ChatGPT/comments/abc123/where_do_you_keep_the_prompts_you_reuse/), asked on 2026-12-03');
  expect(answer).toContain('**Rule on disclosed answers:** Self-promotion is allowed in a reply that answers the question and says you made the tool. Promotion: disclosed; AI-written text: not stated.');
  expect(answer).toContain('**Expires on 2026-12-14:** not posted by then, it is marked expired; don\'t post it after that.');
  expect(answer).toMatch(/```text\nKeep one plain text file[\s\S]*Ghostype is a free Chrome extension[\s\S]*Disclosure: I made Ghostype\.\n```/);
  expect([...pasted(body).matchAll(POSTED)].map(m => [m[2], m[3]])).toEqual([['reddit-chatgpt-20261207-1', 'thread-answers']]);
});

test('the check script checks one kit and lists each place\'s problems as JSON, so the weekly job drops the failing answers', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kits-'));
  const week = path.join(__dirname, 'fixtures', 'kits', 'thread-answers', '2026-12-07');
  for (const f of fs.readdirSync(week)) fs.copyFileSync(path.join(week, f), path.join(dir, f));
  const bad = JSON.parse(fs.readFileSync(path.join(dir, 'reddit-chatgpt-20261207-1.json'), 'utf8'));
  bad.carrier = 'quora-prompts-20261207-2';
  bad.rules.aiText = 'banned';
  fs.writeFileSync(path.join(dir, 'quora-prompts-20261207-2.json'), JSON.stringify(bad));
  const kit = JSON.parse(fs.readFileSync(path.join(dir, 'kit.json'), 'utf8'));
  fs.writeFileSync(path.join(dir, 'kit.json'), JSON.stringify({ ...kit, places: [...kit.places, bad.carrier] }));

  const r = spawnSync('node', ['scripts/kits.js', '--check', dir, '--json', '--version', '0.3.3'], { cwd: ROOT, encoding: 'utf8' });
  expect(r.status, r.stderr).toBe(1);
  const problems = JSON.parse(r.stdout);
  expect(Object.keys(problems)).toEqual(['reddit-chatgpt-20261207-1', 'quora-prompts-20261207-2']);
  expect(problems['reddit-chatgpt-20261207-1']).toEqual([]);
  // The copy keeps the original's tagged links, so it also fails the tag rule.
  expect(problems['quora-prompts-20261207-2']).toEqual(expect.arrayContaining([expect.stringMatching(/bans AI-written text/), expect.stringMatching(/not tagged/)]));
});

test('the kit check finds each week\'s thread answers under kits/thread-answers/<date>/ beside the launch kits', () => {
  const kits = listKits(path.join(__dirname, 'fixtures', 'kits'));
  expect(kits.map(k => path.relative(path.join(__dirname, 'fixtures', 'kits'), k.dir))).toEqual(expect.arrayContaining(['good', path.join('thread-answers', '2026-12-07')]));
});

test('a thread answer needs its thread\'s link, title and date, asked in the 14 days before the week, and is a comment', () => {
  const kit = WEEK();
  answerOf(kit).thread.date = '2026-11-22';
  answerOf(kit).form = 'post';
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([
    expect.stringMatching(/form must be comment/),
    expect.stringMatching(/thread.*2026-11-22.*14 days before 2026-12-07/)
  ]);
  const none = WEEK();
  delete answerOf(none).thread;
  expect(checkKit(none, { version: '0.3.3' })).toEqual([expect.stringMatching(/thread: needs its url, title and date/)]);
});
