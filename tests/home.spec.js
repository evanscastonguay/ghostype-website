// @ts-check
// The Home page: why to install Ghostype, for a visitor who has never used it (spec #133).
const { test, expect } = require('@playwright/test');
const { words, shownTextPx, asStoreServes, SUPPORTED_SITES, PHONE, HERO_PLACES } = require('./helpers');
const claims = require('../scripts/claims');

const BENEFITS = ['Your long prompts, in one keystroke.', 'Or one click.', 'Ready-made prompts.'];
const WALKTHROUGH_STEPS = ['Explore', 'Clarify', 'Define', 'Compare', 'Plan', 'Implement and verify'];
const FAQ = ['Is it free?', 'Which browsers?', 'Does it read my chats?', 'Phones?'];

const heroInstall = page => page.locator('main').getByRole('link', { name: 'Add to Chrome' }).first();
/** On a phone, "Copy link" and the line above it stand in for the install button (tests/site.spec.js). */
const onPhone = () => test.info().project.name === 'phone';
const heroCopyLink = page => page.locator('.hero').getByRole('button', { name: PHONE.copy });
const heroComputerLine = page => page.locator('.hero').getByText(PHONE.line);
const top = locator => locator.evaluate(e => e.getBoundingClientRect().top + window.scrollY);

test('home page leads with the benefit headline, the four Supported sites and a loop of /rew', async ({ page }) => {
  await asStoreServes(page, '0.5.1'); // as it will be once the store serves 0.5.1 (claims below)
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Stop retyping prompts.');
  await expect(page.locator('.hero')).toContainText('Type /rew, press Tab: your full prompt, in ChatGPT, Gemini, Claude and Grok.');
  const loop = page.locator('.hero .loop video');
  await expect(loop).toBeVisible();
  await expect(loop).toHaveAttribute('aria-label', /\/rew/);
});

test('the trust line sits directly under the hero\'s install button (on a phone, under "Copy link")', async ({ page }) => {
  await page.goto('/');
  const install = onPhone() ? heroCopyLink(page) : heroInstall(page);
  const trust = page.getByText('Free · No account · Your prompts never leave your browser');
  await expect(trust).toBeVisible();
  const [b, t] = [await install.boundingBox(), await trust.boundingBox()];
  if (!b || !t) throw new Error('not laid out');
  expect(t.y).toBeGreaterThanOrEqual(b.y + b.height);
  expect(t.y - (b.y + b.height)).toBeLessThanOrEqual(32);
  // Nothing else shows between them.
  const between = await page.locator('.hero *').evaluateAll((els, [from, to]) => els
    .filter(e => e.children.length === 0 && e.getClientRects().length)
    .filter(e => { const r = e.getBoundingClientRect(); return r.top >= from - 1 && r.bottom <= to + 1 && r.height > 0; })
    .map(e => e.textContent?.trim()), [b.y + b.height, t.y]);
  expect(between).toEqual([]);
});

test('at most 40 words appear above the hero\'s install button (on a phone, above the computer line)', async ({ page }) => {
  await page.goto('/');
  const above = await (onPhone() ? heroComputerLine(page) : heroInstall(page)).evaluate(install => {
    const range = document.createRange();
    range.setStartBefore(document.body);
    range.setEndBefore(install);
    return range.toString();
  });
  expect(words(above).length).toBeLessThanOrEqual(40);
});

test('the sections come in order: hero, works on, benefits, real task, tour, FAQ, final install', async ({ page }) => {
  await asStoreServes(page, '0.5.1'); // with the Dock's picture, from 0.5.0 (claims below)
  await page.goto('/');
  const main = page.locator('main');
  const marks = [
    main.locator('h1'),
    main.getByText(/^Works on/),
    ...BENEFITS.map(b => main.getByRole('heading', { name: b })),
    main.getByRole('heading', { name: 'See it on a real task' }),
    main.getByRole('heading', { name: /second tour/ }),
    main.getByRole('heading', { name: 'Questions' }),
    onPhone() ? main.getByRole('button', { name: PHONE.copy }).last() : main.getByRole('link', { name: 'Add to Chrome' }).last()
  ];
  const tops = [];
  for (const mark of marks) {
    await expect(mark).toHaveCount(1);
    tops.push(await top(mark));
  }
  // Benefits sit side by side on desktop, so their headings may share a line.
  for (let i = 1; i < tops.length; i++) expect(tops[i], `section ${i}`).toBeGreaterThanOrEqual(tops[i - 1]);
  expect(tops[1]).toBeGreaterThan(tops[0]);
  expect(tops.at(-1)).toBeGreaterThan(tops.at(-2));
  await expect(main.getByRole('link', { name: 'Add to Chrome', includeHidden: true })).toHaveCount(2);
});

