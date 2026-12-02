require('./karma.common.test.shim');

const testing = require('@angular/core/testing');
const browser = require('@angular/platform-browser-dynamic/testing');

const { ZoneChangeDetectionTestingModule } = require('./karma.common.test.shim');

testing.TestBed.initTestEnvironment(
  [browser.BrowserDynamicTestingModule, ZoneChangeDetectionTestingModule],
  browser.platformBrowserDynamicTesting(),
);

const context = require.context('./tests/dist', true, /^.\/(?!.*\/(ssr-components|hydration)\.spec\.js$).*\.spec\.js$/);
context.keys().map(context);
__karma__.start();
