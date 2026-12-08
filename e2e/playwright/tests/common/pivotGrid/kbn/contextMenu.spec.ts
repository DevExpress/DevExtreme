import type { Properties } from 'devextreme/ui/pivot_grid';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import ContextMenu from '../../../../models/contextMenu';
import { classMatcher } from '../../../../models/internal/classMatcher';
import PivotGrid from '../../../../models/pivotGrid';
import { sales } from '../data';
import { blurActiveElement } from '../testHelpers';

const CONTEXT_MENU_SELECTOR = '.dx-context-menu.dx-overlay-content';
const ROW_HEADERS_CELL_SELECTOR = 'tbody.dx-pivotgrid-vertical-headers td';

const createConfig = (): Properties => ({
  width: 800,
  allowExpandAll: true,
  allowSortingBySummary: true,
  fieldChooser: {
    enabled: false,
  },
  dataSource: {
    fields: [{
      dataField: 'region',
      area: 'row',
      expanded: true,
    }, {
      dataField: 'city',
      area: 'row',
    }, {
      dataField: 'date',
      dataType: 'date',
      area: 'column',
    }, {
      dataField: 'amount',
      area: 'data',
      summaryType: 'sum',
      dataType: 'number',
    }],
    store: sales,
  },
});

test.describe('pivotGrid_kbn_contextMenu', () => {
  test('Shift+F10 should open the context menu anchored to the focused row header cell', async ({ page }) => {
    await createWidget(page, 'dxPivotGrid', createConfig());

    const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);
    const rowsArea = pivotGrid.getRowsArea();
    const cell = rowsArea.getCellByPosition(0, 0);

    await blurActiveElement(page);

    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(cell, 'a row header cell is focused').toBeFocused();
    await page.keyboard.press('Shift+F10');

    const contextMenu = new ContextMenu(page, CONTEXT_MENU_SELECTOR);

    await expect(contextMenu.element, 'the context menu is opened by Shift+F10').toBeVisible();
    await expect(contextMenu.element, 'focus is moved into the menu').toBeFocused();
    await expect(contextMenu.getItemByText('Expand All'), 'the menu contains the header cell items').toBeAttached();

    const menuRect = (await contextMenu.element.boundingBox())!;
    const cellRect = (await cell.boundingBox())!;

    expect(menuRect.x, 'the menu is anchored to the cell horizontally').toBeGreaterThanOrEqual(cellRect.x - 1);
    expect(menuRect.x, 'the menu is anchored to the cell horizontally').toBeLessThanOrEqual(cellRect.x + cellRect.width);
    expect(menuRect.y, 'the menu is anchored to the cell vertically').toBeGreaterThanOrEqual(cellRect.y - 1);
    expect(menuRect.y, 'the menu is anchored to the cell vertically').toBeLessThanOrEqual(cellRect.y + cellRect.height);
  });

  test('Shift+F10 should open the context menu for a column header cell', async ({ page }) => {
    await createWidget(page, 'dxPivotGrid', {
      ...createConfig(),
      dataSource: {
        fields: [{
          caption: 'Region',
          dataField: 'region',
          area: 'row',
          allowSortingBySummary: true,
        }, {
          dataField: 'city',
          area: 'column',
        }, {
          dataField: 'amount',
          area: 'data',
          summaryType: 'sum',
          dataType: 'number',
        }],
        store: sales,
      },
    });

    const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);
    const columnsArea = pivotGrid.getColumnsArea();

    await blurActiveElement(page);

    await page.keyboard.press('Tab');
    await expect(columnsArea.getCell(0, 0), 'a column header cell is focused').toBeFocused();
    await page.keyboard.press('Shift+F10');

    const contextMenu = new ContextMenu(page, CONTEXT_MENU_SELECTOR);

    await expect(contextMenu.element, 'the context menu is opened by Shift+F10').toBeVisible();
    await expect(contextMenu.getItemByText('Sort "Region" by This Column'), 'the menu contains the sorting by summary items').toBeAttached();
  });

  test('Escape should close the menu and return focus to the originating cell', async ({ page }) => {
    await createWidget(page, 'dxPivotGrid', createConfig());

    const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);
    const rowsArea = pivotGrid.getRowsArea();
    const cell = rowsArea.getCellByPosition(0, 0);
    const contextMenu = new ContextMenu(page, CONTEXT_MENU_SELECTOR);

    await blurActiveElement(page);

    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(cell, 'a row header cell is focused').toBeFocused();
    await page.keyboard.press('Shift+F10');
    await expect(contextMenu.element, 'the context menu is opened and focused').toBeFocused();

    await page.keyboard.press('Escape');
    await expect(contextMenu.element, 'the context menu is closed by Escape').toBeHidden();
    await expect(cell, 'focus is returned to the originating cell').toBeFocused();
  });

  test('Menu items should be operable by keyboard and focus should return to the cell', async ({ page }) => {
    await createWidget(page, 'dxPivotGrid', {
      ...createConfig(),
      dataSource: {
        fields: [{
          dataField: 'region',
          area: 'row',
        }, {
          dataField: 'city',
          area: 'row',
        }, {
          dataField: 'date',
          dataType: 'date',
          area: 'column',
        }, {
          dataField: 'amount',
          area: 'data',
          summaryType: 'sum',
          dataType: 'number',
        }],
        store: sales,
      },
    });

    const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);
    const rowsArea = pivotGrid.getRowsArea();
    const contextMenu = new ContextMenu(page, CONTEXT_MENU_SELECTOR);

    await expect(rowsArea.getCellByPosition(0, 0)).toBeVisible();

    const initialRowsCount = await page.locator(ROW_HEADERS_CELL_SELECTOR).count();

    await blurActiveElement(page);

    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(rowsArea.getCellByPosition(0, 0), 'a row header cell is focused').toBeFocused();
    await page.keyboard.press('Shift+F10');
    await expect(contextMenu.element, 'the context menu is opened and focused').toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(contextMenu.getItemByText('Expand All'), 'the first menu item is focused by ArrowDown').toHaveClass(classMatcher('dx-state-focused'));

    await page.keyboard.press('Enter');
    await expect(contextMenu.element, 'the context menu is closed after the item is executed').toBeHidden();
    await expect.poll(() => page.locator(ROW_HEADERS_CELL_SELECTOR).count(), 'Expand All is executed').toBeGreaterThan(initialRowsCount);

    const focusedCell = page.locator(`${ROW_HEADERS_CELL_SELECTOR}:focus`);

    await expect(focusedCell, 'focus is returned to the originating cell').toHaveCount(1);
  });
});
