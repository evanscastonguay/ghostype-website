// @ts-check
// "Save prompts in AI chats": a hub and one answer page per chat (ghostype-chrome #153). Each page
// answers first with the chat's own options, from its maker's help pages with the date checked,
// then shows the Ghostype way from the claims list, then a short FAQ. README, "Answer pages".
const { test, expect } = require('@playwright/test');
const { SUPPORTED_SITES, ANSWER_PAGES, asStoreServes, ghostypeOutsideClaims } = require('./helpers');
const claims = require('../scripts/claims');
const live = require('../scripts/live-from');

/** The day every "Save prompts" page is live (live-from.json): tests that follow links see the site as it is then. */
const ALL_LIVE = live.loadSchedule().map(p => p.from).sort().at(-1);

const HUB = '/save-prompts';
const CHECKED = { datetime: '2026-12-04', text: 'Checked on December 4, 2026' };

/**
 * Each page: its headline, what its answer must say (from the sources), the sources it cites, and
 * the store version from which it shows the Ghostype way (a chat Ghostype supports only from 0.4.0
 * gets no Ghostype way while the store serves 0.3.3).
 */
const PAGES = [
  {
    path: HUB,
    h1: 'How to save prompts in AI chats',
    title: /Save prompts in AI chats/,
    answer: ['Instructions for Claude', 'Project instructions', 'skills', 'Instructions for Gemini', 'Gems', 'Custom instructions', 'Dec 11, 2026', 'Dec 17, 2026'],
    sources: [
      ['Understanding Claude\'s personalization features', 'https://support.claude.com/en/articles/10185728-understanding-claude-s-personalization-features'],
      ['Create & manage skills for Gemini Apps', 'https://support.google.com/gemini/answer/17094296'],
      ['ChatGPT Custom Instructions', 'https://help.openai.com/en/articles/8096356-chatgpt-custom-instructions']
    ],
    wayFrom: '0.3.3'
  },
  {
    path: '/save-prompts-claude',
    h1: 'How to save prompts in Claude',
    title: /Save prompts in Claude/,
    answer: ['Instructions for Claude', 'Your Claude', 'Set project instructions', 'five projects', 'Customize', 'Code execution and file creation', 'SKILL.md', 'in the background'],
    sources: [
      ['Understanding Claude\'s personalization features', 'https://support.claude.com/en/articles/10185728-understanding-claude-s-personalization-features'],
      ['How can I create and manage projects?', 'https://support.claude.com/en/articles/9519177-how-can-i-create-and-manage-projects'],
      ['What are skills?', 'https://support.claude.com/en/articles/12512176-what-are-skills'],
      ['Use skills in Claude', 'https://support.claude.com/en/articles/12512180-use-skills-in-claude']
    ],
    site: 'Claude',
    wayFrom: '0.4.0'
  },
  {
    path: '/save-prompts-gemini',
    h1: 'How to save prompts in Gemini',
    title: /Save prompts in Gemini/,
    answer: ['Instructions for Gemini', 'Personal Intelligence', 'personal Google Account', 'Customize', 'SKILL.md', '18 or over', 'read-only', 'Dec 17, 2026', 'automatically', 'no sooner than March 1, 2027', 'no sooner than June 1, 2027'],
    sources: [
      ['Manage what Gemini remembers about you and customize responses', 'https://support.google.com/gemini/answer/16598625'],
      ['Create & manage skills for Gemini Apps', 'https://support.google.com/gemini/answer/17094296'],
      ['About the transition from Gems to skills', 'https://support.google.com/gemini/answer/18560919'],
      ['Introducing skills in the Gemini app and Workspace, plus what\'s next for Gems', 'https://workspaceupdates.googleblog.com/2026/09/skills-gemini-app-workspace.html']
    ],
    site: 'Gemini',
    wayFrom: '0.4.0'
  },
  {
    path: '/save-prompts-chatgpt',
    h1: 'How to save prompts in ChatGPT',
    title: /Save prompts in ChatGPT/,
    answer: ['Custom instructions', 'Personalization', '1,500', '5,000', 'Instructions', 'override', 'Business, Enterprise, Healthcare and Edu', 'Dec 11, 2026', 'in the background'],
    sources: [
      ['ChatGPT Custom Instructions', 'https://help.openai.com/en/articles/8096356-chatgpt-custom-instructions'],
      ['Projects in ChatGPT', 'https://help.openai.com/en/articles/10169521-projects-in-chatgpt'],
      ['Skills in ChatGPT', 'https://help.openai.com/en/articles/20001066-skills-in-chatgpt'],
      ['Custom GPT retirement and migration FAQ', 'https://help.openai.com/en/articles/20001519-custom-gpt-retirement-and-migration-faq']
    ],
    site: 'ChatGPT',
    wayFrom: '0.3.3'
  }
];

