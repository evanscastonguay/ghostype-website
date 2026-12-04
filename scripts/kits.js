#!/usr/bin/env node
// Kits: what the owner posts for a launch, one file per place, under kits/<Growth experiment>/
// (README, "Kits"). This script checks them and turns one into the GitHub issue the owner posts from.
//
//   node scripts/kits.js --check                  check every kit under kits/ (the site tests run it too)
//   node scripts/kits.js issue kits/<experiment>  print the kit's issue body (Markdown)
//        [--accounts <community-accounts.json>]   the owner's accounts (ghostype-chrome growth/community-accounts.json)
//        [--version 0.5.1]                        the store version to word the claims for (default: the stored one)
//
// No dependencies: Node's own modules only. It never posts anything anywhere.
const fs = require('fs');
const path = require('path');
const { loadClaims, storeVersion, claimFor, text } = require('./claims.js');

const ROOT = path.resolve(__dirname, '..');

/** A kit folder: kit.json plus one <carrier>.json per place, in kit.json's order. */
function loadKit(dir) {
  const read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const kit = read('kit.json');
  return { ...kit, dir, places: kit.places.map(carrier => ({ file: `${carrier}.json`, ...read(`${carrier}.json`) })) };
}

/** The hosts whose links lead to Ghostype, so must carry the place's tag. Other links (sources) may not. */
const GHOSTYPE_HOSTS = ['docs.ghostype.ca', 'ghostype.ca', 'chromewebstore.google.com', 'chrome.google.com'];
const URL_IN_TEXT = /https?:\/\/[^\s)>\]"']+/g;

/** Every piece of text the owner posts from a place: the post, the facts and the links. */
function postedText(place) {
  return [place.post?.title, place.post?.body, ...(place.facts || []), ...(place.links || []).map(l => l.url)].filter(Boolean);
}

function tagProblems(kit, place) {
  const problems = [];
  const urls = postedText(place).flatMap(t => t.match(URL_IN_TEXT) || []);
  for (const raw of urls) {
    const url = new URL(raw.replace(/[.,;:!?]+$/, ''));
    if (!GHOSTYPE_HOSTS.includes(url.hostname)) continue;
    const tag = `utm_source=${place.carrier}&utm_campaign=${kit.experiment}`;
    if (url.searchParams.get('utm_source') !== place.carrier || url.searchParams.get('utm_campaign') !== kit.experiment) {
      problems.push(`${place.file}: link ${raw} is not tagged ${tag}`);
    }
    if (kit.landing && `${url.origin}${url.pathname}` !== kit.landing) {
      problems.push(`${place.file}: link ${raw} does not lead to the kit's landing page, ${kit.landing}`);
    }
  }
  return problems;
}

// A claim in a kit's text: {{claim:<id>}} is the claim's words for the store's version;
// {{claim:<id>@<version>}} pins the wording that needs that version (true only while it is the store's).
const CLAIM_REF = /\{\{claim:([a-z0-9-]+)(?:@(\d+\.\d+\.\d+))?\}\}/g;

/** The claim a reference stands for when the store serves `version`, or the reason it is not true. */
function resolveClaim(id, pinned, version, list) {
  if (!list.some(c => c.id === id)) return { problem: `no claim "${id}" in claims/claims.json` };
  const claim = claimFor(id, version, list);
  const ref = pinned ? `${id}@${pinned}` : id;
  if (!claim) return { problem: `claim ${ref} is not true while the store serves ${version}` };
  if (pinned && claim.needs !== pinned) {
    return { problem: `claim ${ref} is not the wording that is true while the store serves ${version} (that is ${id}@${claim.needs})` };
  }
  return { claim };
}

function claimProblems(place, version, list) {
  const problems = [];
  for (const t of postedText(place)) {
    for (const [, id, pinned] of t.matchAll(CLAIM_REF)) {
      const { problem } = resolveClaim(id, pinned, version, list);
      if (problem) problems.push(`${place.file}: ${problem}`);
    }
  }
  return problems;
}

