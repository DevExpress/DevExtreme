/* eslint-disable spellcheck/spell-checker */
import fs from 'node:fs';
import os from 'node:os';
import zlib from 'node:zlib';
import type { Browser, Page } from '@playwright/test';
import { test } from '@playwright/test';

// Now and then Chrome stops drawing a freshly loaded page: its scripts run, one animation frame
// may still come, but no frame reaches the screen, so every screenshot and every actionability
// check waits until it times out. Each page is checked right after it loads. When it does not draw,
// the state of the page, the browser and the agent goes to the frame-diagnostics folder of the test
// together with a Chrome trace, so that the cause can be found.

const LOG_PREFIX = '[frame-diagnostics]';

const FRAME_COUNT = 3;
const FRAMES_DEADLINE = 1000;
const SCREENSHOT_DEADLINE = 2000;
const SLOW_SCREENSHOT = 1000;

const TRACE_CATEGORIES = [
  'toplevel',
  'benchmark',
  'cc',
  'viz',
  'gpu',
  'blink',
  'input',
  'loading',
  'renderer.scheduler',
  'devtools.timeline',
  'disabled-by-default-devtools.timeline',
  'disabled-by-default-devtools.timeline.frame',
  'disabled-by-default-cc.debug.scheduler',
  'disabled-by-default-cc.debug.scheduler.frames',
  'disabled-by-default-viz.surface_id_flow',
];

interface FrameCheck {
  // Animation frames that ran one after another, at most FRAME_COUNT, and how long they took.
  frames: number;
  framesMs: number;
  screenshotMs: number;
  screenshotError?: string;
}

const statistics = {
  pages: 0,
  framesMs: [] as number[],
  screenshotMs: [] as number[],
  outcomes: {} as Record<string, number>,
};

const countFrames = (page: Page): Promise<Pick<FrameCheck, 'frames' | 'framesMs'>> => page.evaluate(
  ({ count, deadline }) => new Promise((resolve) => {
    const start = performance.now();
    let frames = 0;
    const finish = (): void => resolve({ frames, framesMs: Math.round(performance.now() - start) });
    const onFrame = (): void => {
      frames += 1;

      if (frames === count) {
        finish();
      } else {
        requestAnimationFrame(onFrame);
      }
    };

    // eslint-disable-next-line no-restricted-syntax -- a deadline for the frames, not a wait
    setTimeout(finish, deadline);
    requestAnimationFrame(onFrame);
  }),
  { count: FRAME_COUNT, deadline: FRAMES_DEADLINE },
);

async function measureScreenshot(
  page: Page,
): Promise<Pick<FrameCheck, 'screenshotMs' | 'screenshotError'>> {
  const start = Date.now();

  try {
    await page.screenshot({
      type: 'jpeg',
      quality: 10,
      caret: 'initial',
      // eslint-disable-next-line no-restricted-syntax -- a deadline for the check
      timeout: SCREENSHOT_DEADLINE,
    });

    return { screenshotMs: Date.now() - start };
  } catch (error) {
    return {
      screenshotMs: Date.now() - start,
      screenshotError: (error as Error).message.split('\n')[0],
    };
  }
}

const checkFrames = async (page: Page): Promise<FrameCheck> => ({
  ...await countFrames(page),
  ...await measureScreenshot(page),
});

const draws = ({ frames, screenshotMs, screenshotError }: FrameCheck): boolean => (
  frames === FRAME_COUNT && screenshotError === undefined && screenshotMs < SLOW_SCREENSHOT
);

const readPageState = (page: Page): Promise<unknown> => page.evaluate(() => ({
  visibilityState: document.visibilityState,
  hasFocus: document.hasFocus(),
  readyState: document.readyState,
  fonts: document.fonts.status,
  paint: performance.getEntriesByType('paint')
    .map(({ name, startTime }) => `${name} ${Math.round(startTime)}`),
  sinceNavigationMs: Math.round(performance.now()),
  viewport: [window.innerWidth, window.innerHeight, window.devicePixelRatio],
}));

function freeSpace(directory: string): number | string {
  try {
    const { bavail, bsize } = fs.statfsSync(directory);

    return bavail * bsize;
  } catch (error) {
    return (error as Error).message;
  }
}

const readAgentState = (): unknown => ({
  loadAverage: os.loadavg(),
  freeMemory: os.freemem(),
  totalMemory: os.totalmem(),
  cpus: os.cpus().length,
  cpuModel: os.cpus()[0]?.model,
  freeTmp: freeSpace(os.tmpdir()),
  freeShm: freeSpace('/dev/shm'),
});

interface ProcessInfo { type: string; id: number; cpuTime: number }

async function readProcesses(browser: Browser): Promise<ProcessInfo[]> {
  const session = await browser.newBrowserCDPSession();
  const { processInfo } = await session.send('SystemInfo.getProcessInfo');

  await session.detach();

  return processInfo;
}

