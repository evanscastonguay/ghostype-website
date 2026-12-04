// @ts-check
// Checks that apply to every page. Add new pages to PAGES.
const { test, expect } = require('@playwright/test');
const { offline, LISTING, PHONE, WALKTHROUGHS, ANSWER_PAGES } = require('./helpers');

const STORE = 'https://chromewebstore.google.com/detail/oigaibkppeamhdagigbnleokjolbdmfa';
const GOOGLE = /(^|\.)(google|googleapis|gstatic|googlevideo|googleusercontent|doubleclick|youtube|youtube-nocookie|ytimg|ggpht)\.[a-z.]+$/;

const SITE_INSTALL = { text: 'Add to Chrome', href: STORE };

/**
 * Each page, with:
 * - wording: the part whose wording the site owns (checked for old or banned terms);
 * - prose: where its prose starts, for the glossary check (null: no glossary terms to explain);
 * - install: the text and address of its call to action;
 * - phone: on a phone, the line and the "Copy link" button standing in for its install buttons;
 * - tag: the utm_source and utm_campaign its "Add to Chrome" links carry. The first pages name
 *   themselves in the campaign (source "site"); an answer page names its Carrier, the page, as the
 *   source and its Growth experiment as the campaign (ANSWER_PAGES). A Walkthrough keeps the talk's;
 * - talk: a Walkthrough page, opened from the talk's QR code. It has exactly one install button,
 *   tagged for the talk, so its header leaves out the shared "Add to Chrome" button.
 * The privacy policy's own wording is out of scope here (#72 rewrites it), so only its header and
 * footer are checked. On the Tutorial page the Chapter titles are headings, not prose.
 */
const PAGES = [
  { path: '/', wording: 'body', prose: 'main', install: SITE_INSTALL, phone: PHONE, tag: { source: 'site', campaign: 'home' }, talk: false },
  { path: '/tutorial', wording: 'body', prose: '.chapter-text', install: SITE_INSTALL, phone: PHONE, tag: { source: 'site', campaign: 'tutorial' }, talk: false },
  { path: '/privacy.html', wording: '.site-header, .site-footer', prose: null, install: SITE_INSTALL, phone: PHONE, tag: { source: 'site', campaign: 'privacy' }, talk: false },
  ...ANSWER_PAGES.map(a => ({
    path: a.path, wording: 'body', prose: 'main', install: SITE_INSTALL, phone: PHONE, tag: { source: a.carrier, campaign: a.experiment }, talk: false
  })),
  ...WALKTHROUGHS.map(w => ({
    path: w.path, wording: 'body', prose: 'main', install: { text: w.install, href: `${LISTING}?utm_source=talk&utm_campaign=${w.lang}` }, phone: w.phone, talk: true
  }))
];

/** An element's HTML with the whitespace between tags dropped, and its install link's page tag (utm_source, utm_campaign) left out. */
const html = el => el.evaluate(e => e.innerHTML.replace(/>\s+</g, '><').replace(/utm_(source|campaign)=[\w-]+&amp;/g, '').trim());

for (const { path, wording, prose, install, phone, tag, talk } of PAGES) {
  test(`${path}: "${install.text}" is the only call to action`, async ({ page }) => {
    await page.goto(path);
    // A call to action is anything styled as a button, plus any real <button> outside the video
    // player, the loops' pause controls and a tool such as the converter. "Copy link" stands in for
    // the install button on a phone (checked below).
    const ctas = page.locator('.cta, button:not(.player *, .loop *, .converter *), [role="button"]').filter({ hasNotText: new RegExp(`^${phone.copy}$`) });
    const count = await ctas.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      await expect(ctas.nth(i)).toHaveText(install.text);
      // A site page's install links also carry a tag naming their place (checked below).
      const href = await ctas.nth(i).getAttribute('href') || '';
      expect(talk ? href : href.split('?')[0]).toBe(install.href);
    }
  });

  test(`${path}: every "Add to Chrome" link is tagged with its page and its place`, async ({ page }) => {
    test.skip(talk, 'a Walkthrough keeps its own tag, for the talk');
    await page.goto(path);
    const links = page.getByRole('link', { name: 'Add to Chrome', includeHidden: true });
    const count = await links.count();
    expect(count).toBeGreaterThan(0);
    for (const link of await links.all()) {
      // Its place: the header, the hero or the final section.
      const place = await link.evaluate(a => ['site-header', 'hero', 'final'].find(c => a.closest(`.${c}`))?.replace('site-', ''));
      const href = new URL(await link.getAttribute('href') || '');
      expect(href.origin + href.pathname).toBe(STORE);
      expect(href.searchParams.get('utm_source'), 'the Carrier the install came through').toBe(tag?.source);
      expect(href.searchParams.get('utm_campaign'), 'the page or Growth experiment the install came from').toBe(tag?.campaign);
      expect(href.searchParams.get('utm_content'), 'an install link outside the header, hero and final section').toBe(place);
    }
  });

  test(`${path}: on a phone, "${phone.copy}" and the computer line replace the install buttons`, async ({ page, context }, testInfo) => {
    await page.goto(path);
    const installs = page.getByRole('link', { name: install.text });
    const inMain = page.locator('main').getByRole('link', { name: install.text, includeHidden: true });
    const copy = page.getByRole('button', { name: phone.copy });
    const line = page.getByText(phone.line);
    if (testInfo.project.name === 'desktop') {
      for (const install of await installs.all()) await expect(install).toBeVisible();
      expect(await installs.count()).toBeGreaterThan(0);
      // A Walkthrough's install button keeps its talk tag on desktop.
      if (talk) await expect(inMain).toHaveAttribute('href', install.href);
      await expect(copy.filter({ visible: true })).toHaveCount(0);
      await expect(line.filter({ visible: true })).toHaveCount(0);
      return;
    }
    for (const install of await installs.all()) await expect(install).toBeHidden();
    // Each install button in the page's body gives way to the line and the button; the header's just goes.
    const places = await inMain.count();
    if (talk) expect(places).toBe(1);
    await expect(copy.filter({ visible: true })).toHaveCount(places);
    await expect(line.filter({ visible: true })).toHaveCount(places);
    if (!places) return;
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    // Scrolling to the button may start a loop near it; let that finish before listening.
    await copy.first().scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    const hosts = await offline(page);
    await copy.first().click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
    expect(hosts, `${phone.copy} sends nothing`).toEqual([]);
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
    // On a phone the header's install button gives way (see "Copy link" above).
    if (!talk && test.info().project.name === 'desktop') await expect(page.locator('.site-header').getByRole('link', { name: 'Add to Chrome' })).toBeVisible();
  });

  test(`${path}: the footer says Ghostype is not affiliated with the four chat sites' makers`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('.site-footer')).toContainText('Not affiliated with OpenAI, Anthropic, Google or xAI.');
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
            // "Agent Skills" is plain wording, not the glossary term.
            if (new RegExp(`(?<!Agent )\\b${term}`).test(n.textContent || '')) result[term] = n.parentElement?.closest('dfn')?.textContent || null;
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
