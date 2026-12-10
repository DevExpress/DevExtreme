import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { testScreenshot } from '../../../../helpers/screenshots';
import DataGrid from '../../../../models/dataGrid';
import { getFirstDataRow } from '../../helpers/getFirstDataRow';

// T1186997
// A canceled change leaves the row as it was, which a check would also see before the grid has
// processed the change: each test waits for the grid first.

test.describe('Editing events', () => {
  // T1250405
  test('DataGrid - Canceled rows are hidden when multiple rows are added in batch mode', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', () => ({
      dataSource: [
        { ID: 1, Text: 'Item 1' },
      ],
      keyExpr: 'ID',
      columns: ['Text'],
      editing: {
        mode: 'batch',
        allowAdding: true,
      },
      onRowInserting(e) {
        e.cancel = new Promise<boolean>((resolve) => {
          const dialog = (window as any).DevExpress.ui.dialog.confirm(
            'Are you sure?',
            'Confirm changes',
          );
          dialog.done((confirm: boolean) => resolve(!confirm));
        });
      },
    }));

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const headerPanel = dataGrid.getHeaderPanel();

    const addRow = async (text: string): Promise<void> => {
      await headerPanel.getAddRowButton().click();
      // A new row goes on top, and its first cell opens the editor.
      await expect(getFirstDataRow(dataGrid).getDataCell(0).getEditor().element).toBeFocused();
      await page.keyboard.press(text);
    };

    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await addRow('1');
    await addRow('2');
    await headerPanel.getSaveButton().click();

    // Each new row opens its own dialog, in the order the rows were added.
    const dialogs = dataGrid.getDialog();
    await expect(dialogs).toHaveCount(2);

    const firstRowDialog = dialogs.nth(0);
    const secondRowDialog = dialogs.nth(1);

    await secondRowDialog.getByRole('button', { name: 'No' }).click();
    await firstRowDialog.getByRole('button', { name: 'Yes' }).click();
    await expect(dialogs).toHaveCount(0);
    // The save goes on after the dialogs close.
    await expect.poll(() => dataGrid.isReady()).toBe(true);

    await testScreenshot(page, 'T1250405-canceled-rows-hidden.png', { element: dataGrid.element });
  });
});
