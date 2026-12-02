import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { dragToElement, finishDrag, pointWithin } from '../../../helpers/dragUtils';
import type CardView from '../../../models/cardView';
import TreeView from '../../../models/treeView';

export const SELECTORS = {
  dragging: '.dx-sortable-dragging',
  treeView: '.dx-cardview-column-chooser .dx-treeview',
  treeViewItem: '.dx-treeview-item',
};

export const triggerDragStart = async (locator: Locator): Promise<void> => {
  await locator.evaluate((element) => {
    const left = element.getBoundingClientRect().left + 5;
    const top = element.getBoundingClientRect().top + 5;

    const mouseDownEvent = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
      clientX: left,
      clientY: top,
    });

    const mouseMoveEvent = new MouseEvent('mousemove', {
      bubbles: true,
      cancelable: true,
      clientX: left,
      clientY: top + 30,
    });

    element.dispatchEvent(mouseDownEvent);
    element.dispatchEvent(mouseMoveEvent);
  });
};

export const triggerDragEnd = async (locator: Locator): Promise<void> => {
  await locator.evaluate((element) => {
    const { top, left } = element.getBoundingClientRect();

    const mouseUpEvent = new MouseEvent('mouseup', {
      bubbles: true,
      cancelable: true,
      clientX: left,
      clientY: top,
    });

    element.dispatchEvent(mouseUpEvent);
  });
};

export const getColumnItem = (
  cardView: CardView,
  index: number,
  source: 'headerPanel' | 'columnChooser' = 'headerPanel',
): Locator => {
  if (source === 'headerPanel') {
    return cardView.getHeaderPanel().getHeaderItem(index).element;
  }

  // A Playwright locator does not match a scope that is itself the first part of the selector,
  // so the tree view is looked up from the page instead of from the column chooser element.
  const treeView = new TreeView(cardView.page, cardView.page.locator(SELECTORS.treeView));

  return treeView.getNodeItem(index).locator(SELECTORS.treeViewItem);
};

const HEADER_DROP_OFFSET_Y = 5;
// The sortable finds the drop place on the moves made after the pointer enters it, so the pointer
// travels in small steps, as TestCafe's drag at speed 0.5 did.
const DRAG_STEPS = 40;

// TestCafe's dragToElement: press 5px inside the column, then move to the point given by offsets
// from the destination (a negative one counts from its right edge).
const startDragToPoint = async (
  page: Page,
  columnElement: Locator,
  destination: Locator,
  destinationOffsetX: number,
  destinationOffsetY: number,
): Promise<void> => {
  const start = await pointWithin(columnElement, 5, 5);

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();

  const end = await pointWithin(destination, destinationOffsetX, destinationOffsetY);

  await page.mouse.move(end.x, end.y, { steps: DRAG_STEPS });
};

export const dragToHeaderPanel = async (
  page: Page,
  cardView: CardView,
  columnElement: Locator,
  gapIndex: number,
  isNoOp = false,
): Promise<void> => {
  const headerPanel = cardView.getHeaderPanel();
  const columnsNum = await headerPanel.getHeaderItemsElements().count();

  if (gapIndex < columnsNum) {
    const insertBeforeColumn = headerPanel.getHeaderItem(gapIndex).element;
    const { width } = await insertBeforeColumn.evaluate((node) => node.getBoundingClientRect());

    // 3px left of the left edge
    await startDragToPoint(
      page,
      columnElement,
      insertBeforeColumn,
      -(Math.floor(width) + 3),
      HEADER_DROP_OFFSET_Y,
    );
  } else {
    const insertAfterColumn = headerPanel.getHeaderItem(columnsNum - 1).element;
    const { width } = await insertAfterColumn.evaluate((node) => node.getBoundingClientRect());

    // 3px right of the right edge
    await startDragToPoint(
      page,
      columnElement,
      insertAfterColumn,
      Math.floor(width) + 3,
      HEADER_DROP_OFFSET_Y,
    );
  }

  if (!isNoOp) {
    await expect(headerPanel.getDropPlaceholder()).toBeAttached();
  }

  await finishDrag(page);

  await expect(page.locator(SELECTORS.dragging)).toHaveCount(0);
};

export const dragToColumnChooser = async (
  page: Page,
  columnElement: Locator,
): Promise<void> => {
  // The tree view is looked up from the page, see getColumnItem.
  await dragToElement(page, columnElement, page.locator(SELECTORS.treeView));

  await expect(page.locator(SELECTORS.dragging)).toHaveCount(0);
};

export const arrayMoveToGap = (arr: number[], index: number, gapIndex: number): number[] => {
  if (gapIndex === index || gapIndex === index + 1) return arr;

  const [element] = arr.splice(index, 1);

  const adjustedGapIndex = gapIndex > index ? gapIndex - 1 : gapIndex;

  arr.splice(adjustedGapIndex, 0, element);

  return arr;
};

export const expectColumns = async (
  cardView: CardView,
  expectedColumns: number[],
  source: 'headerPanel' | 'columnChooser' = 'headerPanel',
): Promise<void> => {
  const adjustedExpectedColumns = expectedColumns.map((columnIndex) => `Column ${columnIndex}`);
  const columns = source === 'headerPanel'
    ? cardView.getHeaderPanel().getHeaderItemsElements()
    : cardView.getColumnChooser().getColumns();

  await expect(columns, 'Columns order should match').toHaveText(adjustedExpectedColumns, { useInnerText: true });
};
