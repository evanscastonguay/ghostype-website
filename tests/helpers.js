// @ts-check
// Small helpers shared by the specs.

/** Visible words: tokens with at least one letter or digit (so "·" and "©" don't count). */
const words = text => text.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w));

/**
 * Keeps the test offline: any request not to localhost is aborted. Returns the host of every
 * request the page made, in order, so a test can check which ones it tried.
 */
async function offline(page) {
  const hosts = [];
  await page.route('**/*', route => {
    const { hostname } = new URL(route.request().url());
    hosts.push(hostname);
    return hostname === 'localhost' ? route.continue() : route.abort();
  });
  return hosts;
}

/**
 * The size, in CSS px, at which a picture's UI text shows: its data-text-px (UI text size in image
 * pixels) scaled by how wide the picture is drawn. A video's image width is its width attribute.
 */
async function shownTextPx(picture) {
  return picture.evaluate(el => {
    const width = el instanceof HTMLImageElement ? el.naturalWidth : Number(el.getAttribute('width'));
    return el.getBoundingClientRect().width / width * Number(el.getAttribute('data-text-px'));
  });
}

/** Where a video is, in seconds. */
const currentTime = video => video.evaluate(v => /** @type {HTMLVideoElement} */ (v).currentTime);

/** The extension's Chrome Web Store listing (the long form, with its name slug). */
const LISTING = 'https://chromewebstore.google.com/detail/ghostype-quickprompts-for/oigaibkppeamhdagigbnleokjolbdmfa';

/** The four Supported sites, in the order the site names them. */
const SUPPORTED_SITES = ['ChatGPT', 'Gemini', 'Claude', 'Grok'];

/**
 * On a phone, the line and the "Copy link" button that stand in for the site's install buttons
 * (assets/copy-link.js). A Walkthrough has its own, in its language (WALKTHROUGHS).
 */
const PHONE = { line: 'Ghostype runs in Chrome on a computer', copy: 'Copy link' };

/** Where the 4-site hero Loop plays: [page, the part of it holding the Loop]. */
const HERO_PLACES = [['/', '.hero'], ['/tutorial', '#what']];

/**
 * The Walkthrough pages, the one list of them: tests/site.spec.js, loops.spec.js and
 * walkthrough.spec.js all read it. Each entry holds the page's per-language wording.
 */
