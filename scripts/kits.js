#!/usr/bin/env node
// Kits: what the owner posts for a launch, one file per place, under kits/<Growth experiment>/
// (README, "Kits"). This script checks them and turns one into the GitHub issue the owner posts from.
//
//   node scripts/kits.js --check                  check every kit under kits/ (the site tests run it too)
//   node scripts/kits.js issue kits/<experiment>  print the kit's issue body (Markdown)
//        [--accounts <community-accounts.json>]   the owner's accounts (ghostype-chrome growth/community-accounts.json)
//        [--version 0.5.1]                        the store version to word the claims for (default: the stored one)
//        [--checked YYYY-MM-DD]                   the day the store was read serving it (default: the stored one)
//   A kit with "needs": "0.5.1" gets no issue while the store serves an earlier version; --check
//   checks it as for that version and prints it as waiting.
//
// No dependencies: Node's own modules only. It never posts anything anywhere.
const fs = require('fs');
const path = require('path');
const { loadClaims, storeVersion, claimFor, text, compareVersions } = require('./claims.js');
const live = require('./live-from.js');
const { DATE, isUrl, CLAIM_REF, ghostypeLinks, taggedFor, PLACEHOLDER, postedLine, versionedWords, refuseIfPaused } = require('./growth.js');

const ROOT = path.resolve(__dirname, '..');

/** A kit folder: kit.json plus one <carrier>.json per place, in kit.json's order. */
function loadKit(dir) {
  const read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const kit = read('kit.json');
  return { ...kit, dir, places: kit.places.map(carrier => ({ file: `${carrier}.json`, ...read(`${carrier}.json`) })) };
}

/** Every piece of text the owner posts from a place: the post, a Product Hunt listing, the facts and the links. */
function postedText(place) {
  const listing = place.listing || {};
  return [place.post?.title, place.post?.body, listing.name, listing.tagline, listing.description, listing.url,
    ...(place.facts || []), ...(place.links || []).map(l => l.url)].filter(Boolean);
}

/**
 * Each link to Ghostype carries the place's tag and leads to the kit's landing page, if it has one,
 * and to a page that is live (live-from.json) by the day the kit's window opens (today, for a kit
 * that waits for a store version).
 */
function tagProblems(kit, place, { schedule, today }) {
  const problems = [];
  const opens = kit.window?.from || today;
  for (const { raw, url } of postedText(place).flatMap(ghostypeLinks)) {
    if (!taggedFor(url, place.carrier, kit.experiment)) {
      problems.push(`${place.file}: link ${raw} is not tagged utm_source=${place.carrier}&utm_campaign=${kit.experiment}`);
    }
    if (kit.landing && `${url.origin}${url.pathname}` !== kit.landing) {
      problems.push(`${place.file}: link ${raw} does not lead to the kit's landing page, ${kit.landing}`);
    }
    const page = url.hostname === 'docs.ghostype.ca' && url.pathname.slice(1).replace(/\.html$/, '');
    const scheduled = page && schedule.find(p => p.page === page);
    if (scheduled && !live.isLive(page, opens, schedule)) {
      problems.push(`${place.file}: link ${raw}: ${page} is not live until ${scheduled.from}, and the kit's window opens on ${opens}`);
    }
  }
  return problems;
}

/**
 * What Ghostype does in some versions only (where it works, the Dock, Undo, Skills) is said through a
 * claim, so it stays true for the store's version. A thread answer talks about the chats themselves
 * first, so there only the sentences that name Ghostype are read.
 */
