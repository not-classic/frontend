import { defineConfig, devices } from '@playwright/test'

/**
 * Tests de bout en bout sur le BUILD de production (npm run build, puis npm run test:e2e). L'API est simulée : les tests
 * sont rapides et ne dépendent d'aucun service. Avec BASE_URL, ils visent un site déjà en ligne (fichier live.spec.ts).
 */
const live = process.env.BASE_URL

export default defineConfig({
  testDir: 'e2e',
  testMatch: live ? 'live.spec.ts' : 'site.spec.ts',
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: live ?? 'http://localhost:4173',
    locale: 'fr-FR',
    trace: 'retain-on-failure',
    channel: process.env.PLAYWRIGHT_CHANNEL,
  },
  projects: live
    ? [{ name: 'live', use: devices['Desktop Chrome'] }]
    : [
        { name: 'ordinateur', use: devices['Desktop Chrome'] },
        { name: 'mobile', use: devices['Pixel 7'] },
      ],
  webServer: live ? undefined : { command: 'npm run preview -- --port 4173 --strictPort', port: 4173, reuseExistingServer: false },
})
