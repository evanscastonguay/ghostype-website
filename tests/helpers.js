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

module.exports = { words, offline, shownTextPx, currentTime };
