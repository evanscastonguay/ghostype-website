// @ts-check
const { test, expect } = require('@playwright/test');

test('the privacy policy keeps its content', async ({ page }) => {
  await page.goto('/privacy.html');
  const policy = page.locator('main.policy');
  await expect(policy.locator('h1')).toHaveText('Privacy Policy');
  await expect(policy.locator('h2')).toHaveText([
    'Data stored by the extension', 'Website access', 'Clipboard', 'Network requests',
    'Permissions', 'Sharing', 'Children', 'Changes', 'Contact'
  ]);
});
