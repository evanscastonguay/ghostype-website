// @ts-check
const { defineConfig, devices } = require('@playwright/test');

// SITE_PORT lets two checkouts run their tests at once, each against its own pages.
const port = Number(process.env.SITE_PORT) || 4173;

module.exports = defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: `http://localhost:${port}` },
  // Every test runs at both sizes. Tests that only make sense at one size skip the other.
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } }
  ],
  webServer: {
    command: 'node tests/serve.js',
    url: `http://localhost:${port}`,
    env: { PORT: String(port) },
    reuseExistingServer: !process.env.CI
  }
});
