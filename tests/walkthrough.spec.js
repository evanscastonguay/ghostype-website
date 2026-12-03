// @ts-check
// The Walkthrough: one ChatGPT conversation that applies the six Default quickprompts, in order,
// to one task. French at /exemple (the primary page), English at /example.
const { test, expect } = require('@playwright/test');
const { shownTextPx } = require('./helpers');

const LISTING = 'https://chromewebstore.google.com/detail/ghostype-quickprompts-for/oigaibkppeamhdagigbnleokjolbdmfa';
const TRIGGERS = ['/s1-explore', '/s2-clarify', '/s3-define', '/s4-solutions', '/s5-plan', '/s6-implement'];

const WALKTHROUGHS = [
  { path: '/exemple', lang: 'fr', other: '/example', decide: 'Vous décidez', install: 'Ajouter à Chrome' },
  { path: '/example', lang: 'en', other: '/exemple', decide: 'You decide', install: 'Add to Chrome' }
];

for (const w of WALKTHROUGHS) {
  test.describe(w.path, () => {
    test('is in its language', async ({ page }) => {
      await page.goto(w.path);
      await expect(page.locator('html')).toHaveAttribute('lang', w.lang);
    });

    test('shows the six steps in order, each with its Trigger', async ({ page }) => {
      await page.goto(w.path);
      const steps = page.locator('.walk-step');
      await expect(steps).toHaveCount(6);
      await expect(steps.locator('.trigger')).toHaveText(TRIGGERS);
    });

    test(`every step has a highlighted "${w.decide}" callout`, async ({ page }) => {
      await page.goto(w.path);
      for (const step of await page.locator('.walk-step').all()) {
        const callout = step.locator('.decide');
        await expect(callout).toBeVisible();
        await expect(callout).toContainText(w.decide);
        // Highlighted: it has its own background, unlike the page.
        const bg = await callout.evaluate(el => getComputedStyle(el).backgroundColor);
        expect(bg).not.toMatch(/^rgba?\(0, 0, 0, 0\)$|^rgb\(255, 255, 255\)$/);
      }
    });

    test('every full answer stays hidden until disclosed', async ({ page }) => {
      await page.goto(w.path);
      const answers = page.locator('.walk-step .answer');
      await expect(answers).toHaveCount(6);
      for (const answer of await answers.all()) {
        const body = answer.locator('.answer-body');
        await expect(body).toBeHidden();
        await answer.locator('summary').click();
        await expect(body).toBeVisible();
      }
    });

    test('a short summary sits above each callout', async ({ page }) => {
      await page.goto(w.path);
      for (const summary of await page.locator('.walk-step .gist').all()) {
        await expect(summary).toBeVisible();
        const lines = await summary.evaluate(el => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
        expect(lines, await summary.innerText()).toBeLessThanOrEqual(3);
      }
      await expect(page.locator('.walk-step .gist')).toHaveCount(6);
    });

    test('the top line lists the decisions the AI would otherwise have made silently', async ({ page }) => {
      await page.goto(w.path);
      const line = page.locator('.silent-decisions');
      await expect(line).toBeVisible();
      const expected = w.lang === 'fr'
        ? ['format', 'détail', 'public', 'langue', 'exemples']
        : ['format', 'detail', 'audience', 'language', 'examples'];
      for (const word of expected) await expect(line).toContainText(word);
      // It comes before the steps.
      const [lineTop, firstStep] = await Promise.all([
        line.evaluate(el => el.getBoundingClientRect().top),
        page.locator('.walk-step').first().evaluate(el => el.getBoundingClientRect().top)
      ]);
      expect(lineTop).toBeLessThan(firstStep);
    });

    test('a silent loop shows a Trigger turning into the full request', async ({ page }) => {
      await page.goto(w.path);
      const video = page.locator('.hero .loop video');
      await expect(video).toBeVisible();
      await expect(video).toHaveAttribute('aria-label', /\/rew/);
      expect(await shownTextPx(video)).toBeGreaterThanOrEqual(10);
    });

    test('there is exactly one install link, to the store listing, tagged for the talk', async ({ page }) => {
      await page.goto(w.path);
      const installs = page.locator('a[href*="chromewebstore.google.com"]');
      await expect(installs).toHaveCount(1);
      await expect(installs).toHaveText(w.install);
      const href = new URL(await installs.getAttribute('href') || '');
      expect(href.origin + href.pathname).toBe(LISTING);
      expect(href.searchParams.get('utm_source')).toBe('talk');
      expect(href.searchParams.get('utm_campaign')).toBe(w.lang);
    });

    test('the pitch says: free, Chrome, the six steps preinstalled, every ChatGPT plan, your language', async ({ page }) => {
      await page.goto(w.path);
      const pitch = page.locator('.pitch');
      const phrases = w.lang === 'fr'
        ? [/gratuite/, /Chrome/, /déjà installées/, /tous les forfaits ChatGPT, même le gratuit/, /Réponds en français/]
        : [/free/i, /Chrome/, /already installed/, /every ChatGPT plan, including the free one/, /in your language/];
      for (const phrase of phrases) await expect(pitch).toContainText(phrase);
    });

    test('links to the Walkthrough in the other language', async ({ page }) => {
      await page.goto(w.path);
      const link = page.locator(`a[hreflang="${w.lang === 'fr' ? 'en' : 'fr'}"]`);
      await expect(link).toHaveCount(1);
      await link.click();
      await expect(page).toHaveURL(new RegExp(`${w.other}$`));
    });

    test('fits a projected 1920×1080 screen without sideways scrolling', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.goto(w.path);
      for (const answer of await page.locator('.answer summary').all()) await answer.click();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test('fits the screen with every full answer open', async ({ page }) => {
      await page.goto(w.path);
      for (const answer of await page.locator('.answer summary').all()) await answer.click();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });

    test('logs no console errors', async ({ page }) => {
      const errors = [];
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(w.path);
      await page.locator('.site-footer').scrollIntoViewIfNeeded();
      expect(errors).toEqual([]);
    });
  });
}

for (const path of ['/', '/tutorial']) {
  test(`${path} links to the Walkthrough with "See an example"`, async ({ page }) => {
    await page.goto(path);
    const link = page.locator('main').getByRole('link', { name: /See an example/ });
    await expect(link).toHaveCount(1);
    await link.click();
    await expect(page).toHaveURL(/\/example$/);
    await expect(page.locator('.walk-step')).toHaveCount(6);
  });
}
