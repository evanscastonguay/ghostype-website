// @ts-check
// "Gems are moving to skills": an answer page (ghostype-chrome #154). It answers first, from Google's
// Gemini Apps Help and Workspace Updates blog with the date checked, then shows the Ghostype way to
// keep a Gem's instructions for other chats, then a short FAQ.
const { test, expect } = require('@playwright/test');
const { SUPPORTED_SITES, ANSWER_PAGES, asStoreServes, ghostypeOutsideClaims } = require('./helpers');
const claims = require('../scripts/claims');

const PATH = '/gems-moving-to-skills';
const HELP = 'https://support.google.com/gemini/answer/18560919?hl=en';
const BLOG = 'https://workspaceupdates.googleblog.com/2026/09/skills-gemini-app-workspace.html';

test('the page answers first: what Google does automatically, and when', async ({ page }) => {
  await page.goto(PATH);
  await expect(page.locator('h1')).toHaveText('Gems are moving to skills: removed on December 17, 2026');
  const answer = page.locator('#answer');
  // Personal accounts: read only on Nov 17, removed on Dec 17, recreated as skills automatically.
  await expect(answer).toContainText('November 17, 2026');
  await expect(answer).toContainText('read only');
  await expect(answer).toContainText('December 17, 2026');
  await expect(answer).toContainText('automatically');
  // What doesn't carry over, and the files to download before Dec 17.
  await expect(answer).toContainText('100 MB');
  await expect(answer).toContainText('Replace skill');
  await expect(answer).toContainText('Gems by Google Labs');
  // Workspace accounts come later.
  await expect(answer).toContainText('March 1, 2027');
  await expect(answer).toContainText('June 1, 2027');
  const order = await page.locator('main > section').evaluateAll(s => s.map(e => e.id));
  expect(order.indexOf('answer')).toBe(0);
  expect(order.indexOf('answer')).toBeLessThan(order.indexOf('ghostype'));
  expect(order.indexOf('ghostype')).toBeLessThan(order.indexOf('faq'));
});

test('the answer cites Google\'s help centre and Workspace blog with the date it was checked', async ({ page }) => {
  await page.goto(PATH);
  const sources = page.locator('#answer .sources');
  await expect(sources.getByRole('link', { name: 'About the transition from Gems to skills' })).toHaveAttribute('href', HELP);
  await expect(sources.getByRole('link', { name: 'Introducing skills in the Gemini app and Workspace, plus what\'s next for Gems' })).toHaveAttribute('href', BLOG);
  await expect(sources.locator('time')).toHaveAttribute('datetime', '2026-12-04');
  await expect(sources).toContainText('Checked on December 4, 2026');
});

test('the page links to the converter for turning instructions into a skill', async ({ page }) => {
  await page.goto(PATH);
  await expect(page.locator('main a[href="custom-gpts-retiring#converter"]').first()).toBeVisible();
});

test('a short FAQ closes the page', async ({ page }) => {
  await page.goto(PATH);
  const questions = page.locator('#faq h3');
  expect(await questions.count()).toBeGreaterThanOrEqual(3);
  expect(await questions.count()).toBeLessThanOrEqual(6);
});

test('the page has a canonical address, a title and a description about the move', async ({ page }) => {
  await page.goto(PATH);
  await expect(page).toHaveTitle(/Gems.*skills.*Dec(ember)? 17, 2026/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://docs.ghostype.ca${PATH}`);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Dec(ember)? 17, 2026/);
});

test('every store link names its Carrier and Growth experiment', async ({ page }) => {
  const { carrier, experiment } = ANSWER_PAGES.find(a => a.path === PATH) || {};
  expect(carrier).toBe('gems-moving-to-skills');
  await page.goto(PATH);
  const hrefs = await page.locator('a[href*="chromewebstore.google.com"]').evaluateAll(as => as.map(a => a.getAttribute('href') || ''));
  expect(hrefs.length).toBeGreaterThan(0);
  for (const href of hrefs) {
    const params = new URL(href).searchParams;
    expect(params.get('utm_source'), href).toBe(carrier);
    expect(params.get('utm_campaign'), href).toBe(experiment);
  }
});

// Claims: every statement about Ghostype comes from claims/claims.json, for the store's version.
test.describe('claims', () => {
  for (const version of ['0.3.3', '0.5.1']) {
    test(`with the store serving ${version}, every statement about Ghostype comes from a claim`, async ({ page }) => {
      await asStoreServes(page, version);
      await page.goto(PATH);
      expect(await ghostypeOutsideClaims(page)).toEqual([]);
      await expect(page.locator('#ghostype')).toContainText('Gem');
      await expect(page.locator('#ghostype')).toContainText('Quickprompt');
      expect(await page.locator('#faq h3').count()).toBeGreaterThanOrEqual(3);
    });
  }

  test('with the store serving 0.3.3, the page names only ChatGPT as a chat Ghostype works in', async ({ page }) => {
    await asStoreServes(page, '0.3.3');
    await page.goto(PATH);
    // Gemini is the page's subject, so the check is on the Ghostype way and on where the FAQ says Ghostype works.
    const ghostype = await page.locator('#ghostype').innerText();
    const sites = await page.locator('#faq div').filter({ hasText: 'Which chats does Ghostype work in?' }).last().innerText();
    for (const site of SUPPORTED_SITES.filter(s => s !== 'ChatGPT')) {
      expect(ghostype).not.toContain(site);
      expect(sites).not.toContain(site);
    }
    await expect(page.locator('#ghostype')).toContainText('ChatGPT');
  });

  test('with the store serving 0.5.1, the page names all four Supported sites', async ({ page }) => {
    await asStoreServes(page, '0.5.1');
    await page.goto(PATH);
    for (const site of SUPPORTED_SITES) {
      await expect(page.locator('#ghostype')).toContainText(site);
      await expect(page.locator('#faq')).toContainText(site);
      await expect(page.locator('#ghostype video')).toHaveAttribute('aria-label', new RegExp(site));
    }
  });

  test('the published page carries the claims for the version the store serves', async ({ page }) => {
    const served = await (await page.request.get(PATH)).text();
    expect(served).toBe(claims.render(served, claims.storeVersion().version));
  });
});
