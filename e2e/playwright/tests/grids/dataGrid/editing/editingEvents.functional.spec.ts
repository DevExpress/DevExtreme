import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget, disposeWidget } from '../../../../helpers/createWidget';
import DataGrid from '../../../../models/dataGrid';
import { typeText } from '../../../../helpers/typeText';

interface CancelCase {
  caseName: string;
  cancel: boolean;
  isPromise: boolean;
}

// T1186997
// A canceled change leaves the row as it was, which a check would also see before the grid has
// processed the change: each test waits for the grid first.
const cancelCases: CancelCase[] = [
  { caseName: 'e.cancel = promise:true', cancel: true, isPromise: true },
  { caseName: 'e.cancel = true', cancel: true, isPromise: false },
  { caseName: 'e.cancel = promise:false', cancel: false, isPromise: true },
  { caseName: 'e.cancel = false', cancel: false, isPromise: false },
];

test.describe('Editing events', () => {
  test('onRowUpdating event should be work valid', async ({ page }) => {
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    for (const { caseName, cancel, isPromise } of cancelCases) {
      await test.step(caseName, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxDataGrid', (cancelCase) => ({
          dataSource: [{
            ID: 1,
            FirstName: 'John',
          }],
          columns: [{
            dataField: 'FirstName',
            caption: 'Firs tName',
          }],
          height: 300,
          editing: {
            mode: 'row',
            allowUpdating: true,
          },
          onRowUpdating(e) {
            e.cancel = cancelCase.isPromise
              ? Promise.resolve(cancelCase.cancel)
              : cancelCase.cancel;
          },
        }), DEFAULT_SELECTOR, { arg: { cancel, isPromise } });

        const dataRow = dataGrid.getDataRow(0);

        await dataRow.getCommandCell(1).getEditButton().click();
        await typeText(dataRow.getDataCell(0).getEditor().element, 'test text');
        await dataRow.getCommandCell(1).getSaveButton().click();
        await expect.poll(() => dataGrid.isReady()).toBe(true);

        await expect(dataRow.getCommandCell(1).getSaveButton()).toBeAttached({ attached: cancel });
      });
    }
  });

  test('onRowInserting event should be work valid', async ({ page }) => {
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    for (const { caseName, cancel, isPromise } of cancelCases) {
      await test.step(caseName, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxDataGrid', (cancelCase) => ({
          dataSource: [],
          columns: [{
            dataField: 'FirstName',
            caption: 'Firs tName',
          }],
          height: 300,
          editing: {
            mode: 'row',
            allowAdding: true,
          },
          onRowInserting(e) {
            e.cancel = cancelCase.isPromise
              ? Promise.resolve(cancelCase.cancel)
              : cancelCase.cancel;
          },
        }), DEFAULT_SELECTOR, { arg: { cancel, isPromise } });

        const dataRow = dataGrid.getDataRow(0);

        await dataGrid.getHeaderPanel().getAddRowButton().click();
        await typeText(dataRow.getDataCell(0).getEditor().element, 'test text');
        await dataRow.getCommandCell(1).getSaveButton().click();
        await expect.poll(() => dataGrid.isReady()).toBe(true);

        await expect(dataRow.getDataCell(0).getEditor().element).toBeAttached({ attached: cancel });
        await expect(dataRow.getCommandCell(1).getSaveButton()).toBeAttached({ attached: cancel });
      });
    }
  });

  test('onRowRemoving event should be work valid', async ({ page }) => {
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    for (const { caseName, cancel, isPromise } of cancelCases) {
      await test.step(caseName, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxDataGrid', (cancelCase) => ({
          dataSource: [{
            ID: 1,
            FirstName: 'John',
          }],
          columns: [{
            dataField: 'FirstName',
            caption: 'Firs tName',
          }],
          height: 300,
          editing: {
            mode: 'row',
            allowDeleting: true,
            confirmDelete: false,
          },
          onRowRemoving(e) {
            e.cancel = cancelCase.isPromise
              ? Promise.resolve(cancelCase.cancel)
              : cancelCase.cancel;
          },
        }), DEFAULT_SELECTOR, { arg: { cancel, isPromise } });

        const dataRow = dataGrid.getDataRow(0);

        await dataRow.getCommandCell(1).getDeleteButton().click();
        await expect.poll(() => dataGrid.isReady()).toBe(true);

        await expect(dataRow.element).toBeAttached({ attached: cancel });
      });
    }
  });
});
