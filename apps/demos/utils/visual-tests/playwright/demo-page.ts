import { randomBytes } from 'crypto';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import type {
  APIResponse, Page, Request, Route,
} from '@playwright/test';
import { applyTheme } from '../matrix-test-core';
import { buildCspHeader, parseDemoPath } from './csp-policy';

interface ConsoleMessage {
  level: 'error' | 'warn';
  text: string;
}

interface WidgetClass {
  defaultOptions: (rule: { options: Record<string, unknown> }) => void;
}

declare global {
  interface Window {
    DevExpress?: {
      ui?: { themes: { current: () => string } };
      viz?: Record<string, WidgetClass | undefined>;
    };
    demoConsoleMessages: ConsoleMessage[];
    demoSettled: () => Promise<void>;
    dxTestDisableVizAnimation: (widget: WidgetClass | undefined, name: string) => void;
  }
}

const INJECT_DIR = join(__dirname, '..', 'inject');

const MOCKDATE_SOURCE = readFileSync(require.resolve('mockdate'), 'utf8');
const TEST_UTILS_SOURCE = readFileSync(join(INJECT_DIR, 'test-utils.js'), 'utf8');
const TEST_STYLES = readFileSync(join(INJECT_DIR, 'test-styles.css'), 'utf8');

// Adds a style to <head> as soon as it exists, before the parser adds the stylesheets of the demo.
// The test styles go first, so the styles of a demo still override them; a style for one demo
// comes before the stylesheets too, so it takes !important to override them. Under the CSP of the
// screenshot tests a style needs the nonce of the page.
export const addStyles = (css: string, position: 'prepend' | 'append', nonce: string | null = null): void => {
  const add = (): void => {
    const style = document.createElement('style');

    if (nonce) {
      style.nonce = nonce;
    }

    style.textContent = css;
    document.head[position](style);
  };

  if (document.head) {
    add();
    return;
  }

  const observer = new MutationObserver(() => {
    if (document.head) {
      observer.disconnect();
      add();
    }
  });

  observer.observe(document, { childList: true, subtree: true });
};

const collectConsoleMessages = (): void => {
  window.demoConsoleMessages = [];

  (['error', 'warn'] as const).forEach((level) => {
    const original = console[level];

    console[level] = (...args: unknown[]): void => {
      window.demoConsoleMessages.push({ level, text: args.map(String).join(' ') });
      original.apply(console, args);
    };
  });

  window.addEventListener('error', (e) => {
    console.error(e.message);
  });
};

// The widgets whose start-up animation the tests switch off, by the file of their public module.
const VIZ_WIDGETS: Record<string, string> = {
  chart: 'dxChart',
  pie_chart: 'dxPieChart',
  polar_chart: 'dxPolarChart',
  circular_gauge: 'dxCircularGauge',
  linear_gauge: 'dxLinearGauge',
  bar_gauge: 'dxBarGauge',
  range_selector: 'dxRangeSelector',
};

interface VendorVizWidgets {
  globalVar: string;
  // [key of the module in the vendor global, widget name]
  widgets: [string, string][];
}

// React and Vue demos take devextreme from a vendor bundle shared by all demos. Its global holds
// every module of the bundle under the key its manifest lists, so the widget classes the demo will
// use are reachable without window.DevExpress.
export function getVendorVizWidgets(framework: string): VendorVizWidgets | null {
  const manifestPath = join(__dirname, '..', '..', '..', 'bundles', 'vendor', `${framework.toLowerCase()}.manifest.json`);

  if (!existsSync(manifestPath)) {
    return null;
  }

  const { globalVar, coverage } = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    globalVar: string;
    coverage: [string, string][];
  };
  const widgets = coverage.flatMap(([file, key]): [string, string][] => {
    const name = /[\\/]esm[\\/]viz[\\/](\w+)\.js$/.exec(file)?.[1];

    return name && VIZ_WIDGETS[name] ? [[key, VIZ_WIDGETS[name]]] : [];
  });

  return { globalVar, widgets };
}

// Charts, gauges and range selectors animate their first render in script. The edges of a shape
// drawn that way come out a few colour levels apart from run to run, so the tests switch the
// animation off: the widget is drawn once, in its final state. The hooks are installed before any
// page script runs, so they take effect ahead of the demo code.
const disableVizAnimation = (vendor: VendorVizWidgets | null, names: string[]): void => {
  const disable = (widget: WidgetClass | undefined, name: string): void => {
    widget?.defaultOptions({
      options: name === 'dxRangeSelector'
        ? { behavior: { animationEnabled: false } }
        : { animation: { enabled: false } },
    });
  };

  // An Angular demo bundle calls it for the widgets it uses before the demo renders.
  window.dxTestDisableVizAnimation = disable;

  // The vendor script assigns its global before the demo bundle runs.
  if (vendor) {
    let modules: Record<string, { default?: WidgetClass } | undefined> | undefined;

    Object.defineProperty(window, vendor.globalVar, {
      configurable: true,
      get: () => modules,
      set: (value: typeof modules) => {
        modules = value;
        vendor.widgets.forEach(([key, name]) => disable(modules?.[key]?.default, name));
      },
    });
  }

  // A jQuery demo takes the widgets from dx.all.js, which exposes them on window.DevExpress.
  document.addEventListener('DOMContentLoaded', () => {
    names.forEach((name) => disable(window.DevExpress?.viz?.[name], name));
  });
};