test('"Works on" names the four Supported sites, as text', async ({ page }) => {
  await asStoreServes(page, '0.5.1'); // as it will be once the store serves 0.5.1 (claims below)
  await page.goto('/');
  const row = page.locator('main').getByText(/^Works on/);
  for (const site of SUPPORTED_SITES) await expect(row).toContainText(site);
});

test('the Dock benefit links to the Tutorial page with "How to use it →"', async ({ page }) => {
  await page.goto('/');
  const link = page.locator('main').getByRole('link', { name: 'How to use it →' });
  await expect(link).toHaveCount(1);
  await link.click();
  await expect(page).toHaveURL(/\/tutorial$/);
});

test('the only glossary terms are Quickprompt and Dock, each explained on first use', async ({ page }) => {
  await asStoreServes(page, '0.5.1'); // as it will be once the store serves 0.5.1 (claims below)
  await page.goto('/');
  const text = await page.locator('main').innerText();
  for (const term of ['Trigger', 'Placeholder', 'Undo', 'Description', 'Quickprompt button', 'Loop', 'Walkthrough', 'Supported site']) {
    expect(text, term).not.toMatch(new RegExp(`\\b${term}`));
  }
  // "Agent Skills" is plain wording; "Skills" alone is the glossary term.
  expect(text).not.toMatch(/(?<!Agent )\bSkills?\b/);
  const dfns = await page.locator('main dfn').allInnerTexts();
  expect(dfns.map(d => d.replace(/s$/, ''))).toEqual(['Dock', 'Quickprompt']);
});

test('the FAQ answers the four questions and links to the privacy policy', async ({ page }) => {
  await page.goto('/');
  const faq = page.getByRole('region', { name: 'Questions' });
  await expect(faq.getByRole('heading', { level: 3 })).toHaveText(FAQ);
  await expect(faq).toContainText('Yes. No account, no paid tier.');
  await expect(faq).toContainText('Chrome on a computer.');
  await expect(faq).toContainText('It never sends your chats or prompts anywhere');
  await expect(faq).toContainText("Not yet. Chrome on phones doesn't run extensions.");
  await expect(faq.getByRole('link', { name: /privacy policy/i })).toHaveAttribute('href', /^privacy(\.html)?$/);
});

test('"See it on a real task" names the six Walkthrough steps and links to the Walkthrough', async ({ page }) => {
  await page.goto('/');
  const strip = page.getByRole('region', { name: 'See it on a real task' });
  await expect(strip.getByRole('listitem')).toHaveText(WALKTHROUGH_STEPS);
  const link = strip.getByRole('link', { name: /See the example/ });
  await expect(link).toHaveCount(1);
  await link.click();
  await expect(page).toHaveURL(/\/example$/);
  await expect(page.locator('.walk-step')).toHaveCount(6);
});

for (const width of [320, 390, 1280]) test(`at ${width} px the page fits without sideways scrolling and the headline never starts a line with a full stop`, async ({ page }) => {
  await page.setViewportSize({ width, height: 800 });
  await page.goto('/');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  // Each visible character's line (its top), in reading order.
  const chars = await page.locator('h1').evaluate(h1 => {
    const out = [];
    const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent || '';
      for (let i = 0; i < text.length; i++) {
        if (!text[i].trim()) continue;
        const range = document.createRange();
        range.setStart(n, i);
        range.setEnd(n, i + 1);
        out.push({ ch: text[i], top: Math.round(range.getBoundingClientRect().top) });
      }
    }
    return out;
  });
  const lines = [];
  for (const { ch, top: t } of chars) {
    const line = lines.find(l => Math.abs(l.top - t) < 12);
    if (line) line.text += ch; else lines.push({ top: t, text: ch });
  }
  for (const line of lines) expect(line.text, `line "${line.text}"`).not.toMatch(/^[.,]/);
});

test('the three benefits sit side by side on desktop and stack on a phone', async ({ page }, testInfo) => {
  await page.goto('/');
  const tops = await page.locator('.step').evaluateAll(steps => steps.map(s => Math.round(s.getBoundingClientRect().top)));
  expect(tops).toHaveLength(3);
  if (testInfo.project.name === 'desktop') expect(new Set(tops).size).toBe(1);
  else expect(tops[0] < tops[1] && tops[1] < tops[2]).toBe(true);
});

