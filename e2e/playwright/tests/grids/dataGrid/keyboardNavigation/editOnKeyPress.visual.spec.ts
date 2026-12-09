import { test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import { testScreenshot } from '../../../../helpers/screenshots';
import DataGrid from '../../../../models/dataGrid';
import { makeRowsViewTemplatesAsync } from '../../helpers/asyncTemplates';

test.describe('Keyboard Navigation - editOnKeyPress', () => {
  (['input', 'div'] as const).forEach((name) => {
    test(`should render edit cell template without errors, template: ${name}`, async ({ page }) => {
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

      const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
      const dataCell = dataGrid.getDataCell(0, 0);

      await dataCell.element.click();
      await page.keyboard.press('f');

      await testScreenshot(page, `edit-cell-keypress-with-custom-cell-template_template-${name}.png`, { element: dataGrid.element });
    });
  });
});
