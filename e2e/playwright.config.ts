import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  // one worker per app of compose.yaml: each works on stores of its own, and
  // runs its tests one at a time (see the baseURL fixture)
  workers: 4,
  fullyParallel: true,
  reporter: 'list',
  // the site follows the language of the browser, and the tests read English
  use: { locale: 'en-US' },
  // kept inside the container: nothing is written into the mounted source
  outputDir: '/tmp/playwright-results',
})
