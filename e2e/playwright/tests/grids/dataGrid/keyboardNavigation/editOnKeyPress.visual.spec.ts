import { test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget, disposeWidget } from '../../../../helpers/createWidget';
import { testScreenshot } from '../../../../helpers/screenshots';
import DataGrid from '../../../../models/dataGrid';
import { makeRowsViewTemplatesAsync } from '../../helpers/asyncTemplates';

test.describe('Keyboard Navigation - editOnKeyPress', () => {
  test('should render edit cell template without errors', async ({ page }) => {
    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    for (const name of ['input', 'div'] as const) {
      await test.step(`template = ${name}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxDataGrid', (templateName) => {
          const templates = {
            input: () => $('<input>'),
            div: () => $('<div>').text('Hi, I\'m the template!'),
          };

          return {
            dataSource: [
              {
                data_A: 'data_A',
                data_B: 'data_B',
              },
            ],
            columns: [
              {
                dataField: 'data_A',
                editCellTemplate: templates[templateName],
              },
              'data_B',
            ],
            keyboardNavigation: {
              enabled: true,
              editOnKeyPress: true,
              enterKeyDirection: 'column',
            },
            editing: {
              mode: 'cell',
              allowUpdating: true,
              allowAdding: true,
              startEditAction: 'dblClick',
            },
            templatesRenderAsynchronously: true,
          };
        }, DEFAULT_SELECTOR, { arg: name });
        await makeRowsViewTemplatesAsync(page, DEFAULT_SELECTOR);

        const dataCell = dataGrid.getDataCell(0, 0);

        await dataCell.element.click();
        await page.keyboard.press('f');

        await testScreenshot(page, `edit-cell-keypress-with-custom-cell-template_template-${name}.png`, { element: dataGrid.element });
      });
    }
  });
});
