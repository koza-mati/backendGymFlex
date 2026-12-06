// @ts-check
const { defineConfig, devices } = require('@playwright/test')

// Testy zmieniają dane (zakupy, zapisy, obecności), więc idą po kolei, na osobnej bazie
// ze świeżymi danymi demo – instrukcja w README, sekcja "Testy e2e".
module.exports = defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:8082',
    locale: 'pl-PL',
    timezoneId: 'Europe/Warsaw',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // można wskazać już zainstalowane Chromium zamiast pobierać je przez `npx playwright install`
        launchOptions: process.env.E2E_CHROMIUM_PATH ? { executablePath: process.env.E2E_CHROMIUM_PATH } : {},
      },
    },
  ],
})
