import type { Page } from '@playwright/test';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import DataGrid from '../../../../models/dataGrid';

const createDataGrid = async (page: Page): Promise<void> => createWidget(page, 'dxDataGrid', () => ({
  dataSource: [
    {
      id: 1,
      columnA: 'A_0',
      columnB: 'B_0',
    },
    {
      id: 2,
      columnA: 'A_1',
      columnB: 'B_1',
    },
    {
      id: 3,
      columnA: 'A_2',
      columnB: 'B_2',
    },
  ],
  keyExpr: 'id',
  columns: [
    {
      type: 'buttons',
      buttons: [
        {
          hint: 'button_1',
          icon: 'edit',
          onClick: (e) => $(e.event!.target).attr('has-been-clicked', 'true'),
        },
        {
          hint: 'button_2',
          icon: 'remove',
        },
      ],
    },
    'id',
    'columnA',
    'columnB',
  ],
  sorting: {
    mode: 'none',
  },
}));

const commandButtonImageBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAwAAAAMCAIAAADZF8uwAAAAK0lEQVQYGYXBAQEAAAABoPwfzQQV6gn1hHpCPaGeUE+oJ9QT6gn1hHpCPQMkhQwB9vVtJAAAAABJRU5ErkJggg==';

test.describe('Keyboard Navigation - custom buttons', () => {
  [
    {
      name: 'URL',
      icon: '/test/icon.png',
      responseBase64: commandButtonImageBase64,
    },
    {
      name: 'Base64',
      icon: `data:image/png;base64,${commandButtonImageBase64}`,
    },
    {
      name: 'SVG',
      icon: '<svg xmlns="http://www.w3.org/2000/svg" role="img" width="12" height="12" viewBox="0 0 12 12"><title>Decorative square</title><rect width="12" height="12"/></svg>',
    },
  ].forEach(({ name, icon, responseBase64 }) => {
    test(`should focus and activate a custom ${name} button with the keyboard`, async ({ page }) => {
      if (responseBase64) {
        await page.route(icon, (route) => route.fulfill({
          contentType: 'image/png',
          body: Buffer.from(responseBase64, 'base64'),
        }));
      }

      await page.evaluate(() => {
        (window as any).commandButtonClickCount = 0;
      });

      await createWidget(page, 'dxDataGrid', (buttonIcon: string) => ({
        dataSource: [{ id: 1 }],
        columns: ['id', {
          type: 'buttons',
          buttons: [{
            icon: buttonIcon,
            hint: 'Custom action',
            onClick: (): void => {
              (window as any).commandButtonClickCount += 1;
            },
          }, 'edit'],
        }],
        editing: {
          allowUpdating: true,
          useIcons: true,
        },
      }), DEFAULT_SELECTOR, { arg: icon });

      const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
      const commandButtonCell = dataGrid.getDataCell(0, 1);
      const customButton = commandButtonCell.element.getByRole('button', { name: 'Custom action', exact: true });
      const editButton = commandButtonCell.getLinkEdit();

      await dataGrid.getDataCell(0, 0).element.click();
      await page.keyboard.press('Tab');

      await expect(customButton).toBeFocused();

      await page.keyboard.press('Enter');

      await expect.poll(() => page.evaluate(() => (window as any).commandButtonClickCount)).toBe(1);
      await expect(customButton).toBeFocused();

      await page.keyboard.press('Space');

      await expect.poll(() => page.evaluate(() => (window as any).commandButtonClickCount)).toBe(2);
      await expect(customButton).toBeFocused();

      await page.keyboard.press('Tab');

      await expect(editButton).toBeFocused();

      await page.keyboard.press('Shift+Tab');

      await expect(customButton).toBeFocused();
    });
  });

  test('Custom buttons cell should be focused before custom buttons on tab navigation', async ({ page }) => {
    await createDataGrid(page);

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const expectedFocusedCell = dataGrid.getDataCell(0, 0);
    const cellToStartNavigation = dataGrid.getHeaders().getHeaderRow(0).getHeaderCell(3);

    await cellToStartNavigation.element.click();
    await page.keyboard.press('Tab');

    await expectedFocusedCell.expectFocusVisible();
  });

  test('Custom buttons cell should be focused after custom buttons on shift+tab reverse navigation', async ({ page }) => {
    await createDataGrid(page);

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const expectedFocusedCell = dataGrid.getDataCell(0, 0);
    const cellToStartNavigation = dataGrid.getDataCell(0, 1);

    await cellToStartNavigation.element.click();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Shift+Tab');

    await expectedFocusedCell.expectFocusVisible();
  });

  test('First custom button inside custom buttons cell should be focused on tab navigation', async ({ page }) => {
    await createDataGrid(page);

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const customButtonsCell = dataGrid.getDataCell(0, 0);
    const expectedFocusedButton = customButtonsCell.getIconByTitle('button_1');
    const cellToStartNavigation = dataGrid.getHeaders().getHeaderRow(0).getHeaderCell(3);

    await cellToStartNavigation.element.click();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');

    await expect(expectedFocusedButton).toBeFocused();
  });

  test('Last custom button inside custom buttons cell should be focused on shift+tab reverse navigation', async ({ page }) => {
    await createDataGrid(page);

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const customButtonsCell = dataGrid.getDataCell(0, 0);
    const expectedFocusedButton = customButtonsCell.getIconByTitle('button_2');
    const cellToStartNavigation = dataGrid.getDataCell(0, 1);

    await cellToStartNavigation.element.click();
    await page.keyboard.press('Shift+Tab');

    await expect(expectedFocusedButton).toBeFocused();
  });

  test('Custom button inside custom buttons cell should be clickable by pressing enter key', async ({ page }) => {
    await createDataGrid(page);

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const customButtonsCell = dataGrid.getDataCell(0, 0);
    const expectedFocusedButton = customButtonsCell.getIconByTitle('button_1');
    const cellToStartNavigation = dataGrid.getHeaders().getHeaderRow(0).getHeaderCell(3);

    await cellToStartNavigation.element.click();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');

    await expect(expectedFocusedButton).toHaveAttribute('has-been-clicked');
  });
});
