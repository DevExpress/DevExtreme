import { defineConfig } from '@playwright/test';
import baseConfig from './playwright.config';

export default defineConfig(baseConfig, {
  testMatch: 'accessibility.spec.ts',
  retries: 0,
  use: { trace: 'off', screenshot: 'off' },
});
