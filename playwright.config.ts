import { defineConfig, devices } from '@playwright/test'

// Optional: PLAYWRIGHT_BASE_URL tests an already running or deployed site (no dev server is started),
// PLAYWRIGHT_CHANNEL uses an installed browser such as `chrome` or `msedge`.
const externalUrl = process.env.PLAYWRIGHT_BASE_URL
const channel = process.env.PLAYWRIGHT_CHANNEL

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: externalUrl || 'http://localhost:5173' },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1920, height: 1080 },
        ...(channel ? { channel } : {}),
      },
    },
  ],
  webServer: externalUrl
    ? undefined
    : {
        command: 'npm run dev',
        url: 'http://localhost:5173',
        reuseExistingServer: true,
      },
})
