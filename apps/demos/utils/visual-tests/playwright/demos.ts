import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { glob } from 'glob';
import type { Page } from '@playwright/test';
import {
  globalReadFrom,
  settings,
  shouldRunTestAtIndex,
  shouldRunTestExplicitly,
  updateConfig,
} from '../matrix-test-core';
import { getTestGlobalsScriptPath } from '../test-globals-bundle';
import { mockApi } from './api-mocks';
import { BASE_URL, THEME } from './const';
import {
  addStyles,
  getVendorVizWidgets,
  openDemo,
  prepareDemoPage,
  runTestCode,
  trackPageActivity,
} from './demo-page';

type DemoSteps = (page: Page) => Promise<void>;

export interface Demo {
  widgetName: string;
  demoName: string;
  testName: string;
  pageURL: string;
  clientScript: string | null;
  testCode: string | null;
  testStyles: string | null;
  stepsPath: string;
  testGlobals: string | null;
  vendorVizWidgets: ReturnType<typeof getVendorVizWidgets>;
}

const DEMOS_ROOT = join(__dirname, '..', '..', '..');

// Demos are selected by name with --grep, so the command line holds no demo masks.
updateConfig({ verbose: false });

const demoPaths = glob.sync('Demos/*/*', { cwd: DEMOS_ROOT }).sort();

// Every demo of the framework, and whether its visualtestrc.json leaves it out of the screenshot tests.
function listDemos(framework: string): { demo: Demo; ignored: boolean }[] {
  // The widgets test-code.js reaches through window.DevExpress; the React and Vue bundles expose them only with this script.
  const testGlobalsPath = getTestGlobalsScriptPath(framework);
  const testGlobals = testGlobalsPath ? readFileSync(testGlobalsPath, 'utf8') : null;
  const vendorVizWidgets = getVendorVizWidgets(framework);

  return demoPaths.flatMap((demoPath, index) => {
    const demoDir = join(DEMOS_ROOT, demoPath);

    if (!shouldRunTestAtIndex(index + 1) || !existsSync(join(demoDir, framework))) { return []; }

    const [, widgetName, demoName] = demoPath.split(/[/\\]/);
    const pageURL = `${BASE_URL}/apps/demos/Demos/${widgetName}/${demoName}/${framework}/`;
    const testSettings = globalReadFrom(demoDir, 'visualtestrc.json', (x) => JSON.parse(x));
    let ignored = false;

    if (process.env.CI && !['all', 'ignore'].includes(process.env.DISABLE_DEMO_TEST_SETTINGS)) {
      const mergedTestSettings = { ...testSettings, ...testSettings?.[framework.toLowerCase()] };

      ignored = !!mergedTestSettings.ignore;
    }

    if (settings.explicitTests && !shouldRunTestExplicitly(pageURL)) { return []; }

    return [{
      ignored,
      demo: {
        widgetName,
        demoName,
        testName: `${widgetName}-${demoName}`,
        pageURL,
        clientScript: globalReadFrom(demoDir, 'client-script.js', null),
        testCode: globalReadFrom(demoDir, 'test-code.js', null),
        testStyles: globalReadFrom(demoDir, 'test-styles.css', null),
        stepsPath: join(demoDir, 'playwright-test-code.js'),
        testGlobals,
        vendorVizWidgets,
      },
    }];
  });
}

export function getDemos(framework: string): Demo[] {
  return listDemos(framework).filter(({ ignored }) => !ignored).map(({ demo }) => demo);
}

// The demos the screenshot tests leave out on CI by their visualtestrc.json.
export function getIgnoredDemos(framework: string): Demo[] {
  return listDemos(framework).filter(({ ignored }) => ignored).map(({ demo }) => demo);
}

// With csp, the page is loaded under the policy of csp-policy.js.
export async function loadDemo(page: Page, demo: Demo, csp = false): Promise<string[]> {
  const pageErrors: string[] = [];

  page.on('pageerror', (error) => pageErrors.push(error.stack ?? error.message));

  const waitForIdle = trackPageActivity(page);

  await mockApi(page);
  const nonce = await prepareDemoPage(
    page,
    demo.pageURL,
    THEME,
    demo.clientScript,
    demo.testGlobals,
    demo.vendorVizWidgets,
    csp,
  );
  await openDemo(page, demo.pageURL, waitForIdle);

  // Not page.addStyleTag: it cannot give the style the nonce the policy asks for.
  if (demo.testStyles) {
    await page.evaluate(`(${addStyles.toString()})(${JSON.stringify(demo.testStyles)}, 'append', ${JSON.stringify(nonce)});`);
  }

  if (demo.testCode) {
    await runTestCode(page, demo.testCode);
  }

  if (existsSync(demo.stepsPath)) {
    // eslint-disable-next-line import/no-dynamic-require, @typescript-eslint/no-require-imports
    const { default: steps } = require(demo.stepsPath) as { default: DemoSteps };

    await steps(page);
  }

  await waitForIdle();

  return pageErrors;
}