// CPU seconds each Chrome process spent between two readings: from the page, a renderer busy in a
// loop and one that waits look the same.
const cpuSpent = (before: ProcessInfo[], after: ProcessInfo[]): string[] => after.map(
  ({ type, id, cpuTime }) => {
    const previous = before.find((process) => process.id === id);

    return `${type} ${id}: ${previous ? (cpuTime - previous.cpuTime).toFixed(2) : 'new'}`;
  },
);

// The trace covers one more check, so that it shows where a frame that was asked for gets stuck.
async function describeStuckPage(page: Page, folder: string): Promise<Record<string, unknown>> {
  const browser = page.context().browser();
  const pageState = await readPageState(page);

  if (!browser) {
    return { pageState };
  }

  const before = await readProcesses(browser);

  await browser.startTracing(page, { categories: TRACE_CATEGORIES });

  const tracedCheck = await checkFrames(page).finally(async () => {
    fs.writeFileSync(`${folder}/chrome-trace.json.gz`, zlib.gzipSync(await browser.stopTracing()));
  });

  return {
    chrome: browser.version(),
    pageState,
    tracedCheck,
    cpuSeconds: cpuSpent(before, await readProcesses(browser)),
  };
}

async function probePage(page: Page, url: string): Promise<FrameCheck> {
  await page.goto(url);

  return checkFrames(page);
}

async function probeNewPages(page: Page): Promise<Record<string, unknown>> {
  const url = page.url();
  const newPage = await page.context().newPage();
  const newPageInContext = await probePage(newPage, url).finally(() => newPage.close());
  const browser = page.context().browser();

  if (!browser) {
    return { newPageInContext };
  }

  const context = await browser.newContext();
  const newContext = await probePage(await context.newPage(), url).finally(() => context.close());

  return { newPageInContext, newContext };
}

const describeError = (key: string) => (error: Error): Record<string, unknown> => ({
  [key]: error.stack ?? error.message,
});

function percentile(values: number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b);

  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
}

const describeTimes = (values: number[]): string => (
  `p50 ${percentile(values, 0.5)} p99 ${percentile(values, 0.99)} max ${Math.max(...values)} ms`
);

export function logFrameStatistics(): void {
  if (statistics.pages === 0) {
    return;
  }

  const load = os.loadavg().map((value) => value.toFixed(1)).join(' ');

  // eslint-disable-next-line no-console
  console.log(`${LOG_PREFIX} worker ${process.pid}: ${statistics.pages} pages, `
    + `outcomes ${JSON.stringify(statistics.outcomes)}, frames ${describeTimes(statistics.framesMs)}, `
    + `screenshot ${describeTimes(statistics.screenshotMs)}, load ${load}`);
}

// Leaves the page drawing or throws. A page that does not draw is described first, while it is
// still stuck, then checked again and reloaded if it still does not draw; when the reload does not
// help either, a new page in the same context and one in a new context tell how far the trouble
// reaches.
export async function ensurePageDraws(page: Page, url: string): Promise<void> {
  const check = await checkFrames(page);

  statistics.pages += 1;
  statistics.framesMs.push(check.framesMs);
  statistics.screenshotMs.push(check.screenshotMs);

  if (draws(check)) {
    return;
  }

  const testInfo = test.info();
  const folder = testInfo.outputPath('frame-diagnostics');
  const record: Record<string, unknown> = {
    time: new Date().toISOString(),
    test: testInfo.titlePath.join(' › '),
    retry: testInfo.retry,
    parallelIndex: testInfo.parallelIndex,
    pagesInWorker: statistics.pages,
    workerUptimeSeconds: Math.round(process.uptime()),
    agent: readAgentState(),
    check,
  };

  fs.mkdirSync(folder, { recursive: true });
  Object.assign(
    record,
    await describeStuckPage(page, folder).catch(describeError('diagnosticsError')),
  );

  const recheck = await checkFrames(page);
  let outcome = 'recovered by itself';

  record.recheck = recheck;

  if (!draws(recheck)) {
    await page.reload();

    const afterReload = await checkFrames(page);

    record.afterReload = afterReload;
    outcome = 'recovered by a reload';

    if (!draws(afterReload)) {
      outcome = 'stuck';
      Object.assign(record, await probeNewPages(page).catch(describeError('probeError')));
    }
  }

  record.outcome = outcome;
  statistics.outcomes[outcome] = (statistics.outcomes[outcome] ?? 0) + 1;
  fs.writeFileSync(`${folder}/record.json`, JSON.stringify(record, null, 2));

  // eslint-disable-next-line no-console
  console.warn(`${LOG_PREFIX} ${outcome}: ${String(record.test)} ${JSON.stringify(check)} -> ${folder}`);

  if (outcome === 'stuck') {
    throw new Error(`${url} draws no frames after a reload, see ${folder}`);
  }
}
