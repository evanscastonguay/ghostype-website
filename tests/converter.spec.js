// @ts-check
// The Custom GPT converter on /custom-gpts-retiring (ghostype-chrome #152): a GPT's name, optional
// description and instructions become a Skill (a SKILL.md in the Agent Skills format) that
// Ghostype's Import from a file accepts, a suggested Trigger and the Quickprompt text. It runs only
// in the visitor's browser: nothing is sent anywhere.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const converter = require('../assets/converter');
const { offline } = require('./helpers');

const PATH = '/custom-gpts-retiring';

/**
 * The sample GPT, pasted as a creator would (Windows line ends, spaces around). Its Skill is the
 * fixture tests/fixtures/converter/SKILL.md, a byte-for-byte copy of ghostype-chrome's
 * tests/e2e/fixtures/converter/SKILL.md, which the extension's e2e test imports through Import
 * from a file. Change both copies together.
 */
const SAMPLE = {
  name: '  Plain English Editor ',
  description: 'Rewrites any text in plain English: short sentences,\neveryday words, same meaning.',
  instructions: '\r\nYou are an editor who rewrites text in plain English.\r\n\r\n- Keep the meaning and the facts.\r\n- Use short sentences and everyday words.\r\n- Answer with the rewritten text only.\r\n\r\n'
};
const FIXTURE = fs.readFileSync(path.join(__dirname, 'fixtures/converter/SKILL.md'), 'utf8');
const QUICKPROMPT = 'You are an editor who rewrites text in plain English.\n\n- Keep the meaning and the facts.\n- Use short sentences and everyday words.\n- Answer with the rewritten text only.';

test.describe('the conversion', () => {
  test('the sample GPT becomes the Skill the extension\'s test imports, byte for byte', () => {
    const result = converter.convert(SAMPLE);
    expect(result.errors).toEqual([]);
    expect(result.skill).toBe(FIXTURE);
    expect(result.fileName).toBe('SKILL.md');
  });

  test('without a description, the Skill says which GPT it came from', () => {
    const { skill, description } = converter.convert({ name: 'Editor', instructions: 'Edit.' });
    expect(description).toBe('The instructions of the custom GPT “Editor”.');
    expect(skill).toBe('---\nname: editor\ndescription: "The instructions of the custom GPT “Editor”."\n---\nEdit.');
  });

  test('the Trigger is the Skill\'s name: a–z, digits and hyphens, at most 64 characters', () => {
    expect(converter.convert({ name: 'Éditeur: Français 2.0!', instructions: 'x' }).trigger).toBe('/editeur-francais-2-0');
    expect(converter.convert({ name: '日本語', instructions: 'x' }).trigger).toBe('/custom-gpt');
    expect(converter.convert({ name: 'a'.repeat(70), instructions: 'x' }).name).toBe('a'.repeat(64));
  });

  test('a description with quotes, a colon or a line break stays one safe line in the Skill', () => {
    const { skill } = converter.convert({ name: 'Q', description: 'Say "hi":\nthen go', instructions: 'x' });
    expect(skill.split('\n')[2]).toBe('description: "Say \\"hi\\": then go"');
  });

  test('empty or over-long input is rejected with a clear message', () => {
    expect(converter.convert({ name: ' ', instructions: '\n' }).errors).toEqual(['Paste your GPT\'s name.', 'Paste your GPT\'s instructions.']);
    expect(converter.convert({ name: 'n'.repeat(101), instructions: 'x' }).errors).toEqual(['The name is too long: at most 100 characters.']);
    expect(converter.convert({ name: 'n', description: 'd'.repeat(1025), instructions: 'x' }).errors).toEqual(['The description is too long: at most 1,024 characters, a Skill\'s limit.']);
    expect(converter.convert({ name: 'n', instructions: 'i'.repeat(8001) }).errors).toEqual(['The instructions are too long: at most 8,000 characters, a GPT\'s own limit.']);
    // At the limits, it converts.
    expect(converter.convert({ name: 'n'.repeat(100), description: 'd'.repeat(1024), instructions: 'i'.repeat(8000) }).errors).toEqual([]);
  });
});

