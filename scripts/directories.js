#!/usr/bin/env node
// Directory listings (ghostype-chrome #160; README, "Directories"). directories/directories.json lists
// the directories and "best prompt extensions" articles that invite submissions through their own
// free form (and every site checked and excluded, with why); directories/<carrier>.json is the entry
// for one of them: the form's fields, filled with claims and a tagged link. This script checks them,
// renders the owner's approval issue for an entry, writes the muse.ai brief for an approved entry, and
// turns muse.ai's answer into the status line the weekly Growth report reads.
//
//   node scripts/directories.js --check                     check the list and every entry
//   node scripts/directories.js issue <carrier>             print the approval issue's body (Markdown)
//   node scripts/directories.js brief <carrier> --comments <issue-comments.json> [--owner <owner.json>]
//        the muse.ai brief, only for an entry the owner approved on its issue (comments as `gh api` returns them)
//   node scripts/directories.js record <carrier> --muse <muse-answer.json>   the status line to comment
//   --version 0.5.1                                         the store's version (default: the stored one)
//
// No dependencies: Node's own modules only. It never opens an issue, calls muse.ai or submits anything.
const fs = require('fs');
const path = require('path');
const { loadClaims, storeVersion, compareVersions, claimFor, text } = require('./claims.js');

const ROOT = path.resolve(__dirname, '..');
const DIRECTORIES = path.join(ROOT, 'directories');
const EXPERIMENT = 'directories';
const GHOSTYPE_HOSTS = ['docs.ghostype.ca', 'ghostype.ca', 'chromewebstore.google.com', 'chrome.google.com'];
const URL_IN_TEXT = /https?:\/\/[^\s)>\]"']+/g;
const CLAIM_REF = /\{\{claim:([a-z0-9-]+)\}\}/g;
const OWNER_REF = /\{\{owner:([a-z]+)\}\}/g;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isUrl = s => /^https:\/\/\S+$/.test(s || '');

/** The list and every entry: { list, entries }, each entry joined to its directory in the list. */
function loadDirectories(dir = DIRECTORIES) {
  const read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const list = read('directories.json');
  const entries = fs.readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'directories.json').sort()
    .map(f => ({ file: f, ...read(f) }));
  return { list, entries };
}

const directoryOf = (list, entry) => list.included.find(d => d.id === entry.carrier);

/** The version an entry's words are for: the store's, once it serves the version the entry needs. */
const wordingVersion = (entry, version) => (compareVersions(version, entry.needs) >= 0 ? version : entry.needs);

/** Whether muse.ai (or the owner) may submit the entry: only once the store serves the version it needs. */
const submittable = (entry, version = storeVersion().version) => compareVersions(version, entry.needs) >= 0;

function listProblems(list) {
  const problems = [];
  if (list.experiment !== EXPERIMENT) problems.push(`directories.json: experiment must be "${EXPERIMENT}"`);
  for (const d of list.included) {
    const say = p => problems.push(`directories.json: ${d.name || d.id}: ${p}`);
    if (!/^[a-z0-9-]+$/.test(d.id || '')) say('needs an id (its Carrier)');
    if (!isUrl(d.form)) say('needs the url of its own submission form (form)');
    if (/mailto:|@/.test(d.form || '')) say('submits by email: no email, no direct messages');
    if (d.cost !== 'free') say('is not free: paid listings are excluded');
    if (!['muse', 'owner'].includes(d.submitter)) say('submitter must be muse or owner');
    if (d.submitter === 'owner' && !d.submitterWhy) say('says the owner submits it, but not why (submitterWhy)');
    if (typeof d.login !== 'boolean') say('login must say whether the form needs the owner signed in');
    if (!DATE.test(d.checked || '')) say('needs the date its rules were checked on (checked: YYYY-MM-DD)');
    if (!d.rules?.length) say('needs its rules');
    for (const r of d.rules || []) if (!isUrl(r.source)) say(`rule "${r.rule}" has no source`);
  }
  for (const d of list.excluded) {
    if (!d.why || !DATE.test(d.checked || '') || !d.sources?.length) problems.push(`directories.json: excluded ${d.name}: needs why, the date checked and its sources`);
  }
  return problems;
}

