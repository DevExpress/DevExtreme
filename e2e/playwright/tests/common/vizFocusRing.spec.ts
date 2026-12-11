import type { Page } from '@playwright/test';
import type { Properties as ChartProperties } from 'devextreme/viz/chart';
import { expect, onlyTheme, test } from '../../fixtures';
import { DEFAULT_SELECTOR } from '../../helpers/const';
import { createWidget } from '../../helpers/createWidget';
import { testScreenshot } from '../../helpers/screenshots';

const SALES = [
  { month: 'Jan', sales: 4, costs: 3 },
  { month: 'Feb', sales: 7, costs: 5 },
  { month: 'Mar', sales: 5, costs: 6 },
  { month: 'Apr', sales: 9, costs: 4 },
];

const DIRECTIONS = [
  { direction: 'N', sales: 6 },
  { direction: 'E', sales: 9 },
  { direction: 'S', sales: 4 },
  { direction: 'W', sales: 7 },
];

const CHART_SIZE = { width: 320, height: 240 };

const FOCUS_RING_CLASS_SELECTOR = '.dxc-focus-ring';
const FOCUS_RING_SELECTOR = `${DEFAULT_SELECTOR} ${FOCUS_RING_CLASS_SELECTOR}`;
const LEGEND_ITEM_SELECTOR = `${DEFAULT_SELECTOR} .dxc-legend [role="button"]`;
const EXPORT_BUTTON_SELECTOR = `${DEFAULT_SELECTOR} .dx-export-menu-button`;
const EXPORT_MENU_ITEM_SELECTOR = `${DEFAULT_SELECTOR} .dx-export-menu-list-item`;
const EXPORT_FOCUS_RING_SELECTOR = `${DEFAULT_SELECTOR} .dx-export-menu-focus-ring`;

const COMMON_OPTIONS = {
  dataSource: SALES,
  title: 'Sales',
  animation: { enabled: false },
  tooltip: { enabled: false },
};

const LINE_OPTIONS: ChartProperties = {
  ...COMMON_OPTIONS,
  commonSeriesSettings: { argumentField: 'month', type: 'line' },
  series: [{ valueField: 'sales', name: 'Sales' }, { valueField: 'costs', name: 'Costs' }],
};

const EXPORT_OPTIONS: ChartProperties = {
  ...LINE_OPTIONS,
  legend: { visible: false },
  export: { enabled: true, formats: ['PNG', 'PDF'] },
};

const SCOPE = (mode: string): string => `
  <div class="dx-theme-mode-${mode}" style="background: var(--dx-viz-bg); padding: 8px;">
    <div id="${mode}" style="width: ${CHART_SIZE.width}px; height: ${CHART_SIZE.height}px"></div>
  </div>`;

const sizeContainer = (page: Page): Promise<void> => page.evaluate(({ width, height }) => {
  const container = document.querySelector('#container') as HTMLElement;

  container.style.width = `${width}px`;
  container.style.height = `${height}px`;
}, CHART_SIZE);

const drawScope = (page: Page, mode: string): Promise<void> => page.evaluate((markup) => {
  const container = document.querySelector('#container') as HTMLElement;

  container.style.width = 'max-content';
  container.innerHTML = markup;
}, SCOPE(mode));

const pressKeys = async (page: Page, keys: string[]): Promise<void> => {
  for (const key of keys) {
    await page.keyboard.press(key);
  }
};

const focusPointFromKeyboard = async (
  page: Page,
  chartSelector: string,
  arrows: string[],
): Promise<void> => {
  await page.keyboard.press('Tab');
  await expect(page.locator(chartSelector)).toBeFocused();
  await pressKeys(page, arrows);
  await expect(page.locator(`${chartSelector} ${FOCUS_RING_CLASS_SELECTOR}`)).toHaveCount(1);
};

const shoot = (page: Page, name: string): Promise<void> => testScreenshot(page, `${name}.png`, { element: DEFAULT_SELECTOR });

