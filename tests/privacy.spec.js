// @ts-check
const { test, expect } = require('@playwright/test');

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