/** Fills the converter with a GPT and makes its Skill. */
async function convertOnPage(page, { name = '', description = '', instructions = '' }) {
  const form = page.locator('#converter form');
  await form.getByLabel('Name').fill(name);
  await form.getByLabel('What it does (optional)').fill(description);
  await form.getByLabel('Instructions').fill(instructions);
  await form.getByRole('button', { name: 'Make the Skill' }).click();
}

test.describe('on the page', () => {
  test('a GPT\'s name and instructions give a Skill to download, a Trigger and the Quickprompt text', async ({ page }) => {
    await page.goto(PATH);
    await convertOnPage(page, SAMPLE);
    const out = page.locator('#converter .converter-result');
    await expect(out).toBeVisible();
    await expect(out.locator('.converter-trigger')).toHaveText('/plain-english-editor');
    await expect(out.getByLabel('Quickprompt text')).toHaveValue(QUICKPROMPT);
    const [download] = await Promise.all([page.waitForEvent('download'), out.getByRole('button', { name: 'Download the Skill' }).click()]);
    expect(download.suggestedFilename()).toBe('SKILL.md');
    expect(fs.readFileSync(await download.path(), 'utf8')).toBe(FIXTURE);
  });

  test('the Copy button puts the Quickprompt text on the clipboard', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(PATH);
    await convertOnPage(page, SAMPLE);
    await page.locator('#converter').getByRole('button', { name: 'Copy the text' }).click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(QUICKPROMPT);
    await expect(page.locator('#converter').getByRole('button', { name: 'Copied' })).toBeVisible();
  });

  test('empty or over-long input shows a clear message and no Skill', async ({ page }) => {
    await page.goto(PATH);
    const converterEl = page.locator('#converter');
    await convertOnPage(page, { name: '', instructions: '' });
    await expect(converterEl.getByRole('alert')).toHaveText('Paste your GPT\'s name. Paste your GPT\'s instructions.');
    await expect(converterEl.locator('.converter-result')).toBeHidden();
    await convertOnPage(page, { name: 'Editor', instructions: 'i'.repeat(8001) });
    await expect(converterEl.getByRole('alert')).toHaveText('The instructions are too long: at most 8,000 characters, a GPT\'s own limit.');
    await expect(converterEl.locator('.converter-result')).toBeHidden();
    // Fixing the input clears the message and shows the Skill.
    await convertOnPage(page, SAMPLE);
    await expect(converterEl.getByRole('alert')).toBeHidden();
    await expect(converterEl.locator('.converter-result')).toBeVisible();
  });

  test('converting, downloading and copying send nothing anywhere', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const hosts = await offline(page);
    await page.goto(PATH);
    await page.waitForLoadState('networkidle');
    // From here on, the only requests may be the page's own pictures and loops (they play when
    // scrolled into view) and the download's Blob, made in the page: no fetch, form post or beacon.
    const sent = [];
    page.on('request', request => {
      const url = request.url();
      if (url.startsWith('blob:')) return;
      if (!['image', 'media'].includes(request.resourceType()) || new URL(url).hostname !== 'localhost') sent.push(`${request.method()} ${request.resourceType()} ${url}`);
    });
    const before = hosts.length;
    await convertOnPage(page, SAMPLE);
    const out = page.locator('#converter .converter-result');
    await Promise.all([page.waitForEvent('download'), out.getByRole('button', { name: 'Download the Skill' }).click()]);
    await out.getByRole('button', { name: 'Copy the text' }).click();
    await page.waitForTimeout(300);
    expect(sent).toEqual([]);
    expect(hosts.slice(before).filter(h => h !== 'localhost')).toEqual([]);
  });

  test('the converter has a link target for posts: /custom-gpts-retiring#converter', async ({ page }) => {
    await page.goto(`${PATH}#converter`);
    await expect(page.locator('#converter form')).toBeInViewport();
  });
});
