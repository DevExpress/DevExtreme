import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// The cases of the collector's real run. FIXTURE_PASS=record renders the etalons from static
// pages (an unstable missing shot writes no etalon); the check pass renders what each case needs,
// by attempt.
const recording = process.env.FIXTURE_PASS === 'record';

const fill = async (page: Page, color: string): Promise<void> => {
  await page.setContent(`<body style="margin:0;background:${color}"></body>`);
};

// An array name, as testScreenshot passes it: the attachments then carry the etalon's name.
const shoot = async (page: Page, name: string, timeout?: number): Promise<void> => {
  await expect.soft(page).toHaveScreenshot([name], { timeout });
};

test('stable change', async ({ page }) => {
  await fill(page, recording ? 'red' : 'blue');
  await shoot(page, 'stable change.png');
});

test('pass on retry', async ({ page }, testInfo) => {
  await fill(page, recording || testInfo.retry > 0 ? 'red' : 'blue');
  await shoot(page, 'pass on retry.png');
});

test('differ per attempt', async ({ page }, testInfo) => {
  await fill(page, recording ? 'red' : ['blue', 'green'][testInfo.retry]);
  await shoot(page, 'differ per attempt.png');
});

// The counter changes between any two screenshots, which are at least 100 ms apart, and never
// shows the recorded 0. A repaint on every frame is too heavy for emulated Chrome in the container:
// there the second screenshot misses the default 5 s, and a single mismatching frame attaches no
// -previous.
test('never settles', async ({ page }) => {
  const counter = recording ? '0' : `1<script>
    let count = 1;
    setInterval(() => {
      count += 1;
      document.body.textContent = String(count);
    }, 30);
  </script>`;
  await page.setContent(`<body style="margin:0;font:40px monospace">${counter}</body>`);
  await shoot(page, 'never settles.png', 15000);
});

test('missing element', async ({ page }) => {
  await page.setContent(recording
    ? '<div id="box" style="width:40px;height:20px;background:red"></div>'
    : '<p>no box</p>');
  await expect.soft(page.locator('#box')).toHaveScreenshot(['missing element.png']);
});

// Two tests on one etalon: the one that still matches keeps it.
test('shared etalon, changed', async ({ page }) => {
  await fill(page, recording ? 'red' : 'blue');
  await shoot(page, 'shared.png');
});

test('shared etalon, unchanged', async ({ page }) => {
  await fill(page, 'red');
  await shoot(page, 'shared.png');
});

test('repeated shot', async ({ page }) => {
  await fill(page, 'red');
  await shoot(page, 'repeated.png');
  await fill(page, recording ? 'red' : 'blue');
  await shoot(page, 'repeated.png');
});

test('missing etalon', async ({ page }) => {
  if (!recording) {
    await fill(page, 'blue');
    await shoot(page, 'new.png');
  }
  await fill(page, recording ? 'red' : 'blue');
  await shoot(page, 'changed.png');
});
