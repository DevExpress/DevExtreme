import { defineConfig } from '@playwright/test';
import type { TestOptions } from './fixtures';
import {
  DEFAULT_BROWSER_SIZE, DEFAULT_THEME, readEnv, SERVER_PORT, TEST_PAGE_URL,
} from './helpers/const';

const baseURL = `http://localhost:${SERVER_PORT}`;
const [width, height] = DEFAULT_BROWSER_SIZE;

const timezone = readEnv(process.env.TIMEZONE, 'GMT');

// runner.mjs gives every run of a job with several themes or timezones a report folder of its own.
const reportsDir = readEnv(process.env.DX_REPORTS_DIR, './artifacts');

process.env.TZ = timezone;

// The budget follows the renderer, not the job: the agent and the local container draw the same
// pixels, so both are judged strictly — including the UI mode, where an etalon gets rewritten by
// hand and a lenient budget would let CI-breaking drift through. A host run stays lenient because
// its comparison is not trustworthy in the first place: another OS rasterizes text differently.
const rendersLikeCI = !!process.env.CI || !!process.env.DX_CONTAINER;

const screenshotBudget = rendersLikeCI
  ? { maxDiffPixels: 0, threshold: 0.1 }
  : { maxDiffPixelRatio: 0.05, threshold: 0.2 };

export default defineConfig<TestOptions>({
  testDir: './tests',
  snapshotPathTemplate: '{testDir}/{testFileDir}/etalons/{arg}{ext}',
  outputDir: './artifacts/test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  // Playwright's default fails a test that writes a missing etalon and skips its retry, so the
  // collector could not take the test's changed etalons in the same run. The job still fails on
  // the new etalon.
  updateSnapshots: process.env.CI ? 'missing' : undefined,
  workers: process.env.CI ? 8 : 4,
  reporter: process.env.CI
    ? [
      ['list'],
      ['blob', { outputDir: `${reportsDir}/blob-report` }],
      // Before the flaky reporter: its annotations share the step's limit of 10 warnings.
      ['../../tools/playwright/etalonCollector.ts', { outputDir: `${reportsDir}/collected-etalons`, repositoryRoot: '../..' }],
      ['../../tools/playwright/flakyReporter.ts', { outputFile: `${reportsDir}/flaky-report.json`, defaultTheme: DEFAULT_THEME }],
    ]
    : [['list']],
  timeout: 60000,
  expect: {
    timeout: 5000,
    toHaveScreenshot: screenshotBudget,
  },
  use: {
    theme: readEnv(process.env.THEME, DEFAULT_THEME),
    // The TestCafe run changes the machine timezone on the CI agent; the browser context
    // takes it per run instead, so the same agent can serve any timezone job.
    timezoneId: timezone,
    baseURL,
    channel: 'chrome',
    headless: true,
    viewport: { width, height },
    launchOptions: {
      // The same flags the TestCafe runner passes as the "chrome:devextreme-shr2" alias:
      // they pin the rendering pipeline so screenshots stay comparable between runs.
      args: [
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
        '--disable-features=PaintHolding',
        '--js-flags=--random-seed=2147483647',
        '--font-render-hinting=none',
        '--disable-font-subpixel-positioning',
      ],
      // Playwright hides scrollbars in headless by default, which changes the page layout.
      ignoreDefaultArgs: ['--hide-scrollbars'],
    },
    trace: { mode: 'retain-on-failure', snapshots: false },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `node ./serve.mjs --port=${SERVER_PORT}`,
    url: `${baseURL}${TEST_PAGE_URL}`,
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
