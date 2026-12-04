// @ts-check
// "Custom GPTs are retiring": the first answer page (ghostype-chrome #148). It answers first, from
// OpenAI's help centre with the date checked, then shows the Ghostype way, then a short FAQ.
const { test, expect } = require('@playwright/test');
const { SUPPORTED_SITES, ANSWER_PAGES, asStoreServes, ghostypeOutsideClaims } = require('./helpers');
const claims = require('../scripts/claims');

const PATH = '/custom-gpts-retiring';
const FAQ_SOURCE = 'https://help.openai.com/en/articles/20001519-custom-gpt-retirement-and-migration-faq';

test('the page answers first: the date, what happens, and the creator\'s migration path', async ({ page }) => {
  await page.goto(PATH);
  await expect(page.locator('h1')).toHaveText('Custom GPTs are retiring on December 11, 2026');
  const answer = page.locator('#answer');
  await expect(answer).toContainText('every ChatGPT plan');
  await expect(answer).toContainText('Feb 28, 2027');
  await expect(answer).toContainText('Migrate to plugin');
  await expect(answer).toContainText('become a skill');
  await expect(answer).toContainText('starts private');
  await expect(answer).toContainText('remain accessible after retirement');
  // The answer comes before the Ghostype way and the FAQ.
  const order = await page.locator('main > section').evaluateAll(s => s.map(e => e.id));
  expect(order.indexOf('answer')).toBe(0);
  expect(order.indexOf('answer')).toBeLessThan(order.indexOf('ghostype'));
  expect(order.indexOf('ghostype')).toBeLessThan(order.indexOf('faq'));
});

test('the answer cites OpenAI\'s help centre with the date it was checked', async ({ page }) => {
  await page.goto(PATH);
  const sources = page.locator('#answer .sources');
  await expect(sources.getByRole('link', { name: 'Custom GPT retirement and migration FAQ' })).toHaveAttribute('href', FAQ_SOURCE);
  await expect(sources.locator('time')).toHaveAttribute('datetime', '2026-12-04');
  await expect(sources).toContainText('Checked on December 4, 2026');
});

test('the page names the platform\'s own alternatives: a project, and the creator\'s replacement', async ({ page }) => {
  await page.goto(PATH);
  const answer = page.locator('#answer');
  await expect(answer).toContainText('project');
  await expect(answer).toContainText('Project settings');
  await expect(answer).toContainText('someone else\'s GPT');
});

test('a short FAQ closes the page', async ({ page }) => {
  await page.goto(PATH);
  // As OpenAI's FAQ says it: the creator or a workspace admin migrates a GPT.
  await expect(page.locator('#faq')).toContainText('Only the creator or a workspace admin can.');
  const questions = page.locator('#faq h3');
  expect(await questions.count()).toBeGreaterThanOrEqual(3);
  expect(await questions.count()).toBeLessThanOrEqual(6);
});

test('the page has a canonical address, a title and a description about the retirement', async ({ page }) => {
  await page.goto(PATH);
  await expect(page).toHaveTitle(/Custom GPTs.*Dec(ember)? 11, 2026/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://docs.ghostype.ca${PATH}`);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /Dec(ember)? 11, 2026/);
});

test('every store link names its Carrier and Growth experiment: the page\'s are hub-pages, the converter\'s its own, converter', async ({ page }) => {
  const { carrier, experiment } = ANSWER_PAGES.find(a => a.path === PATH) || {};
  await page.goto(PATH);
  const links = await page.locator('a[href*="chromewebstore.google.com"]').evaluateAll(as => as.map(a => ({ href: a.getAttribute('href') || '', converter: !!a.closest('#converter') })));
  expect(links.filter(l => !l.converter).length).toBeGreaterThan(0);
  expect(links.filter(l => l.converter).length, 'the converter has its own store link').toBe(1);
  for (const { href, converter } of links) {
    const params = new URL(href).searchParams;
    expect(params.get('utm_source'), href).toBe(carrier);
    expect(params.get('utm_campaign'), href).toBe(converter ? 'converter' : experiment);
    if (converter) expect(params.get('utm_content'), href).toBe('converter');
  }
});

// Claims: every statement about Ghostype comes from claims/claims.json, for the store's version.
// asStoreServes() serves the page as scripts/claims.js writes it for a given store version.
test.describe('claims', () => {
  for (const version of ['0.3.3', '0.5.1']) {
    test(`with the store serving ${version}, every statement about Ghostype comes from a claim`, async ({ page }) => {
      await asStoreServes(page, version);
      await page.goto(PATH);
      expect(await ghostypeOutsideClaims(page)).toEqual([]);
      // The Ghostype way and its FAQ answers are there.
      await expect(page.locator('#ghostype')).toContainText('Quickprompt');
      expect(await page.locator('#faq h3').count()).toBeGreaterThanOrEqual(3);
    });
  }

  test('with the store serving 0.3.3, the page makes only ChatGPT claims', async ({ page }) => {
    await asStoreServes(page, '0.3.3');
    await page.goto(PATH);
    await expect(page.locator('#ghostype')).toContainText('ChatGPT');
    await expect(page.locator('#faq')).toContainText('ChatGPT');
    const main = await page.locator('main').innerText();
    const labels = await page.locator('main video').evaluateAll(vs => vs.map(v => v.getAttribute('aria-label')).join(' '));
    for (const site of SUPPORTED_SITES.filter(s => s !== 'ChatGPT')) {
      expect(main).not.toContain(site);
      expect(labels).not.toContain(site);
    }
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
