import { defineConfig } from '@playwright/test';
import baseConfig from './playwright.config';
import { CSP_BASE_URL, CSP_SERVER_PORT } from './utils/visual-tests/playwright/const';

// The base config is spread, not passed as the first of two: given two configs, defineConfig starts
// the servers of both.
export default defineConfig({
  ...baseConfig,
  testMatch: 'csp.spec.ts',
  // A violation must fail the run, not pass on a retry as flaky. The test itself retries a failed load.
  retries: 0,
  // Two loads may take longer than one test of the base config.
  timeout: 120000,
  use: { ...baseConfig.use, baseURL: CSP_BASE_URL },
  webServer: {
    command: `node ./utils/visual-tests/playwright/serve.js ${CSP_SERVER_PORT} --csp`,
    url: `${CSP_BASE_URL}/apps/demos/index.html`,
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});
