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
    decisions: ['format', 'détail', 'public', 'langue', 'exemples'],
    pitch: [/gratuite/, /Chrome/, /déjà installées/, /tous les forfaits ChatGPT, même le gratuit/,
      /forfaits Business, Enterprise, Healthcare et Edu/, /Réponds en français/],
    description: /extraits abrégés d'une vraie conversation/,
    // The note shown while the content is a placeholder (ticket #95 removes it).
    placeholderNote: [/extraits abrégés d'une vraie conversation/, /étapes 1 et 5/, /l'étape 6 est venue avant l'étape 4/],
    missingAnswer: /Cette étape manquait/,
    // Step 2: the questions are translated, question 5 was left blank and asked again in French.
    clarify: [/traduit de l'anglais/, /sans réponse/, /en français/, /A\) concepts uniquement B\) exemples représentatifs C\) méthode complète D\) pratique et actionnable/],
    check: [/liste de vérification/, /cas limites/],
    loop: { pause: "Mettre l'animation en pause", play: "Lire l'animation" }
  },
  {
    path: '/example', lang: 'en', other: { path: '/exemple', lang: 'fr' },
    headline: 'Six steps. One real task.',
    decide: 'You decide',
    install: 'Add to Chrome',
    decisions: ['format', 'detail', 'audience', 'language', 'examples'],
    pitch: [/free/i, /Chrome/, /already installed/, /every ChatGPT plan, including the free one/,
      /Business, Enterprise, Healthcare and Edu plans/, /in your language/],
    description: /abridged excerpts of a real conversation/,
    placeholderNote: [/abridged excerpts of a real conversation/, /Steps 1 and 5/, /step 6 came before step 4/],
    missingAnswer: /This step was missing/,
    clarify: [/left blank/, /in French/, /A\) concepts uniquement B\) exemples représentatifs C\) méthode complète D\) pratique et actionnable/],
    check: [/validation checklist/, /edge cases/],
    loop: { pause: 'Pause the animation', play: 'Play the animation' }
  }
];

module.exports = { words, offline, shownTextPx, currentTime, LISTING, WALKTHROUGHS };
