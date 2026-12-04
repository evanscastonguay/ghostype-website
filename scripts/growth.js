// What the Growth scripts share (scripts/kits.js, scripts/directories.js): which links lead to
// Ghostype and how they are tagged for a Carrier, claim references, the Posted line the weekly Growth
// report reads, the words that need a claim, and the PAUSE switch (ghostype-chrome ADR 0008).
// No dependencies: Node's own modules only.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

/** The hosts whose links lead to Ghostype, so must carry the place's tag. Other links (sources) may not. */
const GHOSTYPE_HOSTS = ['docs.ghostype.ca', 'ghostype.ca', 'chromewebstore.google.com', 'chrome.google.com'];
const URL_IN_TEXT = /https?:\/\/[^\s)>\]"']+/g;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isUrl = s => /^https:\/\/\S+$/.test(s || '');

/**
 * A claim in a kit's or entry's text: {{claim:<id>}} is the claim's words for the store's version;
 * {{claim:<id>@<version>}} pins the wording that needs that version (true only while it is the store's).
 */
const CLAIM_REF = /\{\{claim:([a-z0-9-]+)(?:@(\d+\.\d+\.\d+))?\}\}/g;

/** The links to Ghostype in a text: [{ raw, url }], trailing punctuation left out. */
const ghostypeLinks = text => (text.match(URL_IN_TEXT) || [])
  .map(raw => ({ raw, url: new URL(raw.replace(/[.,;:!?]+$/, '')) }))
  .filter(({ url }) => GHOSTYPE_HOSTS.includes(url.hostname));

/** Whether a link carries this Carrier's tag: utm_source=<carrier>&utm_campaign=<experiment>. */
const taggedFor = (url, carrier, experiment) =>
  url.searchParams.get('utm_source') === carrier && url.searchParams.get('utm_campaign') === experiment;

/** The line the owner comments once a place is posted; the weekly Growth report reads it. */
const PLACEHOLDER = '<paste the link here>';
const postedLine = (carrier, experiment, link = PLACEHOLDER) => `Posted: ${link} (utm_source=${carrier}, utm_campaign=${experiment})`;

/**
 * Words that say what Ghostype does in some versions only (where it works, the Dock, Undo, Skills):
 * written outside a {{claim:…}}, they go stale when the store's version changes. Claude Code (a tool)
 * and Agent Skills (a file format, imported by every version) are not Ghostype's.
 */
const VERSIONED_WORDS = /\b(?:Gemini|Claude(?! Code)|Grok|Dock|Undo|(?<!Agent )Skills?)\b/g;

/** The versioned words a text uses outside its claims and links, each once, in order. */
function versionedWords(text) {
  const bare = text.replace(CLAIM_REF, ' ').replace(URL_IN_TEXT, ' ');
  return [...new Set(bare.match(VERSIONED_WORDS) || [])];
}

/**
 * The PAUSE switch: a file named PAUSE at the site's root stops everything that would reach the
 * outside: the scheduled workflows commit and comment nothing, and no kit or directory issue or
 * muse.ai brief is made (ghostype-chrome ADR 0008, hard limits). Delete the file to resume.
 */
const PAUSE = 'PAUSE';
const paused = (root = ROOT) => fs.existsSync(path.join(root, PAUSE));
function refuseIfPaused(root = ROOT) {
  if (paused(root)) throw new Error(`Paused: ${PAUSE} is at the site's root, so nothing is made for posting or submitting. Delete it to resume (README, "Pause").`);
}

module.exports = {
  GHOSTYPE_HOSTS, URL_IN_TEXT, DATE, isUrl, CLAIM_REF, ghostypeLinks, taggedFor,
  PLACEHOLDER, postedLine, versionedWords, PAUSE, paused, refuseIfPaused
};