for (const p of PAGES) {
  test.describe(p.path, () => {
    test('the page answers first, from the chat\'s own help pages', async ({ page }) => {
      await asStoreServes(page, '0.5.1');
      await page.goto(p.path);
      await expect(page.locator('h1')).toHaveText(p.h1);
      const answer = page.locator('#answer');
      for (const fact of p.answer) await expect(answer).toContainText(fact);
      // The answer comes before the Ghostype way and the FAQ.
      const order = await page.locator('main > section').evaluateAll(s => s.map(e => e.id));
      expect(order).toEqual(['answer', 'ghostype', 'faq']);
    });

    test('the answer cites each source with the date it was checked', async ({ page }) => {
      await page.goto(p.path);
      const sources = page.locator('#answer .sources');
      for (const [name, href] of p.sources) {
        await expect(sources.getByRole('link', { name, exact: true })).toHaveAttribute('href', href);
      }
      await expect(sources.locator('time')).toHaveAttribute('datetime', CHECKED.datetime);
      await expect(sources).toContainText(CHECKED.text);
    });

    test('a short FAQ closes the page, whatever version the store serves', async ({ page }) => {
      for (const version of ['0.3.3', '0.5.1']) {
        await page.unrouteAll();
        await asStoreServes(page, version);
        await page.goto(p.path);
        const questions = await page.locator('#faq h3').count();
        expect(questions, version).toBeGreaterThanOrEqual(3);
        expect(questions, version).toBeLessThanOrEqual(6);
      }
    });

    test('the page has a canonical address, a title and a description', async ({ page }) => {
      await page.goto(p.path);
      await expect(page).toHaveTitle(p.title);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://docs.ghostype.ca${p.path}`);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{80,}/);
    });

    test('the page is an answer page: its store links are tagged and it is in the sitemap from its live-from day', async () => {
      expect(ANSWER_PAGES.find(a => a.path === p.path)).toEqual({ path: p.path, carrier: p.path.slice(1), experiment: 'hub-pages' });
      const schedule = live.loadSchedule();
      const { from } = schedule.find(s => s.page === p.path.slice(1)) || {};
      expect(from, 'a new page has its day in live-from.json').toBeTruthy();
      expect(live.sitemap(from, schedule)).toContain(`<loc>https://docs.ghostype.ca${p.path}</loc>`);
    });

    if (p.path !== HUB) {
      test('the page links back to the hub, once the hub is live', async ({ page }) => {
        await asStoreServes(page, claims.storeVersion().version, { today: ALL_LIVE });
        await page.goto(p.path);
        await expect(page.locator('main a[href="save-prompts"]').first()).toBeVisible();
      });
    }

    // Claims: every statement about Ghostype comes from claims/claims.json, for the store's version.
    test.describe('claims', () => {
      for (const version of ['0.3.3', '0.5.1']) {
        test(`with the store serving ${version}, every statement about Ghostype comes from a claim`, async ({ page }) => {
          await asStoreServes(page, version);
          await page.goto(p.path);
          expect(await ghostypeOutsideClaims(page)).toEqual([]);
        });
      }

      test('with the store serving 0.3.3, the page claims Ghostype works only in ChatGPT', async ({ page }) => {
        await asStoreServes(page, '0.3.3');
        await page.goto(p.path);
        if (p.wayFrom !== '0.3.3') {
          // Ghostype doesn't work in this chat yet: no Ghostype way, and no install button in the page.
          await expect(page.locator('#ghostype')).toHaveCount(0);
          await expect(page.locator('main').getByRole('link', { name: 'Add to Chrome', includeHidden: true })).toHaveCount(0);
        } else {
          await expect(page.locator('#ghostype')).toContainText('ChatGPT');
        }
        // What the page says about Ghostype names no other chat.
        const aboutGhostype = await page.locator('#ghostype, #faq > .wrap > .faq-list > div:has-text("Ghostype")').allInnerTexts();
        expect(aboutGhostype.join(' ')).toContain('ChatGPT');
        for (const site of SUPPORTED_SITES.filter(s => s !== 'ChatGPT')) expect(aboutGhostype.join(' ')).not.toContain(site);
      });

      test('with the store serving 0.5.1, the Ghostype way names all four Supported sites', async ({ page }) => {
        await asStoreServes(page, '0.5.1');
        await page.goto(p.path);
        const way = page.locator('#ghostype');
        await expect(way).toContainText('Quickprompt');
        await expect(way.getByRole('link', { name: 'Add to Chrome', includeHidden: true })).toHaveCount(1);
        for (const site of SUPPORTED_SITES) {
          await expect(way).toContainText(site);
          await expect(way.locator('video')).toHaveAttribute('aria-label', new RegExp(site));
        }
        // The way starts with this chat, when the page is about one.
        if (p.site) await expect(way.locator('h2')).toContainText(p.site);
      });

      test('the published page carries the claims for the version the store serves', async ({ page }) => {
        const served = await (await page.request.get(p.path)).text();
        expect(served).toBe(claims.render(served, claims.storeVersion().version));
      });
    });
  });
}

test.describe('the hub', () => {
  test('links to each chat\'s page, the retirement page and its converter, once they are live', async ({ page }) => {
    await asStoreServes(page, claims.storeVersion().version, { today: ALL_LIVE });
    await page.goto(HUB);
    const answer = page.locator('#answer');
    const pages = PAGES.filter(p => p.path !== HUB);
    for (const p of pages) await expect(answer.locator(`a[href="${p.path.slice(1)}"]`).first()).toBeVisible();
    await expect(answer.locator('a[href="custom-gpts-retiring"]').first()).toBeVisible();
    await expect(answer.locator('a[href="custom-gpts-retiring#converter"]').first()).toBeVisible();
  });

  test('links to the Gems page and each chat\'s page only once they are live', async ({ page }) => {
    const schedule = live.loadSchedule();
    for (const day of ['2026-12-08', '2026-12-14', ALL_LIVE]) {
      await page.unrouteAll();
      await asStoreServes(page, claims.storeVersion().version, { today: day });
      await page.goto(HUB);
      for (const target of ['gems-moving-to-skills', 'save-prompts-claude', 'save-prompts-gemini', 'save-prompts-chatgpt']) {
        await expect(page.locator(`#answer a[href="${target}"]`), `${target} on ${day}`).toHaveCount(live.isLive(target, day, schedule) ? 1 : 0);
      }
    }
  });
});
