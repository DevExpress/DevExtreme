import type { Page } from '@playwright/test';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import DataGrid from '../../../../models/dataGrid';

const createDataGrid = async (page: Page): Promise<void> => createWidget(page, 'dxDataGrid', () => ({
  dataSource: [{ id: 1 }],
  columns: ['id', {
    type: 'buttons',
    buttons: [{
      text: 'custom',
      hint: 'custom',
      disabled: true,
    }, 'edit'],
  }],
  editing: {
    allowUpdating: true,
  },
  height: 1000,
}));

test.describe('Keyboard Navigation - command buttons', () => {
  test('should not scroll down on Space key', async ({ page }) => {
    await createDataGrid(page);

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const cellNavigationStart = dataGrid.getDataCell(0, 0);
    const commandButtonCell = dataGrid.getDataCell(0, 1);
    const disabledButton = commandButtonCell.getIconByTitle('custom');
    const editButton = commandButtonCell.getLinkEdit();

    await cellNavigationStart.element.click();
    await page.keyboard.press('Tab');

    await expect(disabledButton).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

    await page.keyboard.press('Space');

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

    await page.keyboard.press('Tab');

    await expect(editButton).toBeFocused();

    await page.keyboard.press('Space');

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('should not scroll to the top of the page on Enter key if disabled', async ({ page }) => {
    await createDataGrid(page);

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const cellNavigationStart = dataGrid.getDataCell(0, 0);
    const commandButtonCell = dataGrid.getDataCell(0, 1);
    const disabledButton = commandButtonCell.getIconByTitle('custom');

    await cellNavigationStart.element.click();
    await page.keyboard.press('Tab');

    await expect(disabledButton).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);

    await page.evaluate(() => window.scrollTo({ top: 200 }));

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(200);

    await page.keyboard.press('Enter');

    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(200);
  });

  test('should focus the command cell if Space key is used to save/cancel editing', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', () => ({
      dataSource: [{ id: 1, text: 'item' }],
      columns: ['text'],
      editing: {
        allowUpdating: true,
      },
    }));

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const textCell = dataGrid.getDataCell(0, 0);
    const commandButtonCell = dataGrid.getDataCell(0, 1);
    const editButton = commandButtonCell.getLinkEdit();

    await textCell.element.click();
    await page.keyboard.press('Tab');

    await expect(editButton).toBeFocused();

    await page.keyboard.press('Space');

    await textCell.expectEditCell();
    await textCell.expectFocusVisible();

    await page.keyboard.press('Tab');

    const saveButton = commandButtonCell.getLinkSave();
    await expect(saveButton).toBeFocused();

    await page.keyboard.press('Space');

    await textCell.expectEditCell(false);
    await commandButtonCell.expectFocusVisible();

    await page.keyboard.press('Tab');

    await expect(editButton).toBeFocused();

    await page.keyboard.press('Space');

    await textCell.expectEditCell();
    await textCell.expectFocusVisible();

    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');

    const cancelButton = commandButtonCell.getLinkCancel();
    await expect(cancelButton).toBeFocused();

    await page.keyboard.press('Space');

    await textCell.expectEditCell(false);
    await commandButtonCell.expectFocusVisible();
  });
});