const WALKTHROUGHS = [
  {
    path: '/exemple', lang: 'fr', other: { path: '/example', lang: 'en' },
    headline: 'Six étapes. Une vraie tâche.',
    decide: 'Vous décidez',
    install: 'Ajouter à Chrome',
    // The six step-2 questions of the run (ticket #95).
    decisions: ['objectif', 'public', 'méthode', 'technique', 'supervision', 'format'],
    pitch: [/gratuite/, /Chrome/, /déjà installées/, /tous les forfaits ChatGPT, même le gratuit/,
      /forfaits Business, Enterprise, Healthcare et Edu/, /Réponds en français/],
    description: /une vraie conversation ChatGPT/,
    // The note above the steps: one real conversation, quoted in excerpts, and a link to all of it.
    runNote: [/vraie conversation/, /extraits/],
    transcriptLink: 'Lire la conversation complète',
    // Step 2: the six questions, and the answer typed before /s3-define.
    clarify: [/Quel est l'objectif principal de la fiche/, /Quel format final/],
    answer: '1B 2C 3C 4A 5B 6B',
    // Step 6: the run's own validation and the doubt it flagged.
    check: [/valide/, /doute/],
    loop: { pause: "Mettre l'animation en pause", play: "Lire l'animation" },
    // On a phone: the line and button that replace the install button.
    phone: { line: 'Ghostype fonctionne dans Chrome sur un ordinateur', copy: 'Copier le lien' }
  },
  {
    path: '/example', lang: 'en', other: { path: '/exemple', lang: 'fr' },
    headline: 'Six steps. One real task.',
    decide: 'You decide',
    install: 'Add to Chrome',
    decisions: ['goal', 'audience', 'method', 'technical', 'oversight', 'format'],
    pitch: [/free/i, /Chrome/, /already installed/, /every ChatGPT plan, including the free one/,
      /Business, Enterprise, Healthcare and Edu plans/, /in your language/],
    description: /one real ChatGPT conversation/,
    runNote: [/real conversation/, /in French/, /translated excerpts/],
    transcriptLink: 'Read the full conversation (French)',
    clarify: [/What is the sheet's main goal/, /What final format/],
    answer: '1B 2C 3C 4A 5B 6B',
    check: [/validates/, /doubt/],
    loop: { pause: 'Pause the animation', play: 'Play the animation' },
    phone: PHONE
  }
];

/**
 * The Media record: the videos' YouTube IDs, lengths and Chapters, the Loops and step images.
 * ghostype-chrome's `npm run media -- --step website` copies it here and writes the pages' marked
 * blocks from it, so the tests read it instead of repeating IDs and Chapters.
 */
const MEDIA = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../assets/media.json'), 'utf8'));

/** m:ss, as the site and YouTube show a time in seconds. */
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * The answer pages (README, "Answer pages"), the one list of them. Each install link on one is
 * tagged utm_source=<carrier>&utm_campaign=<experiment>&utm_content=<place>: the Carrier is the page
 * itself and the Growth experiment is "hub-pages", the one experiment id for all of them.
 */
const ANSWER_PAGES = [
  { path: '/custom-gpts-retiring', carrier: 'custom-gpts-retiring', experiment: 'hub-pages' },
  { path: '/gems-moving-to-skills', carrier: 'gems-moving-to-skills', experiment: 'hub-pages' },
  // "Save prompts in AI chats": the hub and one page per chat (ghostype-chrome #153).
  { path: '/save-prompts', carrier: 'save-prompts', experiment: 'hub-pages' },
  { path: '/save-prompts-claude', carrier: 'save-prompts-claude', experiment: 'hub-pages' },
  { path: '/save-prompts-gemini', carrier: 'save-prompts-gemini', experiment: 'hub-pages' },
  { path: '/save-prompts-chatgpt', carrier: 'save-prompts-chatgpt', experiment: 'hub-pages' }
];

/**
 * Serves every page as scripts/claims.js writes it for the given store version, so a test can see
 * a page as it will be once the store serves that version (README, "Claims"). With `today`, also as
 * scripts/live-from.js writes it on that day: a page not live yet is noindex and links to it hidden.
 */
async function asStoreServes(page, version, { today } = {}) {
  const claims = require('../scripts/claims');
  const live = require('../scripts/live-from');
  await page.route(url => url.hostname === 'localhost', async route => {
    // Only pages: videos and images load untouched (a video's range requests need the real server).
    if (route.request().resourceType() !== 'document') return route.fallback();
    const response = await route.fetch();
    if (!(response.headers()['content-type'] || '').startsWith('text/html')) return route.fulfill({ response });
    let body = claims.render(await response.text(), version);
    if (today) {
      const slug = new URL(route.request().url()).pathname.replace(/^\/$/, '/index').slice(1).replace(/\.html$/, '');
      body = live.render(body, slug, today, live.loadSchedule());
    }
    return route.fulfill({ response, body });
  });
}

/**
 * The text in <main> that names Ghostype outside a claim block (<!-- claim:id --> … <!-- /claim:id -->).
 * The phone's shared "runs in Chrome on a computer" line is the site's, not a claim.
 */
const ghostypeOutsideClaims = page => page.evaluate(() => {
  const loose = [];
  let open = 0;
  const walker = document.createTreeWalker(document.querySelector('main') || document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_COMMENT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent || '';
    if (n.nodeType === Node.COMMENT_NODE) {
      if (/^\s*claim:/.test(text)) open++;
      if (/^\s*\/claim:/.test(text)) open--;
    } else if (!open && /Ghostype/.test(text) && !n.parentElement?.closest('.on-phone')) {
      loose.push(text.trim());
    }
  }
  return loose;
});

/**
 * Every page of the site, as its address: scripts/live-from.js's sitePages(), the one definition of
 * a page (each .html file at the root, except Google's Search Console check and pages that only
 * redirect elsewhere). A page added later is in this list without a test edit. SITE_PAGE_FILE gives a page's file.
 */
const SITE_PAGES = require('../scripts/live-from').sitePages().map(p => p.path);
const SITE_PAGE_FILE = page => page === '/' ? 'index.html' : `${page.slice(1)}.html`;

/**
 * A copy of the site in a temporary folder, for running its scripts without touching the checkout:
 * its pages, sitemap, live-from dates, claims, scripts, kits and directory entries. With `version`,
 * the copy's store serves that version and its pages carry that version's claims.
 */
function siteCopy({ version } = {}) {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { execFileSync } = require('child_process');
  const root = path.join(__dirname, '..');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  for (const f of fs.readdirSync(root).filter(f => f.endsWith('.html') || f.endsWith('.xml') || f.endsWith('.json'))) {
    fs.copyFileSync(path.join(root, f), path.join(dir, f));
  }
  for (const d of ['claims', 'scripts', 'kits', 'directories']) fs.cpSync(path.join(root, d), path.join(dir, d), { recursive: true });
  if (version) {
    const store = path.join(dir, 'claims', 'store-version.json');
    fs.writeFileSync(store, JSON.stringify({ ...JSON.parse(fs.readFileSync(store, 'utf8')), version }, null, 2) + '\n');
    execFileSync('node', ['scripts/claims.js'], { cwd: dir });
  }
  return dir;
}

module.exports = { siteCopy, SITE_PAGES, SITE_PAGE_FILE, ANSWER_PAGES, asStoreServes, ghostypeOutsideClaims, words, offline, shownTextPx, currentTime, LISTING, SUPPORTED_SITES, PHONE, HERO_PLACES, WALKTHROUGHS, MEDIA, clock };
