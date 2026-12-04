// Carried tags. A visitor who arrives from a Carrier (a link tagged
// ?utm_source=<Carrier>&utm_campaign=<Growth experiment>, ghostype-chrome ADR 0007) and then
// clicks "Add to Chrome" must be attributed by the store to that Carrier and experiment, not to
// the page's own tags. The store's Google Analytics receives only utm_source, utm_medium and
// utm_campaign, so each of those the page's address holds replaces the one on every store link
// (chromewebstore.google.com); utm_content stays the page's own. Nothing is stored: the tags
// last for this page view only. Without JavaScript the links keep the page's own tags.
//
// Every page loads it in its <head>: <script src="assets/carry-tags.js" defer></script>
// (tests/carry-tags.spec.js finds every page and checks it).
(() => {
  const arrived = new URLSearchParams(location.search);
  const carried = ['utm_source', 'utm_medium', 'utm_campaign'].filter(name => arrived.get(name));
  if (!carried.length) return;
  for (const link of document.querySelectorAll('a[href^="https://chromewebstore.google.com/"]')) {
    const url = new URL(link.href);
    for (const name of carried) url.searchParams.set(name, arrived.get(name) || '');
    link.href = url.href;
  }
})();
