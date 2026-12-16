import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget, disposeWidget } from '../../../../helpers/createWidget';
import DataGrid from '../../../../models/dataGrid';
import { typeText } from '../../../../helpers/typeText';

test.describe('Validation', () => {
  test('Navigation with tab without saving should not throw an error', async ({ page }) => {
    for (const repaintChangesOnly of [true, false]) {
      await test.step(`repaintChangesOnly: ${repaintChangesOnly}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxDataGrid', {
          dataSource: [{
            id: 1,
            col2: 30,
            col3: 240,
          },
          {
            id: 2,
            col2: 15,
            col3: 120,
          }],
          keyExpr: 'id',
          repaintChangesOnly,
          columnAutoWidth: true,
          showBorders: true,
          paging: {
            enabled: false,
          },
          editing: {
            mode: 'cell',
            allowUpdating: true,
            allowAdding: true,
          },
          columns: [{
            dataField: 'col2',
            validationRules: [{ type: 'required' }],
          }, {
            dataField: 'col3',
            validationRules: [{ type: 'required' }],
          }],
        });

        const grid = new DataGrid(page, DEFAULT_SELECTOR);

        await grid.getDataCell(0, 0).element.click();

        const editor = grid.getDataCell(0, 0).getEditor();

        await typeText(editor.element, '123');
        await page.keyboard.press('Tab');

        await expect(grid.getDataCell(0, 1).getEditor().element).toBeFocused();
      });
    }
  });
});