function fieldProblems(entry, directory, claims) {
  const problems = [];
  const say = p => problems.push(`${entry.file}: ${p}`);
  const version = entry.needs;
  const sources = new Set(directory.rules.map(r => r.source));
  for (const field of entry.fields) {
    for (const [, id] of field.value.matchAll(CLAIM_REF)) {
      if (!claims.some(c => c.id === id)) say(`${field.label}: no claim "${id}" in claims/claims.json`);
      else if (!claimFor(id, version, claims)) say(`${field.label}: claim ${id} is not true when the store serves ${version}`);
    }
    const value = words(field.value, version, claims);
    if (field.max && value.length > field.max) say(`${field.label}: ${value.length} characters, over the site's limit of ${field.max}`);
    const urls = value.match(URL_IN_TEXT) || [];
    if (field.noLinks && urls.length) say(`${field.label}: the site allows no links here (${field.noLinks})`);
    for (const raw of field.file ? [] : urls) { // a file to upload (an icon) is not a link people follow
      const url = new URL(raw);
      if (!GHOSTYPE_HOSTS.includes(url.hostname)) continue;
      const tagged = url.searchParams.has('utm_source') || url.searchParams.has('utm_campaign');
      if (field.untagged) {
        if (!sources.has(field.untagged)) say(`${field.label}: untagged, but ${field.untagged} is not one of ${directory.name}'s rules`);
        if (tagged) say(`${field.label}: ${directory.name} allows no tag here, but ${raw} is tagged`);
      } else if (url.searchParams.get('utm_source') !== entry.carrier || url.searchParams.get('utm_campaign') !== EXPERIMENT) {
        say(`${field.label}: link ${raw} is not tagged utm_source=${entry.carrier}&utm_campaign=${EXPERIMENT}`);
      }
    }
  }
  const linked = entry.fields.some(f => !f.untagged && !f.file && (f.value.match(URL_IN_TEXT) || []).some(u => GHOSTYPE_HOSTS.includes(new URL(u).hostname)));
  if (!linked) say(`no tagged link to Ghostype (utm_source=${entry.carrier}&utm_campaign=${EXPERIMENT})`);
  return problems;
}

/**
 * Every problem with the list and its entries; [] when they keep every rule. Each entry's claims are
 * checked for the version it needs (an entry waits for the store to serve that version; it is not a
 * problem). `carriers` are Carriers used elsewhere (the kits): a directory's Carrier must be its own.
 */
function checkDirectories({ list, entries }, { claims = loadClaims(), carriers = kitCarriers() } = {}) {
  const problems = listProblems(list);
  for (const entry of entries) {
    const directory = directoryOf(list, entry);
    if (`${entry.carrier}.json` !== entry.file) problems.push(`${entry.file}: carrier "${entry.carrier}" must be the file's name`);
    if (!directory) {
      problems.push(`${entry.file}: ${entry.carrier} is not an included directory in directories.json`);
      continue;
    }
    if (!/^\d+\.\d+\.\d+$/.test(entry.needs || '')) problems.push(`${entry.file}: needs must be the store version the entry waits for`);
    if (carriers.includes(entry.carrier)) problems.push(`${entry.file}: Carrier ${entry.carrier} is used by a kit: every place needs its own`);
    problems.push(...fieldProblems(entry, directory, claims));
  }
  return problems;
}

/** Carriers already used by the kits (kits/<experiment>/<carrier>.json). */
function kitCarriers() {
  const kits = path.join(ROOT, 'kits');
  if (!fs.existsSync(kits)) return [];
  return fs.readdirSync(kits, { withFileTypes: true }).filter(d => d.isDirectory())
    .flatMap(d => fs.readdirSync(path.join(kits, d.name)).filter(f => f.endsWith('.json') && f !== 'kit.json').map(f => f.slice(0, -5)));
}

