// @ts-check
// Checks that apply to every page. Add new pages to PAGES.
const { test, expect } = require('@playwright/test');

const PAGES = ['/', '/tutorial', '/privacy.html'];

/** Visible words: tokens with at least one letter or digit (so "·" and "©" don't count). */
const words = text => text.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w));

test('the home page has at most 150 words', async ({ page }) => {
  await page.goto('/');
  const count = words(await page.locator('body').innerText()).length;
  expect(count).toBeLessThanOrEqual(150);
});

// The privacy policy's own wording is out of scope here (#72 rewrites it), so only its header
// and footer are checked; every other page is checked in full.
for (const path of PAGES) {
  test(`${path} never says "QuickPrompt" or "Expansion"`, async ({ page }) => {
    await page.goto(path);
    const scope = path === '/privacy.html' ? '.site-header, .site-footer' : 'body';
    const text = (await page.locator(scope).allInnerTexts()).join('\n');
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
    const header = await page.locator('.site-header').innerHTML();
    const footer = await page.locator('.site-footer').innerHTML();
    await page.goto(path);
    expect(await page.locator('.site-header').innerHTML()).toBe(header);
    expect(await page.locator('.site-footer').innerHTML()).toBe(footer);
    await expect(page.locator('.site-header').getByRole('link', { name: 'Ghostype' })).toBeVisible();
    await expect(page.locator('.site-header').getByRole('link', { name: 'Add to Chrome' })).toBeVisible();
  });

  test(`${path} fits the screen without sideways scrolling`, async ({ page }) => {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

// Where each page's prose starts. On the Tutorial page the Chapter titles are headings, not
// prose, so the check reads the step text.
const PROSE = { '/': 'main', '/tutorial': '.chapter-text' };

for (const [path, prose] of Object.entries(PROSE)) {
  test(`${path}: glossary terms are explained on first use`, async ({ page }) => {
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
    }, { terms, prose });
    for (const [term, dfn] of Object.entries(firstUses)) {
      expect(dfn, `first use of "${term}"`).toMatch(new RegExp(`^${term}`));
    }
    expect(Object.keys(firstUses).length).toBeGreaterThan(0);
  });
}

test('the three steps sit side by side on desktop and stack on a phone', async ({ page }, testInfo) => {
  await page.goto('/');
  const tops = await page.locator('.step').evaluateAll(steps => steps.map(s => Math.round(s.getBoundingClientRect().top)));
  expect(tops).toHaveLength(3);
  if (testInfo.project.name === 'desktop') expect(new Set(tops).size).toBe(1);
  else expect(tops[0] < tops[1] && tops[1] < tops[2]).toBe(true);
});

test('the privacy policy keeps its content', async ({ page }) => {
  await page.goto('/privacy.html');
  const policy = page.locator('main.policy');
  await expect(policy.locator('h1')).toHaveText('Privacy Policy');
  await expect(policy.locator('h2')).toHaveText([
    'Data stored by the extension', 'Website access', 'Clipboard', 'Network requests',
    'Permissions', 'Sharing', 'Children', 'Changes', 'Contact'
  ]);
});
