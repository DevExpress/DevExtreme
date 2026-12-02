import { defineConfig } from '@playwright/test';
import baseConfig from './playwright.config';

export default defineConfig(baseConfig, {
  testMatch: 'csp.spec.ts',
  // A violation must fail the run, not pass on a retry as flaky. The test itself retries a failed load.
  retries: 0,
  // Two loads may take longer than one test of the base config.
  timeout: 120000,
});