/** A field's words: each {{claim:id}} as the claim's text for this version. Owner values stay as placeholders. */
const words = (value, version, claims) => value.replace(CLAIM_REF, (ref, id) => {
  const claim = claims.some(c => c.id === id) && claimFor(id, version, claims);
  return claim ? text(claim) : ref;
});

// ── Status lines: what the owner (approval) and the agent (muse.ai's result) comment on the issue ──

/**
 * A listing's states, in order. The owner comments `approved`; the agent comments `submitted` or
 * `blocked` from muse.ai's answer (or the owner, when the owner submits by hand); `listed` (with the
 * listing's link) or `rejected` once the directory decides. The Growth report reads every line.
 */
const STATES = ['approved', 'submitted', 'blocked', 'listed', 'rejected'];
const STATUS_LINE = /^[ \t]*Listing:[ \t]*(approved|submitted|blocked|listed|rejected)[ \t]+(?:(https?:\/\/\S+)[ \t]+)?\(utm_source=([^,\s)]+),[ \t]*utm_campaign=([^,\s)]+)\)[ \t]*(.*)$/gm;
const TRUSTED = ['OWNER', 'MEMBER', 'COLLABORATOR'];

/** The line to comment for a state: `Listing: <state> [<link>] (utm_source=<carrier>, utm_campaign=directories)[ <note>]`. */
function statusLine(carrier, state, { link, note } = {}) {
  if (!STATES.includes(state)) throw new Error(`a listing's state is one of ${STATES.join(', ')}, not ${state}`);
  return `Listing: ${state} ${link ? `${link} ` : ''}(utm_source=${carrier}, utm_campaign=${EXPERIMENT})${note ? ` ${note}` : ''}`;
}

/**
 * Each listing's latest state from an issue's comments (GitHub's issue comments, oldest first): only
 * the owner's, a member's or a collaborator's lines count. { <carrier>: { state, link, note, date } }.
 */
function listingStatus(comments) {
  const status = {};
  for (const c of comments.filter(x => TRUSTED.includes(x.author_association))) {
    for (const [, state, link, carrier, experiment, note] of (c.body || '').matchAll(STATUS_LINE)) {
      if (experiment !== EXPERIMENT) continue;
      status[carrier] = { state, link: link || null, note: note.trim() || null, date: c.created_at.slice(0, 10) };
    }
  }
  return status;
}

/** The Posted line (ghostype-chrome scripts/growth/posted.js) for a listing that went live. */
const postedLine = (carrier, link) => `Posted: ${link} (utm_source=${carrier}, utm_campaign=${EXPERIMENT})`;

// ── The owner's approval issue ──────────────────────────────────────────────────────────────

function issueTitle(entry, list) {
  return `Directory listing: ${directoryOf(list, entry).name} (approve before it is submitted)`;
}

/**
 * The approval issue's body (Markdown) for one entry: the directory, its form, cost and rules (with
 * sources and the date checked), who submits, every field's value and limit, and the status lines.
 * Throws when the entry fails the check. Its words are for the store's version once the store serves
 * what the entry needs; until then, for that version, and the issue says it waits.
 */
