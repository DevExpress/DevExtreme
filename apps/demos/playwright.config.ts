import { defineConfig } from '@playwright/test';
import { isMaterial } from './utils/visual-tests/helpers/theme-utils';
import {
  BASE_URL, SERVER_PORT, THEME, VIEWPORT,
} from './utils/visual-tests/playwright/const';

// Dates are shown and mock data is built in the time zone of the machine, so it is pinned to the
// zone of the CI agent, for the page (timezoneId) and for the mocks.
const TIMEZONE = 'UTC';

process.env.TZ = TIMEZONE;

// The CI agent and the container draw the same pixels and are judged exactly. A run on the host is
// lenient: another OS rasterises text differently, so its comparison proves nothing anyway.
const rendersLikeCI = !!process.env.CI || !!process.env.DX_CONTAINER;

const screenshotBudget = rendersLikeCI
  ? { maxDiffPixels: 0, threshold: 0 }
  : { maxDiffPixelRatio: 0.05, threshold: 0.2 };

// The flags pin the rendering pipeline so screenshots stay comparable between runs.
const chromeArgs = [
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--disable-gpu',
  '--disable-partial-raster',
  '--disable-skia-runtime-opts',
  '--run-all-compositor-stages-before-draw',
  '--disable-new-content-rendering-timeout',
  '--disable-threaded-animation',
  '--disable-threaded-scrolling',
  '--disable-checker-imaging',
  '--disable-image-animation-resync',
  '--use-gl=swiftshader',
  // No --disable-features here: Chrome keeps only the last one, and Playwright's own
  // list, which already has PaintHolding, would be lost.
  '--js-flags=--random-seed=2147483647',
];

// Material keeps font hinting and subpixel positioning: its text is unstable without them.
if (!isMaterial(THEME)) {
  chromeArgs.push('--font-render-hinting=none', '--disable-font-subpixel-positioning');
}

export default defineConfig({
  testDir: './testing',
  testMatch: ['common.spec.ts', 'widgets/**/*.spec.ts'],
  // The etalons lie next to the test: testing/etalons for the demo pages, testing/widgets/<widget>/etalons for the widget tests.
  snapshotPathTemplate: '{testDir}/{testFileDir}/etalons/{arg}{ext}',
  outputDir: './testing/artifacts/playwright/test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Playwright's default fails a test that writes a missing etalon and skips its retry, so the
  // collector could not take the test's changed etalons in the same run. The job still fails on
  // the new etalon.
  updateSnapshots: process.env.CI ? 'missing' : undefined,
  workers: process.env.CONCURRENCY ? Number(process.env.CONCURRENCY) : undefined,
  reporter: process.env.CI
    ? [
      ['list'],
      ['blob', { outputDir: './testing/artifacts/playwright/blob-report' }],
      // Before the flaky reporter: its annotations share the step's limit of 10 warnings.
      ['../../tools/playwright/etalonCollector.ts', {
        outputDir: './testing/artifacts/playwright/collected-etalons',
        repositoryRoot: '../..',
      }],
      ['../../tools/playwright/flakyReporter.ts', {
        outputFile: './testing/artifacts/playwright/flaky-report.json',
        defaultTheme: THEME,
      }],
    ]
    : [['list']],
  timeout: 60000,
  expect: {
    timeout: 5000,
    toHaveScreenshot: screenshotBudget,
  },
  use: {
    baseURL: BASE_URL,
    timezoneId: TIMEZONE,
    channel: 'chrome',
    headless: true,
    viewport: VIEWPORT,
    launchOptions: {
      args: chromeArgs,
      // Playwright hides scrollbars in headless by default, which changes the page layout.
      ignoreDefaultArgs: ['--hide-scrollbars'],
    },
    trace: { mode: 'retain-on-failure', snapshots: false },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `node ./utils/visual-tests/playwright/serve.js ${SERVER_PORT}`,
    url: `${BASE_URL}/apps/demos/index.html`,
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
