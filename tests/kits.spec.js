// @ts-check
// Kits (README, "Kits"): what the owner posts, one file per place under kits/<Growth experiment>/.
// The kit check (scripts/kits.js) runs here on every kit, and on one fixture per rule
// (tests/fixtures/kits/). Nothing here reaches the network, and nothing is posted anywhere.
const { test, expect } = require('@playwright/test');
const path = require('path');
const { loadKit, listKits, checkKit, checkKits } = require('../scripts/kits.js');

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

test('a claim that is not in the claims list fails the kit check', () => {
  const kit = FIXTURE('good');
  kit.places[1].post.body += ' {{claim:no-such-claim}}';
  expect(checkKit(kit, { version: '0.3.3' })).toEqual([expect.stringMatching(/no claim "no-such-claim"/)]);
});
