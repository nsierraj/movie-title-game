import { defineConfig, devices } from '@playwright/test'

const port = 4173

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${port}/movie-title-game/`,
    // The device's language picks the first one shown, and most tests start in Spanish.
    locale: 'es-MX',
    // Every test has a new player. Only welcome.spec.ts starts on the welcome screen; the rest have been through it.
    storageState: { cookies: [], origins: [{ origin: `http://localhost:${port}`, localStorage: [{ name: 'ntwic.v1.welcome', value: '1' }] }] },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-webkit', use: { ...devices['iPhone 13'] } },
  ],
  // Step 2: the local API with fresh D1 state each run, then the fixture build pointed at it.
  webServer: [
    {
      command: 'npm run e2e:api',
      url: 'http://localhost:8787/v1/health',
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: { WRANGLER_SEND_METRICS: 'false' },
    },
    {
      command: `npm run build:e2e && npx vite preview --port ${port} --strictPort`,
      url: `http://localhost:${port}/movie-title-game/`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
})
