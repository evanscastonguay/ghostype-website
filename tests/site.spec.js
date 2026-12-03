// @ts-check
// Checks that apply to every page. Add new pages to PAGES.
const { test, expect } = require('@playwright/test');
const { offline } = require('./helpers');

const STORE = 'https://chromewebstore.google.com/detail/oigaibkppeamhdagigbnleokjolbdmfa';
const GOOGLE = /(^|\.)(google|googleapis|gstatic|googlevideo|googleusercontent|doubleclick|youtube|youtube-nocookie|ytimg|ggpht)\.[a-z.]+$/;

const LISTING = 'https://chromewebstore.google.com/detail/ghostype-quickprompts-for/oigaibkppeamhdagigbnleokjolbdmfa';
const SITE_INSTALL = { text: 'Add to Chrome', href: STORE };

/**
 * Each page, with:
 * - wording: the part whose wording the site owns (checked for old or banned terms);
 * - prose: where its prose starts, for the glossary check (null: no glossary terms to explain);
 * - install: the text and address of its call to action;
 * - talk: a Walkthrough page, opened from the talk's QR code. It has exactly one install button,
 *   tagged for the talk, so its header leaves out the shared "Add to Chrome" button.
 * The privacy policy's own wording is out of scope here (#72 rewrites it), so only its header and
 * footer are checked. On the Tutorial page the Chapter titles are headings, not prose.
 */
const PAGES = [
  { path: '/', wording: 'body', prose: 'main', install: SITE_INSTALL, talk: false },
  { path: '/tutorial', wording: 'body', prose: '.chapter-text', install: SITE_INSTALL, talk: false },
  { path: '/privacy.html', wording: '.site-header, .site-footer', prose: null, install: SITE_INSTALL, talk: false },
  { path: '/exemple', wording: 'body', prose: 'main', install: { text: 'Ajouter à Chrome', href: `${LISTING}?utm_source=talk&utm_campaign=fr` }, talk: true },
  { path: '/example', wording: 'body', prose: 'main', install: { text: 'Add to Chrome', href: `${LISTING}?utm_source=talk&utm_campaign=en` }, talk: true }
];

/** An element's HTML with the whitespace between tags dropped. */
const html = el => el.evaluate(e => e.innerHTML.replace(/>\s+</g, '><').trim());

for (const { path, wording, prose, install, talk } of PAGES) {
  test(`${path}: "${install.text}" is the only call to action`, async ({ page }) => {
    await page.goto(path);
    // A call to action is anything styled as a button, plus any real <button> outside the video
    // player and the loops' pause controls.
    const ctas = page.locator('.cta, button:not(.player *, .loop *), [role="button"]');
    const count = await ctas.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      await expect(ctas.nth(i)).toHaveText(install.text);
      await expect(ctas.nth(i)).toHaveAttribute('href', install.href);
    }
  });

  test(`${path} makes no Google or YouTube request until a player is clicked`, async ({ page }) => {
    const hosts = await offline(page);
    await page.goto(path);
    // Scroll to the bottom so lazy images (the thumbnail) load, then give stragglers a moment.
    await page.locator('.site-footer').scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    expect(hosts.filter(h => GOOGLE.test(h))).toEqual([]);
    await expect(page.locator('iframe')).toHaveCount(0);
  });

  test(`${path} never says "QuickPrompt" or "Expansion"`, async ({ page }) => {
    await page.goto(path);
    const text = (await page.locator(wording).allInnerTexts()).join('\n');
    expect(text).not.toMatch(/QuickPrompt/);
    expect(text).not.toMatch(/expansion/i);
  });

  test(`${path} shows keys as keycaps`, async ({ page }) => {
    await page.goto(path);
    // Every mention of a key name sits inside <kbd>.
    const loose = await page.evaluate(() => {
      const keys = /\b(Tab|Enter|Esc|Ctrl|Cmd|Shift|Alt)\b|[⌘⌥⇧]/;
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const found = [];
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (keys.test(n.textContent || '') && !n.parentElement?.closest('kbd, script, style')) found.push(n.textContent?.trim());
      }
      return found;
    });
    expect(loose).toEqual([]);
  });

  test(`${path} uses the shared header and footer`, async ({ page }) => {
    await page.goto('/');
    // A Walkthrough's header is the shared one without its install button.
    if (talk) await page.locator('.site-header .cta').evaluate(cta => cta.remove());
    const header = await html(page.locator('.site-header'));
    const footer = await html(page.locator('.site-footer'));
    await page.goto(path);
    expect(await html(page.locator('.site-header'))).toBe(header);
    expect(await html(page.locator('.site-footer'))).toBe(footer);
    await expect(page.locator('.site-header').getByRole('link', { name: 'Ghostype' })).toBeVisible();
    if (!talk) await expect(page.locator('.site-header').getByRole('link', { name: 'Add to Chrome' })).toBeVisible();
  });

  test(`${path} fits the screen without sideways scrolling`, async ({ page }) => {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test(`${path}: glossary terms are explained on first use`, async ({ page }) => {
    test.skip(!prose, 'no prose of our own on this page');
    await page.goto(path);
    // Each GLOSSARY term the page uses first appears as a <dfn>, followed by a plain-words explanation.
    const terms = ['Quickprompt button', 'Quickprompt', 'Trigger', 'Description', 'Placeholder', 'Skill', 'Undo'];
    const firstUses = await page.evaluate(({ terms, prose }) => {
      const result = {};
      for (const root of document.querySelectorAll(prose)) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          for (const term of terms) {
            if (result[term] !== undefined) continue;
            if (new RegExp(`\\b${term}`).test(n.textContent || '')) result[term] = n.parentElement?.closest('dfn')?.textContent || null;
          }
        }
      }
      return result;
    }, { terms, prose: String(prose) });
    for (const [term, dfn] of Object.entries(firstUses)) {
      expect(dfn, `first use of "${term}"`).toMatch(new RegExp(`^${term}`));
    }
    expect(Object.keys(firstUses).length).toBeGreaterThan(0);
  });
}