// A script animation asks for a frame for as long as it runs, and a grid keeps its load panel on
// screen for a while after the data has come. Two frames in a row with neither mean that the page
// has settled.
const trackPageSettling = (): void => {
  const pending = new Set<number>();
  const request = window.requestAnimationFrame.bind(window);
  const cancel = window.cancelAnimationFrame.bind(window);

  window.requestAnimationFrame = (callback): number => {
    const id = request((time: DOMHighResTimeStamp) => {
      pending.delete(id);
      callback(time);
    });

    pending.add(id);

    return id;
  };

  window.cancelAnimationFrame = (id): void => {
    pending.delete(id);
    cancel(id);
  };

  const isLoadPanelVisible = (): boolean => Array
    .from(document.querySelectorAll('.dx-loadpanel-content'))
    .some((panel) => panel.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }));

  window.demoSettled = (): Promise<void> => new Promise((resolve) => {
    let idleFrames = 0;

    const check = (): void => {
      idleFrames = pending.size === 0 && !isLoadPanelVisible() ? idleFrames + 1 : 0;

      if (idleFrames === 2) {
        resolve();
      } else {
        request(check);
      }
    };

    request(check);
  });
};

// Demos that generate their data with Math.random() draw the same picture only if they get the
// same numbers. The seeded random of Chrome gives a sequence, but which numbers a demo gets depends
// on how many calls the framework and DevExtreme (guids) made before it, and that differs between
// frameworks. So every call site gets its own counter, and its n-th call returns the n-th number.
const makeRandomDeterministic = (): void => {
  const calls = new Map<string, number>();

  Math.random = (): number => {
    const site = new Error().stack?.split('\n')[2] ?? '';
    const index = calls.get(site) ?? 0;

    calls.set(site, index + 1);

    // A 32-bit integer hash of the index (mulberry32), scaled to [0, 1).
    let t = (index + 0x6D2B79F5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// One script instead of several: a demo script may use MockDate and testUtils, and the order of
// separate init scripts is not guaranteed.
const getInitScript = (
  clientScript: string | null,
  testGlobals: string | null,
  vendor: VendorVizWidgets | null,
  nonce: string | null,
): string => [
  `(${makeRandomDeterministic.toString()})();`,
  `(function () { ${MOCKDATE_SOURCE} }).call(window);`,
  testGlobals ?? '',
  `(function () { ${TEST_UTILS_SOURCE} })();`,
  `(${addStyles.toString()})(${JSON.stringify(TEST_STYLES)}, 'prepend', ${JSON.stringify(nonce)});`,
  `(${collectConsoleMessages.toString()})();`,
  `(${trackPageSettling.toString()})();`,
  `(${disableVizAnimation.toString()})(${JSON.stringify(vendor)}, ${JSON.stringify(Object.values(VIZ_WIDGETS))});`,
  clientScript ?? '',
].join('\n');

// The demo server sends no policy: the test adds the one of csp-policy.js to the demo page. Angular
// adds the <style> elements of its components at run time and stamps them with the nonce it reads
// from the ngCspNonce attribute of its root element.
async function fulfillWithCsp(
  route: Route,
  response: APIResponse,
  html: string,
  nonce: string | null,
  theme: string | null,
): Promise<void> {
  const { demoKey, framework } = parseDemoPath(route.request().url());
  const headers: Record<string, string> = {
    ...response.headers(),
    'content-security-policy': buildCspHeader(demoKey, { nonce, framework, theme }),
  };

  // The nonce makes the page longer than the server said.
  delete headers['content-length'];

  await route.fulfill({
    response,
    headers,
    body: nonce && framework === 'Angular' ? html.replace(/<demo-app(?=[\s>])/, `<demo-app ngCspNonce="${nonce}"`) : html,
  });
}

// With csp, the page gets the policy and the styles of the test get its nonce, which is returned.
export async function prepareDemoPage(
  page: Page,
  url: string,
  theme: string,
  clientScript: string | null,
  testGlobals: string | null = null,
  vendor: VendorVizWidgets | null = null,
  csp = false,
): Promise<string | null> {
  const nonce = csp ? randomBytes(16).toString('base64') : null;

  await page.addInitScript({ content: getInitScript(clientScript, testGlobals, vendor, nonce) });

  await page.route((requestUrl) => requestUrl.href === url, async (route) => {
    const response = await route.fetch();
    const html = applyTheme(await response.text(), theme);

    if (csp) {
      await fulfillWithCsp(route, response, html, nonce, theme);
    } else {
      await route.fulfill({ response, body: html });
    }
  });

  return nonce;
}

// For a demo without a screenshot test (csp-load.ts): the page keeps its own theme and gets the policy
// of csp-policy.js. The test styles are left out: the policy has no nonce for them here, so a <style>
// added by a script is itself a CSP violation.
export async function prepareCspPage(page: Page, path: string, clientScript: string | null): Promise<void> {
  await page.addInitScript({
    content: [
      `(function () { ${MOCKDATE_SOURCE} }).call(window);`,
      `(${trackPageSettling.toString()})();`,
      clientScript ?? '',
    ].join('\n'),
  });

  await page.route((requestUrl) => requestUrl.pathname === path, async (route) => {
    const response = await route.fetch();
    const { framework } = parseDemoPath(path);

    await fulfillWithCsp(route, response, await response.text(), framework === 'Angular' ? randomBytes(16).toString('base64') : null, null);
  });
}

interface CspReport {
  'blocked-uri'?: string;
  'effective-directive'?: string;
  'violated-directive'?: string;
  'source-file'?: string;
  'line-number'?: number;
}

// The browser reports a violation of the policy, a blocked eval() that the page caught included, to
// the report-uri of the policy. The API mock passes the report on to this route.
export async function collectCspViolations(page: Page): Promise<Set<string>> {
  const violations = new Set<string>();

  await page.route('**/csp-report', async (route) => {
    const body = route.request().postData() ?? '';

    try {
      const report = (JSON.parse(body) as { 'csp-report'?: CspReport })['csp-report'] ?? {};

      violations.add(`${report['effective-directive'] ?? report['violated-directive']}: ${report['blocked-uri'] || 'N/A'}`
        + ` (${report['source-file'] ?? 'N/A'}:${report['line-number'] ?? '?'})`);
    } catch {
      violations.add(`an unreadable report: ${body}`);
    } finally {
      // An unanswered report would keep the page from settling.
      await route.fulfill({ status: 204 });
    }
  });

  return violations;
}

// The "networkidle" load state cannot do this job: it is reported once per navigation, and a long
// script keeps the network quiet enough for it to come before the page has finished loading.
export function trackPageActivity(page: Page): () => Promise<void> {
  const pending = new Set<Request>();
  let onIdle: (() => void) | null = null;

  const release = (request: Request): void => {
    pending.delete(request);

    if (pending.size === 0) {
      onIdle?.();
    }
  };

  page.on('request', (request) => pending.add(request));
  page.on('requestfinished', release);
  page.on('requestfailed', release);

  return async (): Promise<void> => {
    do {
      if (pending.size > 0) {
        await new Promise<void>((resolve) => { onIdle = resolve; });
        onIdle = null;
      }

      // A request the page sends in reply to a response is in the set by the time this resolves.
      await page.evaluate(() => window.demoSettled());
    } while (pending.size > 0);
  };
}

// Waits until a demo that has just loaded is ready for a screenshot.
export async function waitForDemo(page: Page, waitForIdle: () => Promise<void>): Promise<void> {
  await waitForIdle();

  // A screenshot taken before <link rel="stylesheet"> resolves gets unstyled, default-browser layout.
  await page.waitForFunction(() => Array
    .from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'))
    .every((link) => link.sheet !== null));

  // An Angular demo shows "Loading..." in <demo-app> until the application has bootstrapped.
  if (await page.locator('demo-app').count()) {
    await page.waitForFunction(() => document.querySelector<HTMLElement>('demo-app')?.innerText !== 'Loading...');
    await waitForIdle();
  }
}

export async function openDemo(
  page: Page,
  url: string,
  waitForIdle: () => Promise<void>,
): Promise<void> {
  await page.goto(url);
  await waitForDemo(page, waitForIdle);
}

export async function runTestCode(page: Page, code: string): Promise<void> {
  await page.evaluate(async (source) => {
    // eslint-disable-next-line no-eval
    await eval(source);
  }, code);
}

export async function getConsoleMessages(page: Page): Promise<string[]> {
  const messages = await page.evaluate(() => window.demoConsoleMessages);

  return [
    ...messages.filter(({ level }) => level === 'error'),
    ...messages.filter(({ level }) => level === 'warn'),
  ].map(({ text }) => text);
}