/**
 * Places where the owner must write every word: Hacker News posts and comments ("Please don't put
 * generated text in HN posts", news.ycombinator.com/newsguidelines.html) and Product Hunt comments
 * ("What To Avoid: AI-Generated Comments", Product Hunt's commenting guidelines). Their kits hold
 * facts, links and a checklist, and no `post`.
 */
const SITE_NAMES = { 'hacker-news': 'Hacker News', 'product-hunt': 'Product Hunt', reddit: 'Reddit', quora: 'Quora' };
const factsOnly = place => place.site === 'hacker-news' || (place.site === 'product-hunt' && place.form === 'comment');

function writtenTextProblems(place) {
  if (!factsOnly(place) || !place.post) return [];
  const what = place.site === 'hacker-news' ? 'Hacker News kit' : 'Product Hunt comment kit';
  return [`${place.file}: a ${SITE_NAMES[place.site]} kit holds written text (post); a ${what} holds facts, links and a checklist only, and the owner writes the words`];
}

function disclosureProblems(place) {
  if (!place.disclosure?.trim()) return [`${place.file}: no disclosure (say that the owner made Ghostype)`];
  if (factsOnly(place) || !place.post) return [];
  if (!place.post.body?.includes(place.disclosure)) return [`${place.file}: the post does not disclose the affiliation: its body must include "${place.disclosure}"`];
  return [];
}

/**
 * Thread answers (ghostype-chrome #159): a comment in someone's thread that helps without Ghostype,
 * names it once, and says the owner made it. The body is read with its claims worded for `version`.
 */
const THREAD_ANSWERS = 'thread-answers';
const HELP_FIRST_WORDS = 40; // the answer's own help, before it names Ghostype
const THREAD_DAYS = 14; // threads asked in the 14 days before the week
const PROMOTION = ['allowed', 'disclosed']; // a community that bans promotion gets no answer
const AI_TEXT = ['allowed', 'not stated']; // nor one that bans AI-written text

const daysBefore = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) - days * 864e5).toISOString().slice(0, 10);