function versionedWordProblems(kit, place) {
  const texts = postedText(place).flatMap(t => (kit.experiment === THREAD_ANSWERS
    ? t.split(/(?<=[.!?])\s+|\n+/).filter(sentence => /Ghostype/.test(sentence) && sentence !== place.disclosure)
    : [t]));
  const found = [...new Set(texts.flatMap(versionedWords))];
  if (!found.length) return [];
  return [`${place.file}: ${found.map(w => `"${w}"`).join(', ')} outside a claim: what Ghostype does in some versions only goes in a {{claim:<id>}} (README, "Kits")`];
}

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
 * generated text in HN posts", news.ycombinator.com/newsguidelines.html) and Product Hunt
 * ("What To Avoid: AI-Generated Comments", Product Hunt's commenting guidelines: "No LLMs or Chrome
 * extensions please!"). Their kits hold facts, links and a checklist, and no `post`; a Product Hunt
 * launch (form post) also holds its `listing` (the launch form's fields), and the maker comment is
 * written by the owner from the facts.
 */
const SITE_NAMES = { 'hacker-news': 'Hacker News', 'product-hunt': 'Product Hunt', reddit: 'Reddit', quora: 'Quora' };
const factsOnly = place => place.site === 'hacker-news' || place.site === 'product-hunt';

function writtenTextProblems(place) {
  if (!factsOnly(place) || !place.post) return [];
  const what = place.site === 'hacker-news' ? 'Hacker News kit' : 'Product Hunt kit (its maker comment included)';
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
 * A Product Hunt launch's listing, as its launch form takes it (Product Hunt's launch guide, "Build
 * your product page"): name up to 40 characters, tagline up to 60, description up to 500, 1 to 3
 * launch tags, the product link, a thumbnail and at least one gallery image. Images come from the
 * extension's store-assets pipeline (ghostype-chrome `store-assets/`, `npm run store-assets`).
 */
const LISTING_LIMITS = { name: 40, tagline: 60, description: 500 };
const PIPELINE_IMAGE = /^(store-assets\/|src\/assets\/)\S+\.(png|jpe?g|gif)$/;

function listingProblems(place, version, list) {
  if (place.site !== 'product-hunt' || place.form !== 'post') return [];
  const listing = place.listing;
  const say = p => `${place.file}: ${p}`;
  if (!listing) return [say('a Product Hunt launch needs its listing (name, tagline, description, tags, url, thumbnail, gallery)')];
  const problems = [];
  for (const [field, max] of Object.entries(LISTING_LIMITS)) {
    if (!listing[field]) {
      problems.push(say(`listing: no ${field}`));
      continue;
    }
    // Measured as the issue shows it, claims in their words (a claim that is not true is reported apart).
    const refs = [...listing[field].matchAll(CLAIM_REF)];
    if (refs.some(([, id, pinned]) => resolveClaim(id, pinned, version, list).problem)) continue;
    const length = withClaims(listing[field], version, list).length;
    if (length > max) problems.push(say(`listing: the ${field} is ${length} characters; Product Hunt takes up to ${max}`));
  }
  if (!(listing.tags?.length >= 1 && listing.tags.length <= 3)) problems.push(say('listing: tags: Product Hunt takes 1 to 3 launch tags'));
  if (!isUrl(listing.url)) problems.push(say('listing: no url (the product link)'));
  if (!PIPELINE_IMAGE.test(listing.thumbnail?.file || '')) problems.push(say('listing: the thumbnail must be an image of the extension repository (store-assets/ or src/assets/)'));
  if (!listing.gallery?.length) problems.push(say('listing: Product Hunt needs at least one gallery image'));
  for (const image of listing.gallery || []) {
    if (!/^store-assets\/\S+\.(png|jpe?g|gif)$/.test(image.file || '')) {
      problems.push(say(`listing: gallery image ${image.file} is not made by the store-assets pipeline (store-assets/ in ghostype-chrome)`));
    }
  }
  return problems;
}

/**
 * What kit.json must say: a launch window (`window`: from, to), or the store version the kit needs
 * (`needs`), whose window is then the first full week after the store serves it (launchWindow).
 */
function kitProblems(kit, version) {
  if (kit.needs) {
    if (!/^\d+\.\d+\.\d+$/.test(kit.needs)) return [`kit.json: needs must be a version such as 0.5.1, not ${JSON.stringify(kit.needs)}`];
    if (waits(kit, version)) return [`kit.json: the kit needs the store to serve ${kit.needs}; the store serves ${version}`];
    return [];
  }
  if (!DATE.test(kit.window?.from || '') || !DATE.test(kit.window?.to || '')) return ['kit.json: needs a window (from, to: YYYY-MM-DD) or the store version it needs (needs)'];
  return [];
}

/**
 * Every problem with a kit; [] when it keeps every rule. `version` is the store's version the claims
 * must be true for (default: claims/store-version.json); `claims` the claims list (default: claims/claims.json).
 */
function checkKit(kit, { version = storeVersion().version, claims = loadClaims(), schedule = live.loadSchedule(), today = new Date().toISOString().slice(0, 10) } = {}) {
  return [...kitProblems(kit, version), ...kit.places.flatMap(place => [
    ...formatProblems(place),
    ...listingProblems(place, version, claims),
    ...tagProblems(kit, place, { schedule, today }),
    ...versionedWordProblems(kit, place),
    ...claimProblems(place, version, claims),
    ...disclosureProblems(place),
    ...writtenTextProblems(place),
    ...threadAnswerProblems(kit, place, version, claims)
  ])];
}

/**
 * Every kit under kits/: one folder per Growth experiment, or, for the weekly thread answers, one
 * folder per week inside the experiment's folder (kits/thread-answers/<YYYY-MM-DD>/).
 */
const KITS = path.join(ROOT, 'kits');
const listKits = (dir = KITS) => fs.readdirSync(dir, { withFileTypes: true })
  .filter(d => d.isDirectory()).map(d => path.join(dir, d.name))
  .flatMap(sub => (fs.existsSync(path.join(sub, 'kit.json')) ? [loadKit(sub)] : listKits(sub)));

/** Whether the kit waits for the store to serve a later version than `version`. */
const waits = (kit, version) => Boolean(kit.needs) && compareVersions(version, kit.needs) < 0;

/**
 * Every problem with these kits: each kit's, and a Carrier used by two places (each place is its own
 * Carrier). A kit that waits for a later store version (`needs`) is checked as for that version: it
 * gets no issue until the store serves it (waitingKits), but its words are checked now.
 */
function checkKits(kits, { version = storeVersion().version, ...options } = {}) {
  const problems = kits.flatMap(kit => checkKit(kit, { ...options, version: waits(kit, version) ? kit.needs : version })
    .map(p => `${path.basename(kit.dir)}/${p}`));
  const seen = new Set();
  for (const place of kits.flatMap(k => k.places)) {
    if (seen.has(place.carrier)) problems.push(`Carrier ${place.carrier} is used twice: every place needs its own`);
    seen.add(place.carrier);
  }
  return problems;
}

/** One line per kit that waits for the store to serve a later version; [] when none waits. */
function waitingKits(kits, { version = storeVersion().version } = {}) {
  return kits.filter(kit => waits(kit, version)).map(kit =>
    `${path.basename(kit.dir)} waits for the store to serve ${kit.needs} (it serves ${version}): checked as for ${kit.needs}, no issue until then`);
}

// ── The launch window ─────────────────────────────────────────────────────────────────────────

const DAY = 86_400_000;
/** The ordinary participation a quiet Reddit account needs before a launch post: about two weeks. */
const HISTORY_DAYS = 14;
const day = iso => Date.parse(`${iso}T00:00:00Z`);
const iso = ms => new Date(ms).toISOString().slice(0, 10);
/** The holidays no launch window touches: Dec 21 to Jan 4, both included (spec #145). */
const touchesHolidays = (from, to) => [from, to].some(ms => {
  const d = new Date(ms);
  return (d.getUTCMonth() === 11 && d.getUTCDate() >= 21) || (d.getUTCMonth() === 0 && d.getUTCDate() <= 4);
});

/**
 * The first full week, Monday to Sunday, after `since` (YYYY-MM-DD: the day the store started
 * serving the version, or a later day to start from) that does not touch Dec 21–Jan 4.
 */
function launchWindow(since) {
  let from = day(since) + DAY;
  while (new Date(from).getUTCDay() !== 1) from += DAY;
  while (touchesHolidays(from, from + 6 * DAY)) from += 7 * DAY;
  return { from: iso(from), to: iso(from + 6 * DAY) };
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
  if (place.listing) {
    const l = place.listing;
    out.push('**The listing** (the launch form\'s fields; make the words yours):', '');
    out.push(`- Name: ${w(l.name)}`, `- Tagline: ${w(l.tagline)}`, `- Description: ${w(l.description)}`, `- Launch tags: ${l.tags.join(', ')}`, `- Link: ${l.url}`);
    out.push(`- Thumbnail: \`${l.thumbnail.file}\`${l.thumbnail.note ? ` (${l.thumbnail.note})` : ''}`);
    if (l.video) out.push(`- Video: ${l.video}`);
    out.push('', `**Gallery images** (ghostype-chrome, made by \`npm run store-assets\`${l.galleryRef ? `; on ${l.galleryRef}` : ''}):`, '');
    out.push(...l.gallery.map((g, i) => `${i + 1}. \`${g.file}\`: ${g.caption}`), '');
  }
  if (factsOnly(place)) {
    out.push(`**Write every word yourself:** ${SITE_NAMES[place.site]} forbids AI-written text, so this kit gives facts, links and a checklist only.`, '');
    out.push(place.listing ? '**Facts for your maker comment:**' : '**Facts:**', '', ...place.facts.map(f => `- ${w(f)}`), '');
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
  out.push('```', postedLine(place.carrier, kit.experiment), '```', '');
  return out.join('\n');
}

/**
 * The GitHub issue body (Markdown) the owner posts a kit from: where, when, the rules, the words or
 * facts, the tagged links and a prefilled Posted line per place. `accounts` is the owner's community
 * accounts record (or null: unknown); places whose account has too little history are dropped, with
 * the reason, unless the kit says `"littleHistory": "wait"`: then they stay, the issue suggests about
 * two weeks of ordinary participation, and the window moves to after it. A kit that `needs` a store
 * version has the first full week after `checked` (the day the store was read serving it; default
 * claims/store-version.json) or after today, whichever is later, outside Dec 21–Jan 4.
 * Throws when the kit fails the kit check. The issue's title is the kit's `title`.
 */
function renderIssue(kit, { version = storeVersion().version, checked = storeVersion().checked, claims = loadClaims(), accounts = null, today = new Date().toISOString().slice(0, 10) } = {}) {
  const problems = checkKit(kit, { version, claims, today });
  if (problems.length) throw new Error(`the kit fails the kit check:\n${problems.join('\n')}`);
  const waitForHistory = kit.littleHistory === 'wait';
  const placed = kit.places.map(place => ({ place, readiness: accountReadiness(place.account, accounts) }));
  const kept = placed.filter(p => !p.readiness.drop || waitForHistory);
  const dropped = placed.filter(p => p.readiness.drop && !waitForHistory);
  const histories = [...new Set(placed.filter(p => p.readiness.drop && waitForHistory).map(p => p.readiness.drop))];
  let when = `**When:** ${kit.window?.from} to ${kit.window?.to}.`;
  if (kit.needs) {
    const later = (a, b) => (a > b ? a : b);
    const historyDone = histories.length ? iso(day(today) + HISTORY_DAYS * DAY) : today;
    const window = launchWindow(later(checked, historyDone));
    when = `**When:** ${window.from} to ${window.to}, the first full week after the store started serving ${kit.needs} (${checked})`
      + (histories.length ? ` and after about two weeks of ordinary participation on Reddit (from ${today})` : today > checked ? ` and after today (${today})` : '')
      + ', outside Dec 21–Jan 4.';
  }
  const out = [
    kit.summary, '',
    `${when} Claims are worded for the version the Chrome Web Store serves, ${version}. Made from \`kits/${kitFolder(kit)}/\` on ${today}.`, ''];
  if (histories.length) {
    out.push(`> **First, about two weeks of ordinary participation.** ${histories.join(' ')} Comment and answer in these subreddits as yourself, with no link to Ghostype, for about two weeks; the window above already starts after that. Post on Reddit only once your account has ordinary history.`, '');
  }
  out.push(
    '**Nothing here has been posted.** You post each place yourself, from your own account, and reply yourself. Agents never post.', '',
    `**Recording a post:** comment on this issue with the place's Posted line, the link pasted in place of \`${PLACEHOLDER}\`. The weekly Growth report reads those lines (from the owner, members or collaborators only) and follows each post's installs. Close the issue when every place is posted or skipped.`, ''
  );
  if (dropped.length) {
    out.push('**Left out of this kit:**', '', ...dropped.map(({ place, readiness }) => `- Dropped: ${place.place}, because ${readiness.drop}`), '');
  }
  for (const { place, readiness } of kept) out.push(placeSection(kit, place, readiness, version, claims));
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

module.exports = { loadKit, listKits, checkKit, checkKits, waitingKits, renderIssue, accountReadiness, launchWindow };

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
    const kits = listKits();
    const problems = checkKits(kits, version ? { version } : {});
    if (problems.length) fail(`Kit check failed:\n${problems.join('\n')}`);
    console.log('Every kit passes the kit check.');
    for (const line of waitingKits(kits, version ? { version } : {})) console.log(`Waiting: ${line}.`);
  } else if (args[0] === 'issue' && args[1]) {
    const file = option('--accounts');
    try {
      refuseIfPaused();
      const accounts = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
      const checked = option('--checked');
      process.stdout.write(renderIssue(loadKit(path.resolve(args[1])), { accounts, ...(version ? { version } : {}), ...(checked ? { checked } : {}) }));
    } catch (e) {
      fail(e.message);
    }
  } else {
    fail('Usage: node scripts/kits.js --check | issue kits/<experiment> [--accounts <community-accounts.json>] [--version 0.5.1] [--checked YYYY-MM-DD]');
  }
}
