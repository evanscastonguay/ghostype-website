// @ts-check
// The Walkthrough: one ChatGPT conversation that applies the six Default quickprompts, in order,
// to one task. French at /exemple (the primary page), English at /example.
const { test, expect } = require('@playwright/test');
const { shownTextPx, LISTING, WALKTHROUGHS } = require('./helpers');

const TRIGGERS = ['/s1-explore', '/s2-clarify', '/s3-define', '/s4-solutions', '/s5-plan', '/s6-implement'];
const PROJECTOR = { width: 1920, height: 1080 };

for (const w of WALKTHROUGHS) {
  test.describe(w.path, () => {
    test('is in its language', async ({ page }) => {
      await page.goto(w.path);
      await expect(page.locator('html')).toHaveAttribute('lang', w.lang);
    });

    test('the shared header and footer are marked as English', async ({ page }) => {
      await page.goto(w.path);
      for (const part of ['.site-header', '.site-footer']) {
        expect(await page.locator(part).evaluate(el => el.closest('[lang]')?.getAttribute('lang'))).toBe('en');
      }
    });

    test('the headline promises one real task, and the description one real conversation', async ({ page }) => {
      await page.goto(w.path);
      await expect(page.locator('h1')).toHaveText(w.headline);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', w.description);
    });

    test('every step comes from the one complete run: no placeholder is left', async ({ page }) => {
      await page.goto(w.path);
      await expect(page.locator('.walk-step')).toHaveCount(6);
      await expect(page.locator('.walk-step:not([data-source="run"])')).toHaveCount(0);
      await expect(page.locator('.placeholder-note')).toHaveCount(0);
    });

    test('a note above the steps says where the conversation comes from and links to all of it', async ({ page }) => {
      await page.goto(w.path);
      const note = page.locator('.run-note');
      await expect(note).toHaveCount(1);
      await expect(note).toBeVisible();
      for (const phrase of w.runNote) await expect(note).toContainText(phrase);
      const link = note.getByRole('link', { name: w.transcriptLink });
      await expect(link).toHaveAttribute('href', 'https://github.com/evanscastonguay/ghostype-website/blob/main/runs/2026-12-03-walkthrough-fr.md');
      const [noteTop, firstStep] = await Promise.all([
        note.evaluate(el => el.getBoundingClientRect().top),
        page.locator('.walk-step').first().evaluate(el => el.getBoundingClientRect().top)
      ]);
      expect(noteTop).toBeLessThan(firstStep);
    });

    test('step 2 shows the questions as asked, and the answer typed before /s3-define', async ({ page }) => {
      await page.goto(w.path);
      const step = page.locator('.walk-step').nth(1);
      await expect(step.locator('.decide')).toContainText(w.answer);
      await step.locator('.answer summary').click();
      await expect(step.locator('.answer-body li')).toHaveCount(6);
      for (const phrase of w.clarify) await expect(step.locator('.answer-body')).toContainText(phrase);
    });

    test('step 6 says only what the run shows: its own validation and the doubt it flagged', async ({ page }) => {
      await page.goto(w.path);
      const gist = page.locator('.walk-step').nth(5).locator('.gist');
      for (const phrase of w.check) await expect(gist).toContainText(phrase);
      await expect(gist).not.toContainText(/point (par|by) point/);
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
        expect(lines, await summary.innerText()).toBeLessThanOrEqual(2);
      }
      await expect(page.locator('.walk-step .gist')).toHaveCount(6);
    });

    test('the top line lists the decisions the AI would otherwise have made silently', async ({ page }) => {
      await page.goto(w.path);
      const line = page.locator('.silent-decisions');
      await expect(line).toBeVisible();
      for (const word of w.decisions) await expect(line).toContainText(word);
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
      for (const phrase of w.pitch) await expect(pitch).toContainText(phrase);
    });

    test('links to the Walkthrough in the other language', async ({ page }) => {
      await page.goto(w.path);
      const link = page.locator(`a[hreflang="${w.other.lang}"]`);
      await expect(link).toHaveCount(1);
      await link.click();
      await expect(page).toHaveURL(new RegExp(`${w.other.path}$`));
    });

    for (const viewport of [null, PROJECTOR]) {
      test(`fits ${viewport ? 'a projected 1920×1080 screen' : 'the screen'} with every full answer open`, async ({ page }) => {
        if (viewport) await page.setViewportSize(viewport);
        await page.goto(w.path);
        for (const answer of await page.locator('.answer summary').all()) await answer.click();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }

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

test('/exemple puts no-break spaces before : ; ? and inside « », in text, title and attributes', async ({ page }) => {
  await page.goto('/exemple');
  const loose = await page.evaluate(() => {
    const french = el => (el?.closest('[lang]')?.getAttribute('lang') || '').startsWith('fr');
    // A no-break space (U+00A0 or the narrow U+202F) must sit before : ; ? » and after «.
    const bad = /(^|[^\u00a0\u202f])[:;?»]|«($|[^\u00a0\u202f])/;
    const badAll = new RegExp(bad.source, 'g');
    const found = [];
    const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
    let text = '';
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest('script, style') || !french(el)) continue;
      text += n.textContent;
    }
    // Text nodes are joined, so punctuation right after an inline element is checked too.
    for (const m of text.matchAll(badAll)) found.push(text.slice(Math.max(0, m.index - 30), m.index + 10).replace(/\s+/g, ' '));
    // Words people read in attributes: the meta description, labels, alternative text, titles.
    for (const el of document.querySelectorAll('*')) {
      if (!french(el)) continue;
      for (const name of ['content', 'aria-label', 'alt', 'title', 'placeholder']) {
        const value = el.getAttribute(name);
        if (value && !(name === 'content' && el.getAttribute('name') !== 'description') && bad.test(value)) found.push(`${name}="${value}"`);
      }
    }
    return found;
  });
  expect(loose).toEqual([]);
});
