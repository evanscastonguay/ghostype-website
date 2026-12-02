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

test('the privacy policy describes 0.3.3', async ({ page }) => {
  await page.goto('/privacy.html');
  const policy = page.locator('main.policy');
  await expect(policy.locator('.updated')).toContainText('version 0.3.3');
  await expect(policy.locator('.updated')).toContainText(/Last updated: \w+ \d{1,2}, \d{4}\./);
  await expect(policy).toContainText('Versions before 0.3 saved Quickprompts in Chrome sync; Ghostype 0.3.3 removes that old copy.');
  // {url-content} was removed in 0.3.3: Skill Import from GitHub is the only network request.
  await expect(policy).not.toContainText('url-content');
  await expect(policy).toContainText('Ghostype makes one kind of network request: importing Skills from GitHub.');
});
