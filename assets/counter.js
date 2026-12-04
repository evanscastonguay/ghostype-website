// The site's cookieless counter (GoatCounter, ADR 0007 in ghostype-chrome). It counts each page
// visit and each click on a store link (chromewebstore.google.com), per page. It sets no cookie
// and uses no storage; GoatCounter drops the IP address. privacy.html says exactly what is sent.
//
// SITE_CODE is the GoatCounter site code (https://<SITE_CODE>.goatcounter.com), filled in by the
// owner's setup. While it is empty, nothing is sent.
//
// Every page loads it in its <head>: <script src="assets/counter.js" defer></script>
// (tests/counter.spec.js finds every page and checks it).
const SITE_CODE = '';

// The `b` (bot) field, as GoatCounter's own count.js sets it: '0' for a person, and 153, its code
// for a browser driven by automation (navigator.webdriver), so GoatCounter leaves such visits out.
const BOT_WEBDRIVER = '153';

(() => {
  if (!SITE_CODE) return;
  const endpoint = `https://${SITE_CODE}.goatcounter.com/count`;

  /** Sends one count. Fields as GoatCounter's own count.js sends them. */
  const count = fields => {
    const params = new URLSearchParams({
      ...fields,
      s: `${screen.width},${screen.height},${devicePixelRatio || 1}`,
      b: navigator.webdriver ? BOT_WEBDRIVER : '0',
      rnd: Math.random().toString(36).slice(2, 7)
    });
    navigator.sendBeacon(`${endpoint}?${params}`);
  };

  // The page, the same whichever address opened it: /privacy.html and /privacy, /index.html and /.
  const page = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/');

  count({ p: page, t: document.title, r: document.referrer, q: location.search });

  // A store-link click (or middle click, for a new tab) is an event named after its page. The
  // beacon still leaves when the click opens the store.
  const onClick = event => {
    const link = event.target instanceof Element && event.target.closest('a[href^="https://chromewebstore.google.com/"]');
    if (link) count({ p: `store-link: ${page}`, t: link.textContent?.trim() || '', e: 'true' });
  };
  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', onClick, true);
})();