test.describe('Viz focus ring', () => {
  test.beforeEach(async ({ page }) => {
    await sizeContainer(page);
  });

  test('a focused marker is ringed by a circle outside its hovered edge', async ({ page }) => {
    await createWidget(page, 'dxChart', LINE_OPTIONS);

    await focusPointFromKeyboard(page, DEFAULT_SELECTOR, ['ArrowRight', 'ArrowRight']);

    await shoot(page, 'Viz focus ring marker');
  });

  test('a focused bar is ringed by a rectangle outside its edge', async ({ page }) => {
    await createWidget(page, 'dxChart', {
      ...LINE_OPTIONS,
      commonSeriesSettings: { argumentField: 'month', type: 'bar' },
    });

    await focusPointFromKeyboard(page, DEFAULT_SELECTOR, ['ArrowRight', 'ArrowRight']);

    await shoot(page, 'Viz focus ring bar');
  });

  test('a focused point without a marker gets a dot in its series color inside a ring', async ({ page }) => {
    await createWidget(page, 'dxChart', {
      ...LINE_OPTIONS,
      commonSeriesSettings: { argumentField: 'month', type: 'spline', point: { visible: false } },
    });

    await focusPointFromKeyboard(page, DEFAULT_SELECTOR, ['ArrowRight', 'ArrowRight']);

    await shoot(page, 'Viz focus ring markerless point');
  });

  test('a focused pie slice is ringed along its arc and its sides', async ({ page }) => {
    await createWidget(page, 'dxPieChart', {
      ...COMMON_OPTIONS,
      series: [{ argumentField: 'month', valueField: 'sales' }],
    });

    await focusPointFromKeyboard(page, DEFAULT_SELECTOR, ['ArrowRight', 'ArrowRight']);

    await shoot(page, 'Viz focus ring pie slice');
  });

  test('a focused doughnut slice is ringed along both arcs, inside the hole too', async ({ page }) => {
    await createWidget(page, 'dxPieChart', {
      ...COMMON_OPTIONS,
      type: 'doughnut',
      series: [{ argumentField: 'month', valueField: 'sales' }],
    });

    await focusPointFromKeyboard(page, DEFAULT_SELECTOR, ['ArrowRight', 'ArrowRight']);

    await shoot(page, 'Viz focus ring doughnut slice');
  });

  test('a focused polar bar is ringed along its arcs', async ({ page }) => {
    await createWidget(page, 'dxPolarChart', {
      ...COMMON_OPTIONS,
      dataSource: DIRECTIONS,
      series: [{ type: 'bar', argumentField: 'direction', valueField: 'sales' }],
      legend: { visible: false },
    });

    await focusPointFromKeyboard(page, DEFAULT_SELECTOR, ['ArrowRight', 'ArrowRight']);

    await shoot(page, 'Viz focus ring polar bar');
  });

  test('a legend item reached with Tab is ringed instead of the browser outline', async ({ page }) => {
    await createWidget(page, 'dxChart', LINE_OPTIONS);

    await pressKeys(page, ['Tab', 'Tab']);

    await expect(page.locator(LEGEND_ITEM_SELECTOR).first()).toBeFocused();
    await expect(page.locator(FOCUS_RING_SELECTOR)).toHaveCount(1);
    await shoot(page, 'Viz focus ring legend item');
  });

  test('a legend item clicked with the mouse takes the focus without a ring', async ({ page }) => {
    await createWidget(page, 'dxChart', LINE_OPTIONS);
    const item = page.locator(LEGEND_ITEM_SELECTOR).first();

    await item.click();

    await expect(item).toBeFocused();
    await expect(page.locator(FOCUS_RING_SELECTOR)).toHaveCount(0);
  });

  test('the export button reached with Tab is ringed outside its edge', async ({ page }) => {
    await createWidget(page, 'dxChart', EXPORT_OPTIONS);

    await pressKeys(page, ['Tab', 'Tab']);

    await expect(page.locator(EXPORT_BUTTON_SELECTOR)).toBeFocused();
    await expect(page.locator(EXPORT_FOCUS_RING_SELECTOR)).toHaveCount(1);
    await shoot(page, 'Viz focus ring export button');
  });

  test('an export menu item reached with the arrow keys is ringed inside its edge', async ({ page }) => {
    await createWidget(page, 'dxChart', EXPORT_OPTIONS);

    await pressKeys(page, ['Tab', 'Tab', 'Enter', 'ArrowDown']);

    await expect(page.locator(EXPORT_MENU_ITEM_SELECTOR).nth(1)).toBeFocused();
    await expect(page.locator(EXPORT_FOCUS_RING_SELECTOR)).toHaveCount(1);
    await shoot(page, 'Viz focus ring export menu item');
  });

  test('the export button clicked with the mouse opens the menu without a ring', async ({ page }) => {
    await createWidget(page, 'dxChart', EXPORT_OPTIONS);
    const button = page.locator(EXPORT_BUTTON_SELECTOR);

    await button.click();
    await page.locator(EXPORT_MENU_ITEM_SELECTOR).nth(1).hover();

    await expect(button).toBeFocused();
    await expect(page.locator(EXPORT_MENU_ITEM_SELECTOR)).toHaveCount(3);
    await expect(page.locator(EXPORT_FOCUS_RING_SELECTOR)).toHaveCount(0);
  });
});

test.describe('Viz focus ring in theme mode scopes', onlyTheme('fluent-next.blue.light'), () => {
  ['light', 'dark'].forEach((mode) => {
    test(`the ring takes the title color and the background of the scope: ${mode}`, async ({ page }) => {
      await drawScope(page, mode);
      await createWidget(page, 'dxChart', LINE_OPTIONS, `#${mode}`);

      await focusPointFromKeyboard(page, `#${mode}`, ['ArrowRight', 'ArrowRight']);

      await shoot(page, `Viz focus ring ${mode} scope`);
    });
  });
});
