import { defineConfig } from '@playwright/test';

// The self-tests of the etalon tools. Only the collector's nested run starts a browser, from its
// own config in collector-fixture/, which this run leaves out.
export default defineConfig({
  testDir: '.',
  testIgnore: 'collector-fixture/**',
  outputDir: '../artifacts/tools-results',
  timeout: 180000,
  reporter: [['list']],
});
