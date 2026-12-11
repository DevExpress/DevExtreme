import type { Locator, Page } from '@playwright/test';
import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget, disposeWidget } from '../../../helpers/createWidget';
import { insertStylesheetRulesToPage } from '../../../helpers/domUtils';
import { finishDrag, startDragToOffset } from '../../../helpers/dragUtils';
import { testScreenshot } from '../../../helpers/screenshots';
import CardView from '../../../models/cardView';

const PARENT_CONTAINER = '#parentContainer';
const PARENT_STYLES = `${PARENT_CONTAINER} { width: 400px; padding: 0 20px; }`;
const DRAG_MOVE_X_COEFFICIENT = 1.5;
const DRAG_MOVE_Y_COEFFICIENT = 1;

const blurActiveElement = (page: Page): Promise<void> => page.evaluate(() => {
  const el = document.activeElement as HTMLElement | null;
  el?.blur();
});

// NOTE: Main idea of these offsets -> drag header item elements
// on the "coefficient * size" distance from an initial position
// to trigger the dxSortable indicator
const getDragCoordinates = async (
  element: Locator,
  rtlEnabled: boolean,
  direction: 'left' | 'right',
): Promise<{ dragOffsetX: number; dragOffsetY: number }> => {
  const itemWidth = await element.evaluate((node: HTMLElement) => node.offsetWidth);
  const itemHeight = await element.evaluate((node: HTMLElement) => node.offsetWidth);

  const dragDirectionX = direction === 'left' ? -1 : 1;
  const dragRtlDirection = rtlEnabled ? -1 : 1;
  const dragOffsetX = Math
    .round(dragDirectionX * dragRtlDirection * DRAG_MOVE_X_COEFFICIENT * itemWidth);
  const dragOffsetY = Math
    .round(DRAG_MOVE_Y_COEFFICIENT * itemHeight);

  return { dragOffsetX, dragOffsetY };
};

const createCardView = async (page: Page, rtlEnabled: boolean): Promise<void> => {
  await createWidget(page, 'dxCardView', {
    columns: ['Field A', 'Field B', 'Field C'],
    allowColumnReordering: true,
    rtlEnabled,
    width: 360,
  });
};

test.describe('CardView - HeaderPanel', () => {
  test('sortable indicator during dragging to first place', async ({ page }) => {
    await insertStylesheetRulesToPage(page, PARENT_STYLES);

    for (const rtlEnabled of [false, true]) {
      await test.step(`rtlEnabled: ${rtlEnabled}`, async () => {
        await disposeWidget(page);
        await createCardView(page, rtlEnabled);

        const cardView = new CardView(page, DEFAULT_SELECTOR);

        const headerPanel = cardView.getHeaderPanel();
        const item = headerPanel.getHeaderItem(1);

        const {
          dragOffsetX,
          dragOffsetY,
        } = await getDragCoordinates(item.element, rtlEnabled, 'left');
        await startDragToOffset(page, item.element, dragOffsetX, dragOffsetY);
        await blurActiveElement(page);

        await testScreenshot(
          page,
          `sortable-indicator-first-rtl-${rtlEnabled}.png`,
          // An element shot leaves out the margins, so the shot takes the container.
          { element: PARENT_CONTAINER },
        );

        await finishDrag(page);
      });
    }
  });

  test('sortable indicator during dragging to middle place', async ({ page }) => {
    await insertStylesheetRulesToPage(page, PARENT_STYLES);

    for (const rtlEnabled of [false, true]) {
      await test.step(`rtlEnabled: ${rtlEnabled}`, async () => {
        await disposeWidget(page);
        await createCardView(page, rtlEnabled);

        const cardView = new CardView(page, DEFAULT_SELECTOR);

        const headerPanel = cardView.getHeaderPanel();
        const item = headerPanel.getHeaderItem(0);

        const {
          dragOffsetX,
          dragOffsetY,
        } = await getDragCoordinates(item.element, rtlEnabled, 'right');
        await startDragToOffset(page, item.element, dragOffsetX, dragOffsetY);
        await blurActiveElement(page);

        await testScreenshot(
          page,
          `sortable-indicator-middle-rtl-${rtlEnabled}.png`,
          // An element shot leaves out the margins, so the shot takes the container.
          { element: PARENT_CONTAINER },
        );

        await finishDrag(page);
      });
    }
  });

  test('sortable indicator during dragging to last place', async ({ page }) => {
    await insertStylesheetRulesToPage(page, PARENT_STYLES);

    for (const rtlEnabled of [false, true]) {
      await test.step(`rtlEnabled: ${rtlEnabled}`, async () => {
        await disposeWidget(page);
        await createCardView(page, rtlEnabled);

        const cardView = new CardView(page, DEFAULT_SELECTOR);

        const headerPanel = cardView.getHeaderPanel();
        const item = headerPanel.getHeaderItem(1);

        const {
          dragOffsetX,
          dragOffsetY,
        } = await getDragCoordinates(item.element, rtlEnabled, 'right');
        await startDragToOffset(page, item.element, dragOffsetX, dragOffsetY);
        await blurActiveElement(page);

        await testScreenshot(
          page,
          `sortable-indicator-last-rtl-${rtlEnabled}.png`,
          // An element shot leaves out the margins, so the shot takes the container.
          { element: PARENT_CONTAINER },
        );

        await finishDrag(page);
      });
    }
  });
});