// The 4-site hero Loop's text (data-text-px) shows at 10 CSS px or more, on a 390 px phone and at 1280 px.
for (const width of [390, 1280]) {
  test(`the hero Loop is legible at ${width} px, on the Home page and the Tutorial's first step`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== (width < 640 ? 'phone' : 'desktop'), 'once, in the matching project');
    await page.setViewportSize({ width, height: 844 });
    await asStoreServes(page, '0.5.1'); // the Home page's 4-site hero Loop is a claim (see below)
    for (const [path, place] of HERO_PLACES) {
      await page.goto(path);
      const video = page.locator(`${place} .loop video`);
      await expect(video).toHaveAttribute('poster', /loop-sites/);
      expect(await shownTextPx(video), `${path} at ${width} px`).toBeGreaterThanOrEqual(10);
    }
  });
}

// Each step picture records the size of its UI text, in image pixels, as data-text-px.
test('the three benefit pictures are legible at this screen size', async ({ page }) => {
  await asStoreServes(page, '0.5.1'); // with the Dock's picture, from 0.5.0 (claims below)
  await page.goto('/');
  const pictures = page.locator('.step img');
  await expect(pictures).toHaveCount(3);
  for (const picture of await pictures.all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate(i => /** @type {HTMLImageElement} */ (i).naturalWidth)).toBeGreaterThan(0);
    expect(await shownTextPx(picture), `UI text size in ${await picture.getAttribute('src')}`).toBeGreaterThanOrEqual(10);
  }
});

// Claims (README, "Claims"): what the Home page says Ghostype does follows the version the Chrome Web
// Store serves. asStoreServes() shows the page as scripts/claims.js writes it for a version.
test.describe('claims', () => {
  const OTHER_SITES = SUPPORTED_SITES.filter(s => s !== 'ChatGPT');
  const seen = async page => ({
    head: `${await page.title()} ${await page.locator('meta[name="description"]').getAttribute('content')}`,
    main: await page.locator('main').innerText(),
    hero: await page.locator('.hero .loop video').getAttribute('aria-label')
  });

  test('with the store serving 0.3.3, the page names ChatGPT only and no Dock', async ({ page }) => {
    await asStoreServes(page, '0.3.3');
    await page.goto('/');
    const { head, main, hero } = await seen(page);
    for (const text of [head, main, hero]) expect(text).toContain('ChatGPT');
    for (const site of OTHER_SITES) for (const text of [head, main, hero]) expect(text).not.toContain(site);
    await expect(page.locator('.hero')).toContainText('Type /rew, press Tab: your full prompt, in ChatGPT.');
    await expect(page.locator('main').getByText(/^Works on/)).toHaveText('Works on ChatGPT');
    expect(main).not.toContain('Dock');
    await expect(page.locator('main dfn')).toHaveText(['Quickprompts']);
    // The buttons picture is a capture of the Dock (0.5.0): no picture of it before then.
    await expect(page.locator('main img[src*="step-buttons"]')).toHaveCount(0);
  });

  test('with the store serving 0.5.1, the page names all four Supported sites and the Dock', async ({ page }) => {
    await asStoreServes(page, '0.5.1');
    await page.goto('/');
    const { head, main, hero } = await seen(page);
    for (const site of SUPPORTED_SITES) for (const text of [head, main, hero]) expect(text).toContain(site);
    await expect(page.locator('main dfn')).toHaveText(['Dock', 'Quickprompts']);
    await expect(page.locator('main img[src="assets/step-buttons.png"]')).toHaveAttribute('alt', /buttons beside ChatGPT's message box/);
  });

  for (const version of ['0.3.3', '0.5.1']) {
    test(`with the store serving ${version}, the page preloads the poster of the hero Loop it shows`, async ({ page }) => {
      await asStoreServes(page, version);
      await page.goto('/');
      const poster = await page.locator('.hero .loop video').getAttribute('poster');
      await expect(page.locator('link[rel="preload"][as="image"]')).toHaveAttribute('href', String(poster));
    });
  }

  test('the published page carries the claims for the version the store serves', async ({ page }) => {
    const served = await (await page.request.get('/')).text();
    expect(served).toContain('<!-- claim:home-sites -->');
    expect(served).toBe(claims.render(served, claims.storeVersion().version));
  });
});
