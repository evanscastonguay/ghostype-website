// @ts-check
// Kits (README, "Kits"): what the owner posts, one file per place under kits/<Growth experiment>/.
// The kit check (scripts/kits.js) runs here on every kit, and on one fixture per rule
// (tests/fixtures/kits/). Nothing here reaches the network, and nothing is posted anywhere.
const { test, expect } = require('@playwright/test');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadKit, listKits, checkKit, checkKits, renderIssue, launchWindow, waitingKits } = require('../scripts/kits.js');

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

test('a link to a page that is not live yet when the kit\'s window opens fails the kit check', () => {
  const kit = FIXTURE('good');
  delete kit.landing;
  kit.places[0].links.push({ label: 'The hub', url: 'https://docs.ghostype.ca/save-prompts?utm_source=hn-fixture&utm_campaign=launch-fixture' });
  // The window opens on Dec 9; the hub goes live on Dec 14 (live-from.json).
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([expect.stringMatching(/hn-fixture.*save-prompts is not live until 2026-12-14.*window opens on 2026-12-09/)]);
  kit.window = { from: '2026-12-14', to: '2026-12-16' };
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([]);
});

test('a kit states what Ghostype does in some versions only through a claim: Supported sites, the Dock, Undo and Skills outside a claim fail', () => {
  const kit = FIXTURE('good');
  const place = kit.places[1];
  place.post.body = place.post.body.replace('Disclosure:', 'It works in Claude and Gemini too, with the Dock, Undo and Skills.\n\nDisclosure:');
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([
    expect.stringMatching(/reddit-fixture.*"Claude", "Gemini", "Dock", "Undo", "Skills".*\{\{claim:/)
  ]);
  // Inside a claim, the same words are fine; so are Claude Code and Agent Skills, which are not Ghostype's.
  place.post.body = place.post.body.replace(/It works in[^\n]*\n/, 'I built it with Claude Code; it imports Agent Skills. {{claim:faq-sites@0.3.3}}\n');
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([]);
  kit.places[0].facts.push('The Dock holds your Quickprompts.');
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([expect.stringMatching(/hn-fixture.*"Dock"/)]);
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

test('a Product Hunt launch kit has the listing fields within Product Hunt\'s limits, gallery images from the store-assets pipeline, and no written text', () => {
  expect(checkKit(FIXTURE('ph-launch'), { version: '0.3.3' })).toEqual([]);

  const kit = FIXTURE('ph-launch');
  const listing = kit.places[0].listing;
  listing.tagline = 'x'.repeat(61);
  listing.tags = ['a', 'b', 'c', 'd'];
  listing.gallery[1].file = 'my-own-screenshot.png';
  listing.url = 'https://chromewebstore.google.com/detail/oigaibkppeamhdagigbnleokjolbdmfa';
  kit.places[0].post = { body: 'Hi Product Hunt! I made Ghostype.' };
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([
    expect.stringMatching(/ph-fixture.*tagline.*60/),
    expect.stringMatching(/ph-fixture.*tags.*1 to 3/),
    expect.stringMatching(/ph-fixture.*gallery image my-own-screenshot\.png.*store-assets/),
    expect.stringMatching(/ph-fixture.*not tagged utm_source=ph-fixture/),
    expect.stringMatching(/ph-fixture.*Product Hunt.*written text/)
  ]);

  delete kit.places[0].listing;
  delete kit.places[0].post;
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([expect.stringMatching(/ph-fixture.*listing/)]);
});

test('the issue shows a Product Hunt launch\'s listing fields, gallery images and maker comment facts, with no comment to paste', () => {
  const body = renderIssue(FIXTURE('ph-launch'), { version: '0.3.3', today: '2026-12-08' });
  expect(body).toContain('Tagline: Prompt shortcuts for AI chats');
  expect(body).toContain('ChatGPT, on chatgpt.com, in Chrome on a computer.');
  expect(body).toMatch(/store-assets\/v0\.5\.1\/screenshot-1\.png.*gemini\.google\.com/);
  expect(body).toContain('Write every word yourself');
  expect(body).not.toContain('```text');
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

// The extension launch kit (ghostype-chrome #158): r/ClaudeAI, r/chrome_extensions,
// r/PromptEngineering and Product Hunt, once the store serves 0.5.1.
const EXTENSION = () => loadKit(path.join(ROOT, 'kits', 'launch-extension'));
const SERVED = { version: '0.5.1', checked: '2026-12-08', today: '2026-12-09' };

test('the extension launch kit fails the kit check, and gets no issue, while the store serves 0.3.3', () => {
  const problems = checkKit(EXTENSION(), { version: '0.3.3' });
  expect(problems).toContainEqual(expect.stringMatching(/needs the store to serve 0\.5\.1; the store serves 0\.3\.3/));
  expect(problems).toContainEqual(expect.stringMatching(/claim kit-extension-what is not true while the store serves 0\.3\.3/));
  expect(() => renderIssue(EXTENSION(), { version: '0.3.3', checked: '2026-12-04' })).toThrow(/needs the store to serve 0\.5\.1/);
  expect(checkKit(EXTENSION(), { version: '0.5.1' })).toEqual([]);
});

test('the extension launch kit\'s issue: the first full week after 0.5.1, four places, each tagged with its own Carrier to the store listing', () => {
  const body = renderIssue(EXTENSION(), SERVED);
  expect(body).toContain('**When:** 2026-12-14 to 2026-12-20');
  for (const place of ['r/ClaudeAI', 'r/chrome_extensions', 'r/PromptEngineering', 'Product Hunt']) expect(body).toContain(`## ${place}`);
  const lines = [...pasted(body).matchAll(POSTED)].map(([, , carrier, experiment]) => `${carrier} ${experiment}`);
  expect(lines).toEqual(['reddit-claudeai', 'reddit-chrome-extensions', 'reddit-promptengineering', 'product-hunt'].map(c => `${c} launch-extension`));
  for (const carrier of ['reddit-claudeai', 'reddit-chrome-extensions', 'reddit-promptengineering', 'product-hunt']) {
    expect(body).toContain(`https://chromewebstore.google.com/detail/oigaibkppeamhdagigbnleokjolbdmfa?utm_source=${carrier}&utm_campaign=launch-extension`);
  }
  expect(body).not.toContain('{{claim:');
  expect(body).toContain('ChatGPT, Claude, Gemini and Grok');
});

test('the three Reddit posts differ: no sentence of one is in another', () => {
  const reddit = EXTENSION().places.filter(p => p.site === 'reddit');
  expect(reddit).toHaveLength(3);
  const sentences = place => new Set(place.post.body.split(/(?<=[.!?:])\s+|\n+/).map(s => s.trim()).filter(s => s.length > 30 && !s.includes('{{claim:')));
  for (const a of reddit) {
    for (const b of reddit) {
      if (a === b) continue;
      expect([...sentences(a)].filter(s => sentences(b).has(s)), `${a.carrier} and ${b.carrier}`).toEqual([]);
    }
  }
  expect(new Set(reddit.map(p => p.post.title)).size).toBe(3);
  expect(new Set(reddit.map(p => p.disclosure)).size).toBe(3);
});

test('the r/ClaudeAI post is a "Built with Claude" post: what was built, how Claude was used, a demo and a prompt', () => {
  const claude = EXTENSION().places.find(p => p.carrier === 'reddit-claudeai');
  expect(claude.where.how).toMatch(/Built with Claude/);
  const body = renderIssue(EXTENSION(), SERVED);
  const section = body.slice(body.indexOf('## r/ClaudeAI'), body.indexOf('## r/chrome_extensions'));
  expect(section).toMatch(/What I built/);
  expect(section).toMatch(/How I used Claude/);
  expect(section).toMatch(/Demo/);
  expect(section).toMatch(/A prompt/);
  expect(section).toContain('https://www.youtube.com/watch?v=');
});

test('the Product Hunt part has the listing fields, gallery images from the store-assets pipeline, a launch-day checklist and maker comment facts only', () => {
  const ph = EXTENSION().places.find(p => p.site === 'product-hunt');
  expect(ph.post).toBeUndefined();
  expect(ph.listing.gallery.length).toBeGreaterThanOrEqual(2);
  for (const image of ph.listing.gallery) expect(image.file).toMatch(/^store-assets\/v0\.5\.1\//);
  expect(ph.checklist.join(' ')).toMatch(/12:01 am Pacific/);
  expect(ph.facts.length).toBeGreaterThan(3);
});

// The launch window of a kit that waits for a store version (kit.json "needs"): the first full
// week, Monday to Sunday, after the store started serving it, never touching Dec 21–Jan 4.

test('a launch window is the first full Monday-to-Sunday week after the day the store started serving the version', () => {
  expect(launchWindow('2026-12-08')).toEqual({ from: '2026-12-14', to: '2026-12-20' }); // a Tuesday
  expect(launchWindow('2026-12-12')).toEqual({ from: '2026-12-14', to: '2026-12-20' }); // a Saturday
  // Read on a Monday: that week is not full after it, so the next one.
  expect(launchWindow('2026-12-07')).toEqual({ from: '2026-12-14', to: '2026-12-20' });
});

test('a launch window never touches Dec 21–Jan 4: the holidays push it to the first full week after', () => {
  expect(launchWindow('2026-12-14')).toEqual({ from: '2027-01-11', to: '2027-01-17' });
  expect(launchWindow('2026-12-29')).toEqual({ from: '2027-01-11', to: '2027-01-17' });
  expect(launchWindow('2027-01-04')).toEqual({ from: '2027-01-11', to: '2027-01-17' });
  expect(launchWindow('2027-12-13')).toEqual({ from: '2028-01-10', to: '2028-01-16' });
  expect(launchWindow('2027-12-06')).toEqual({ from: '2027-12-13', to: '2027-12-19' });
});

test('a kit that needs a store version fails the kit check, and gets no issue, while the store serves an earlier one', () => {
  const kit = FIXTURE('waits-for-version');
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([expect.stringMatching(/needs the store to serve 0\.5\.1.*serves 0\.3\.3/)]);
  expect(() => renderIssue(kit, { version: '0.3.3', checked: '2026-12-04' })).toThrow(/needs the store to serve 0\.5\.1/);
  expect(checkKit(kit, { version: '0.5.1' })).toEqual([]);
});

test('checking every kit, a kit that waits for a store version is checked as for that version and reported as waiting', () => {
  const kits = [FIXTURE('claim-not-true'), FIXTURE('waits-for-version')];
  kits[0].places = [];
  expect(checkKits(kits, { version: '0.3.3' })).toEqual([]);
  expect(waitingKits(kits, { version: '0.3.3' })).toEqual([expect.stringMatching(/waits-for-version.*0\.5\.1.*0\.3\.3/)]);
  expect(waitingKits(kits, { version: '0.5.1' })).toEqual([]);
  // Its words are still checked: a broken claim fails even while it waits.
  kits[1].places[0].post.body += ' {{claim:no-such-claim}}';
  expect(checkKits(kits, { version: '0.3.3' })).toEqual([expect.stringMatching(/waits-for-version.*no claim "no-such-claim"/)]);
});

test('once the store serves the version a kit needs, its issue gives the first full week after the day it started serving it', () => {
  const body = renderIssue(FIXTURE('waits-for-version'), { version: '0.5.1', checked: '2026-12-08', today: '2026-12-09' });
  expect(body).toContain('**When:** 2026-12-14 to 2026-12-20');
  expect(body).toMatch(/first full week after the store started serving 0\.5\.1 \(2026-12-08\)/);
  // Made later than that week's start: the next full week after today.
  const late = renderIssue(FIXTURE('waits-for-version'), { version: '0.5.1', checked: '2026-12-08', today: '2026-12-15' });
  expect(late).toContain('**When:** 2027-01-11 to 2027-01-17');
});

test('when the owner\'s Reddit account has little history, a kit that waits keeps its Reddit posts, suggests two weeks of ordinary participation and moves the date', () => {
  const kit = FIXTURE('waits-for-version');
  const quiet = renderIssue(kit, { version: '0.5.1', checked: '2026-12-08', today: '2026-12-09', accounts: accounts({ has: true, ageMonths: 0, karma: 3, active: false }) });
  expect(quiet).toContain('## r/Fixture');
  expect(quiet).not.toMatch(/Dropped:/);
  expect(quiet).toMatch(/little history \(no posts or comments yet, karma 3/);
  expect(quiet).toMatch(/about two weeks of ordinary participation/);
  // Two weeks from Dec 9 is Dec 23: the holidays push the window to January.
  expect(quiet).toContain('**When:** 2027-01-11 to 2027-01-17');

  const ready = renderIssue(kit, { version: '0.5.1', checked: '2026-12-08', today: '2026-12-09', accounts: accounts({ has: true, ageMonths: 30, karma: 2400, active: true }) });
  expect(ready).toContain('**When:** 2026-12-14 to 2026-12-20');
  expect(ready).not.toMatch(/two weeks/);
});
