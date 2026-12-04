// On a phone the install buttons give way to "Ghostype runs in Chrome on a computer" and a
// "Copy link" button (style.css). The button puts the page's address on the clipboard, so the
// visitor can open it later on a computer. Nothing is sent anywhere.
//
// Markup, right after an install button:
//   <div class="on-phone"><p>Ghostype runs in Chrome on a computer.</p><button class="copy-link" type="button">Copy link</button></div>
// The button's messages follow the page's language (<html lang>): English, or French on French pages.
(() => {
  const said = document.documentElement.lang.startsWith('fr')
    ? { copied: 'Lien copié', failed: 'Copie impossible' }
    : { copied: 'Link copied', failed: "Couldn't copy" };
  document.addEventListener('click', async event => {
    const button = event.target instanceof Element && event.target.closest('.copy-link');
    if (!button) return;
    const label = button.dataset.label ??= button.textContent || '';
    try {
      await navigator.clipboard.writeText(location.href);
      button.textContent = said.copied;
    } catch {
      button.textContent = said.failed;
    }
    setTimeout(() => { button.textContent = label; }, 2000);
  });
})();