function renderApprovalIssue(entry, all, { version = storeVersion().version, claims = loadClaims(), carriers = kitCarriers(), today = new Date().toISOString().slice(0, 10) } = {}) {
  const problems = checkDirectories({ list: all.list, entries: [entry] }, { claims, carriers });
  if (problems.length) throw new Error(`the entry fails the check:\n${problems.join('\n')}`);
  const d = directoryOf(all.list, entry);
  const wv = wordingVersion(entry, version);
  const out = [
    `List Ghostype on ${d.name} through its own form, for free. Made from \`directories/${entry.file}\` on ${today}.`, '',
    submittable(entry, version)
      ? `**Submittable:** the Chrome Web Store serves ${version}; this entry needs ${entry.needs}.`
      : `> **Waits for the store.** The Chrome Web Store serves ${version}; this entry needs ${entry.needs}, so nothing is submitted until it does. Its words are for ${wv}.`, '',
    `**Form:** ${d.form}${d.login ? ' (needs your account, signed in)' : ''}`, '',
    `**Cost:** free.${d.costNote ? ` ${d.costNote}` : ''} Nothing is paid, emailed or sent by direct message.`, '',
    d.submitter === 'muse'
      ? `**Who submits:** muse.ai, through ${d.name}'s form, ${d.login ? 'in your signed-in browser (the Muse Chrome extension)' : 'in its own browser'}, only after you approve. The agent checks what muse.ai filled against these values before it submits.`
      : `**Who submits:** you, by hand. ${d.submitterWhy}`, '',
    `**Rules of ${d.name}, checked on ${d.checked}** (recheck them before submitting):`, '',
    ...d.rules.map(r => `- ${r.rule} ([source](${r.source}))`), '',
    '**The entry** (field: value):', '',
    '| Field | Value | Limit |', '|---|---|---|',
    ...entry.fields.map(f => {
      const v = words(f.value, wv, claims);
      const limit = f.max ? `${v.length}/${f.max}` : (f.noLinks ? 'no links' : (f.untagged ? 'no tag allowed' : ''));
      return `| ${f.label} | ${(v || '(leave blank)').replace(/\|/g, '\\|').replace(/\{\{owner:([a-z]+)\}\}/g, 'your $1 (asked when submitting; never stored here)')} | ${limit} |`;
    }), '',
    '**Checklist:**', '', ...entry.checklist.map(c => `- [ ] ${c}`), '',
    '**Approve:** comment this line (only the owner\'s, a member\'s or a collaborator\'s lines count):', '',
    '```', statusLine(entry.carrier, 'approved'), '```', '',
    `**Status lines** (the weekly Growth report reads them): after submitting, \`${statusLine(entry.carrier, 'submitted')}\` (or \`blocked\`, with why); once ${d.name} lists it, \`${statusLine(entry.carrier, 'listed', { link: '<the listing\'s link>' })}\` and the Posted line below; if it declines, \`rejected\`.`, '',
    '```', postedLine(entry.carrier, '<paste the listing\'s link here>'), '```', ''
  ];
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

// ── The muse.ai hand-off ────────────────────────────────────────────────────────────────────

/**
 * The muse.ai brief for an entry the owner approved (the muse-delegate skill's brief: fill, don't
 * submit, answer with JSON). Throws when the store does not serve the version the entry needs yet,
 * when the owner submits this directory by hand, when the entry's latest status is not `approved`,
 * or when an owner value ({{owner:email}}) is missing. Returns { mode, form, fields, brief, submit }:
 * mode `logged-in` (the Muse Chrome extension, in the owner's session) or `public` (a muse.ai side chat).
 */
function museBrief(entry, all, { comments, owner = {}, version = storeVersion().version, claims = loadClaims(), carriers = kitCarriers() }) {
  const problems = checkDirectories({ list: all.list, entries: [entry] }, { claims, carriers });
  if (problems.length) throw new Error(`the entry fails the check:\n${problems.join('\n')}`);
  const d = directoryOf(all.list, entry);
  if (!submittable(entry, version)) throw new Error(`not submittable: the store serves ${version}, and this entry needs ${entry.needs}`);
  if (d.submitter !== 'muse') throw new Error(`${d.name} is submitted by the owner, by hand, not by muse.ai: ${d.submitterWhy}`);
  const status = listingStatus(comments)[entry.carrier];
  if (status?.state !== 'approved') {
    throw new Error(status ? `${entry.carrier} is ${status.state}, not approved: nothing to submit` : `the owner has not approved ${entry.carrier} on its issue`);
  }
  const missing = [];
  const fields = {};
  for (const f of entry.fields) {
    fields[f.label] = words(f.value, version, claims).replace(OWNER_REF, (ref, key) => {
      if (!owner[key]) missing.push(key);
      return owner[key] || ref;
    });
  }
  if (missing.length) throw new Error(`the owner's ${[...new Set(missing)].join(', ')} is needed for ${d.name}'s form (--owner <file>)`);
  const brief = [
    'Task delegated from Claude Code.',
    `Open ${d.form} and fill it with EXACTLY these values${d.login ? ' (I am signed in)' : ''}:`,
    ...Object.entries(fields).map(([label, value]) => `- ${label}: ${value === '' ? '(leave blank)' : value}`),
    ...(entry.checklist.length ? ['Also:', ...entry.checklist.map(c => `- ${c}`)] : []),
    'Do not pay for anything, send any email or message anyone.',
    'Do NOT submit yet. When the form is filled, reply with ONLY a JSON object:',
    '{"status":"filled","fields":{...values you actually entered...},"issues":[...]}',
    'If anything blocks you (login, CAPTCHA, missing field, value rejected, a fee), set status to "blocked" and explain in issues. Do not ask me questions; all values are above.'
  ].join('\n');
  const submit = 'Submit the form now. Reply with ONLY {"status":"submitted","confirmation":"<confirmation text or number shown>"}';
  return { mode: d.login ? 'logged-in' : 'public', form: d.form, fields, brief, submit };
}

/** The fields muse.ai filled differently from the brief: [{ label, expected, filled }]. [] when all match. */
function filledDifferences(expected, reply) {
  const filled = reply?.fields || {};
  const norm = v => String(v ?? '').replace(/\s+/g, ' ').trim();
  return Object.entries(expected)
    .filter(([label, value]) => value !== '' && norm(filled[label]) !== norm(value))
    .map(([label, value]) => ({ label, expected: value, filled: filled[label] ?? null }));
}

/** The status line to comment on the entry's issue from muse.ai's last answer (submitted or blocked). */
function recordLine(carrier, reply) {
  if (reply?.status === 'submitted') return statusLine(carrier, 'submitted', { note: reply.confirmation ? `— ${reply.confirmation}` : undefined });
  if (reply?.status === 'blocked') return statusLine(carrier, 'blocked', { note: `— ${(reply.issues || []).join('; ') || 'no reason given'}` });
  throw new Error(`muse.ai's answer is ${JSON.stringify(reply?.status)}: only "submitted" or "blocked" is recorded`);
}

module.exports = {
  loadDirectories, checkDirectories, submittable, renderApprovalIssue, issueTitle,
  museBrief, filledDifferences, recordLine, statusLine, listingStatus, postedLine, STATES
};

if (require.main === module) {
  const args = process.argv.slice(2);
  const option = name => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const json = file => JSON.parse(fs.readFileSync(file, 'utf8'));
  const version = option('--version');
  const opts = version ? { version } : {};
  const fail = message => {
    console.error(message);
    process.exit(1);
  };
  try {
    const all = loadDirectories();
    const entry = () => all.entries.find(e => e.carrier === args[1]) || fail(`no entry directories/${args[1]}.json`);
    if (args[0] === '--check') {
      const problems = checkDirectories(all);
      if (problems.length) fail(`Directory check failed:\n${problems.join('\n')}`);
      const v = version || storeVersion().version;
      for (const e of all.entries) console.log(`${e.carrier}: ${submittable(e, v) ? 'submittable' : `waits for the store to serve ${e.needs} (it serves ${v})`}`);
      console.log('Every directory entry passes the check.');
    } else if (args[0] === 'issue' && args[1]) {
      const e = entry();
      console.log(`# ${issueTitle(e, all.list)}\n`);
      process.stdout.write(renderApprovalIssue(e, all, opts));
    } else if (args[0] === 'brief' && args[1] && option('--comments')) {
      const owner = option('--owner') ? json(option('--owner')) : {};
      const { mode, form, brief, submit } = museBrief(entry(), all, { comments: json(option('--comments')), owner, ...opts });
      console.log(JSON.stringify({ mode, form, brief, submit }, null, 2));
    } else if (args[0] === 'record' && args[1] && option('--muse')) {
      console.log(recordLine(entry().carrier, json(option('--muse'))));
    } else {
      fail('Usage: node scripts/directories.js --check | issue <carrier> | brief <carrier> --comments <file> [--owner <file>] | record <carrier> --muse <file> [--version 0.5.1]');
    }
  } catch (e) {
    fail(e instanceof Error ? e.message : String(e));
  }
}
