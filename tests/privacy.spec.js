// @ts-check
const { test, expect } = require('@playwright/test');
const { asStoreServes } = require('./helpers');

test('the privacy policy keeps its content', async ({ page }) => {
  await page.goto('/privacy.html');
  const policy = page.locator('main.policy');
  await expect(policy.locator('h1')).toHaveText('Privacy Policy');
  await expect(policy.locator('h2')).toHaveText([
    'Data stored by the extension', 'Website access', 'Clipboard', 'Network requests',
    'Permissions', 'This website', 'Sharing', 'Children', 'Changes', 'Contact'
  ]);
  // The extension's own promise is unchanged.
  await expect(policy).toContainText('It has no user accounts, no analytics, no tracking and no advertising, and the developer receives no data from it.');
  await expect(policy).toContainText('Nothing is ever sent to the developer.');
});

test('the privacy policy names the extension as the store lists it, and no version number that would go stale', async ({ page }) => {
  for (const [version, name] of [['0.3.3', 'Ghostype: QuickPrompts for ChatGPT'], ['0.5.1', 'Ghostype: Prompt Shortcuts for ChatGPT, Claude, Gemini & Grok']]) {
    await page.unrouteAll();
    await asStoreServes(page, version);
    await page.goto('/privacy.html');
    const updated = page.locator('main.policy .updated');
    await expect(updated, version).toContainText(name);
    await expect(updated, version).not.toContainText(/version \d/);
  }
});

test('the privacy policy says exactly what the website counts', async ({ page }) => {
  await page.goto('/privacy.html');
  const website = page.locator('#this-website');
  await expect(website.locator('h2')).toHaveText('This website');
  for (const said of [
    /GoatCounter/, /not the extension/, /each page visit/, /each click on a Chrome Web Store link/,
    /the page's address/, /the address of the page you came from/, /screen size/,
    /browser and operating system/, /language/, /country/,
    /no cookies/, /no local storage/, /IP address is not stored/, /no personal data/, /no consent banner/
  ]) await expect(website).toContainText(said);
  await expect(website.getByRole('link', { name: "GoatCounter's privacy policy" }))
    .toHaveAttribute('href', 'https://www.goatcounter.com/help/privacy');
});
