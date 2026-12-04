import path from 'node:path';
import { defineConfig } from '@playwright/test';

// A throwaway repository for etalonCollector.spec.ts: the etalons, the results and the collected
// etalons all live under FIXTURE_ROOT.
const root = process.env.FIXTURE_ROOT ?? path.resolve('fixture-root');

export default defineConfig({
  testDir: '.',
  snapshotPathTemplate: `${root}/e2e/playwright/tests/fixture/etalons/{arg}{ext}`,
  outputDir: `${root}/test-results`,
  retries: 1,
  // As the CI runs have it.
  updateSnapshots: 'missing',
  reporter: [[
    '../etalonCollector.ts',
    { outputDir: process.env.FIXTURE_COLLECTED ?? `${root}/collected`, repositoryRoot: root },
  ]],
  expect: {
    toHaveScreenshot: { maxDiffPixels: 0, threshold: 0.1 },
  },
  use: {
    // The container has Google Chrome only, no browser installed by Playwright.
    channel: 'chrome',
    headless: true,
    viewport: { width: 120, height: 60 },
  },
});