function threadAnswerProblems(kit, place, version, list) {
  if (kit.experiment !== THREAD_ANSWERS) return [];
  const problems = [];
  const say = p => problems.push(`${place.file}: ${p}`);
  if (place.form !== 'comment') say('form must be comment: a thread answer is a reply in the thread');
  const t = place.thread;
  if (!isUrl(t?.url) || !t?.title || !DATE.test(t?.date || '')) say('thread: needs its url, title and date (YYYY-MM-DD)');
  else if (t.date < daysBefore(kit.window.from, THREAD_DAYS) || t.date > kit.window.from) {
    say(`thread asked on ${t.date}, not in the ${THREAD_DAYS} days before ${kit.window.from}`);
  }
  const rules = place.rules || {};
  if (rules.promotion === 'banned') say('the community bans promotion: no answer there');
  else if (!PROMOTION.includes(rules.promotion)) say(`rules.promotion must be ${PROMOTION.join(' or ')} (or banned, and then no answer)`);
  if (rules.aiText === 'banned') say('the community bans AI-written text: no answer there');
  else if (!AI_TEXT.includes(rules.aiText)) say(`rules.aiText must be ${AI_TEXT.join(' or ')} (or banned, and then no answer)`);
  if (!rules.disclosedAnswers?.trim()) say('rules.disclosedAnswers: needs the community\'s rule on an answer that discloses its maker\'s tool');
  if (!place.post?.body) return problems;
  const answer = withClaims(place.post.body.split(place.disclosure || '\u0000').join(''), version, list);
  const names = answer.match(/Ghostype/g) || [];
  if (names.length !== 1) say(`the answer names Ghostype ${names.length} times besides its disclosure; a thread answer names it once`);
  const before = answer.slice(0, answer.indexOf('Ghostype')).split(/\s+/).filter(Boolean).length;
  if (names.length && before < HELP_FIRST_WORDS) {
    say(`the answer must help without Ghostype first: ${before} words come before it names Ghostype, at least ${HELP_FIRST_WORDS} must`);
  }
  return problems;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isUrl = s => /^https:\/\/\S+$/.test(s || '');

/** What every place must say: where, when (with sources) and the place's rules as checked on a date, with sources. */
function formatProblems(place) {
  const problems = [];
  const say = p => problems.push(`${place.file}: ${p}`);
  if (`${place.carrier}.json` !== place.file) say(`carrier "${place.carrier}" must be the file's name`);
  if (!place.place) say('no place (its name, for example "r/OpenAI")');
  if (!SITE_NAMES[place.site] && place.site !== 'other') say(`site must be one of ${[...Object.keys(SITE_NAMES), 'other'].join(', ')}`);
  if (!['post', 'comment'].includes(place.form)) say('form must be post or comment');
  if (!isUrl(place.where?.url) || !place.where?.how) say('where: needs a url and how to post there');
  if (!place.when?.text || !place.when?.why || !place.when?.sources?.length || !place.when.sources.every(isUrl)) {
    say('when: needs the best time to post (text), why, and its sources');
  }
  if (!DATE.test(place.rules?.checked || '')) say('rules: needs the date they were checked on (checked: YYYY-MM-DD)');
  if (!place.rules?.list?.length) say('rules: needs the place\'s rules (list)');
  for (const r of place.rules?.list || []) if (!isUrl(r.source)) say(`rule "${r.rule}" has no source`);
  if (!place.links?.length) say('no links');
  return problems;
}

/**
 * Every problem with a kit; [] when it keeps every rule. `version` is the store's version the claims
 * must be true for (default: claims/store-version.json); `claims` the claims list (default: claims/claims.json).
 */
function checkKit(kit, { version = storeVersion().version, claims = loadClaims() } = {}) {
  return kit.places.flatMap(place => [
    ...formatProblems(place),
    ...tagProblems(kit, place),
    ...claimProblems(place, version, claims),
    ...disclosureProblems(place),
    ...writtenTextProblems(place),
    ...threadAnswerProblems(kit, place, version, claims)
  ]);
}

/**
 * Every kit under kits/: one folder per Growth experiment, or, for the weekly thread answers, one
 * folder per week inside the experiment's folder (kits/thread-answers/<YYYY-MM-DD>/).
 */
const KITS = path.join(ROOT, 'kits');
const listKits = (dir = KITS) => fs.readdirSync(dir, { withFileTypes: true })
  .filter(d => d.isDirectory()).map(d => path.join(dir, d.name))
  .flatMap(sub => (fs.existsSync(path.join(sub, 'kit.json')) ? [loadKit(sub)] : listKits(sub)));

/** Every problem with these kits: each kit's, and a Carrier used by two places (each place is its own Carrier). */
function checkKits(kits, options = {}) {
  const problems = kits.flatMap(kit => checkKit(kit, options).map(p => `${path.basename(kit.dir)}/${p}`));
  const seen = new Set();
  for (const place of kits.flatMap(k => k.places)) {
    if (seen.has(place.carrier)) problems.push(`Carrier ${place.carrier} is used twice: every place needs its own`);
    seen.add(place.carrier);
  }
  return problems;
}

// ── The issue the owner posts from ────────────────────────────────────────────────────────────

/**
 * Account readiness. The owner's accounts come from ghostype-chrome's growth/community-accounts.json
 * (the setup guide, #151; private, so it is passed in, never copied here):
 *   { accounts: { reddit: { has, ageMonths, karma, active, history, recorded }, hackerNews: {…}, productHunt: {…}, quora: {…} } }
 * Subreddits filter new and quiet accounts (AutoModerator), and r/OpenAI asks members to take part
 * before they promote, so a Reddit place is dropped when the Reddit account has little history:
 * no account, never posted or commented, karma under 100 or younger than a month (our threshold:
 * no subreddit publishes its own). A place whose account is not recorded stays, with a warning.
 */
const ACCOUNT_NAMES = { reddit: 'Reddit', hackerNews: 'Hacker News', productHunt: 'Product Hunt', quora: 'Quora' };
const HISTORY_NEEDED = { reddit: { karma: 100, ageMonths: 1 } };

/** { drop } (the reason the place is left out), { warn } (a line to read first), or {} for a place's account. */
function accountReadiness(account, record) {
  if (!account) return {};
  const name = ACCOUNT_NAMES[account] || account;
  const entry = record?.accounts?.[account];
  const needed = HISTORY_NEEDED[account];
  if (!entry) {
    return { warn: `${name} account: not recorded (ghostype-chrome growth/community-accounts.json, from the setup guide).`
      + (needed ? ` Communities filter new or quiet accounts: post only from a ${name} account with ordinary history; otherwise skip this place and say why on this issue.` : '') };
  }
  if (!entry.has) {
    return needed
      ? { drop: `you have no ${name} account, and a new account's posts are filtered. Take part for about two weeks first.` }
      : { warn: `${name} account: you have none yet; make one before posting.` };
  }
  if (!needed) return {};
  const little = [];
  if (!entry.active) little.push('no posts or comments yet');
  if (entry.karma !== null && entry.karma < needed.karma) little.push(`karma ${entry.karma}`);
  if (entry.ageMonths !== null && entry.ageMonths < needed.ageMonths) little.push(`${entry.ageMonths} months old`);
  if (little.length) {
    return { drop: `your ${name} account has little history (${little.join(', ')}; recorded ${entry.recorded}), so the post would likely be filtered or read as spam. Take part for about two weeks first.` };
  }
  if (entry.karma === null || entry.ageMonths === null) return { warn: `${name} account: its karma or age is not recorded; check it has ordinary history before posting.` };
  return {};
}

/** The text with each {{claim:…}} replaced by the claim's words for the store's version. */
function withClaims(t, version, list) {
  return t.replace(CLAIM_REF, (ref, id, pinned) => {
    const { claim } = resolveClaim(id, pinned, version, list);
    return claim ? text(claim) : ref;
  });
}

/** The kit's folder under kits/: the experiment's, or for a week of thread answers, thread-answers/<date>. */
const kitFolder = kit => (kit.experiment === THREAD_ANSWERS ? `${THREAD_ANSWERS}/${path.basename(kit.dir)}` : path.basename(kit.dir));

const PLACEHOLDER = '<paste the link here>';
const postedLine = (kit, place) => `Posted: ${PLACEHOLDER} (utm_source=${place.carrier}, utm_campaign=${kit.experiment})`;

function placeSection(kit, place, readiness, version, list) {
  const w = t => withClaims(t, version, list);
  const out = [`## ${place.place}`, ''];
  if (kit.experiment === THREAD_ANSWERS) {
    const { thread, rules } = place;
    out.push(`**Thread:** [${thread.title}](${thread.url}), asked on ${thread.date}`, '');
    out.push(`**Rule on disclosed answers:** ${rules.disclosedAnswers} Promotion: ${rules.promotion}; AI-written text: ${rules.aiText}.`, '');
    out.push(`**Expires on ${kit.window.to}:** not posted by then, it is marked expired; don't post it after that.`, '');
  }
  out.push(`**Where:** ${place.where.url} (${place.where.how})`, '');
  out.push(`**When:** ${place.when.text}. ${place.when.why} Sources: ${place.when.sources.join(', ')}`, '');
  if (readiness.warn) out.push(`> **Read first.** ${readiness.warn}`, '');
  out.push(`**Rules of ${place.place}, checked on ${place.rules.checked}** (recheck them before posting):`, '');
  for (const r of place.rules.list) out.push(`- ${r.rule} ([source](${r.source}))`);
  out.push('');
  if (factsOnly(place)) {
    out.push(`**Write every word yourself:** ${SITE_NAMES[place.site]} forbids AI-written text, so this kit gives facts, links and a checklist only.`, '');
    out.push('**Facts:**', '', ...place.facts.map(f => `- ${w(f)}`), '');
  } else {
    out.push('**The post** (make the words yours; keep the dates, the sources and the disclosure):', '');
    if (place.post.title) out.push(`Title: ${w(place.post.title)}`, '');
    out.push('```text', w(place.post.body), '```', '');
    if (place.facts?.length) out.push('**Facts:**', '', ...place.facts.map(f => `- ${w(f)}`), '');
  }
  out.push(`**Disclosure:** ${place.disclosure}`, '');
  out.push('**Checklist:**', '', ...place.checklist.map(c => `- [ ] ${c}`), '');
  out.push('**Links** (each tagged with this place\'s Carrier):', '', ...place.links.map(l => `- ${l.label}: ${l.url}`), '');
  out.push('**Record it:** after posting, comment on this issue with this line, your post\'s link in place of the placeholder:', '');
  out.push('```', postedLine(kit, place), '```', '');
  return out.join('\n');
}

/**
 * The GitHub issue body (Markdown) the owner posts a kit from: where, when, the rules, the words or
 * facts, the tagged links and a prefilled Posted line per place. `accounts` is the owner's community
 * accounts record (or null: unknown); places whose account has too little history are dropped, with
 * the reason. Throws when the kit fails the kit check. The issue's title is the kit's `title`.
 */
function renderIssue(kit, { version = storeVersion().version, claims = loadClaims(), accounts = null, today = new Date().toISOString().slice(0, 10) } = {}) {
  const problems = checkKit(kit, { version, claims });
  if (problems.length) throw new Error(`the kit fails the kit check:\n${problems.join('\n')}`);
  const placed = kit.places.map(place => ({ place, readiness: accountReadiness(place.account, accounts) }));
  const kept = placed.filter(p => !p.readiness.drop);
  const dropped = placed.filter(p => p.readiness.drop);
  const out = [
    kit.summary, '',
    `**When:** ${kit.window.from} to ${kit.window.to}. Claims are worded for the version the Chrome Web Store serves, ${version}. Made from \`kits/${kitFolder(kit)}/\` on ${today}.`, '',
    '**Nothing here has been posted.** You post each place yourself, from your own account, and reply yourself. Agents never post.', '',
    `**Recording a post:** comment on this issue with the place's Posted line, the link pasted in place of \`${PLACEHOLDER}\`. The weekly Growth report reads those lines (from the owner, members or collaborators only) and follows each post's installs. Close the issue when every place is posted or skipped.`, ''
  ];
  if (dropped.length) {
    out.push('**Left out of this kit:**', '', ...dropped.map(({ place, readiness }) => `- Dropped: ${place.place}, because ${readiness.drop}`), '');
  }
  for (const { place, readiness } of kept) out.push(placeSection(kit, place, readiness, version, claims));
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

module.exports = { loadKit, listKits, checkKit, checkKits, renderIssue, accountReadiness };

if (require.main === module) {
  const args = process.argv.slice(2);
  const option = name => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const version = option('--version');
  const fail = message => {
    console.error(message);
    process.exit(1);
  };
  if (args[0] === '--check' && args[1] && !args[1].startsWith('--')) {
    // One kit; with --json, each place's problems by Carrier ([] when it passes).
    const kit = loadKit(path.resolve(args[1]));
    const options = version ? { version } : {};
    const byPlace = Object.fromEntries(kit.places.map(place => [place.carrier, checkKit({ ...kit, places: [place] }, options)]));
    const failed = Object.values(byPlace).some(p => p.length);
    if (args.includes('--json')) {
      console.log(JSON.stringify(byPlace, null, 2));
      process.exit(failed ? 1 : 0);
    }
    if (failed) fail(`Kit check failed:\n${Object.values(byPlace).flat().join('\n')}`);
    console.log('The kit passes the kit check.');
  } else if (args[0] === '--check') {
    const problems = checkKits(listKits(), version ? { version } : {});
    if (problems.length) fail(`Kit check failed:\n${problems.join('\n')}`);
    console.log('Every kit passes the kit check.');
  } else if (args[0] === 'issue' && args[1]) {
    const file = option('--accounts');
    try {
      const accounts = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
      process.stdout.write(renderIssue(loadKit(path.resolve(args[1])), { accounts, ...(version ? { version } : {}) }));
    } catch (e) {
      fail(e.message);
    }
  } else {
    fail('Usage: node scripts/kits.js --check | issue kits/<experiment> [--accounts <community-accounts.json>] [--version 0.5.1]');
  }
}
