import type { Properties } from 'devextreme/ui/data_grid';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import DataGrid from '../../../models/dataGrid';

test.describe('Column chooser', () => {
  test('Column chooser should support string height and width', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      dataSource: [],
      columns: [
        'field1', 'field2', 'field3',
      ],
      width: 700,
      columnChooser: {
        enabled: true,
        height: '400px',
        width: '330px',
      },
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await dataGrid.getHeaderPanel().getColumnChooserButton().click();

    const columnChooserContent = dataGrid.getColumnChooser().content;

    await expect(columnChooserContent).toHaveCSS('height', '400px');
    await expect(columnChooserContent).toHaveCSS('width', '330px');
  });

  test('Should take into account column options change during general option change (T1267471)', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', (): Properties => ({
      dataSource: [
        { id: 0, A: 'A', B: 'B' },
      ],
      keyExpr: 'id',
      columns: ['A', 'B'],
      columnChooser: {
        enabled: true,
        mode: 'select',
      },
      onOptionChanged: ({ component, fullName }) => {
        if (!/columns\[\d+\]\.visible/.test(fullName)) {
          return;
        }

        const visibleColumns = component.getVisibleColumns();
        const [{ dataField: lastColumnDataField }] = visibleColumns;

        if (!lastColumnDataField) {
          return;
        }

        component.columnOption(lastColumnDataField, 'allowHiding', false);
      },
    }));

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const columnChooserBtn = dataGrid.getColumnChooserButton();

    await columnChooserBtn.click();

    const columnChooser = dataGrid.getColumnChooser();
    const lastItemCheckbox = columnChooser.getCheckbox(1);

    await columnChooser.expectCheckboxDisabled(0, false);
    await columnChooser.expectCheckboxDisabled(1, false);

    await lastItemCheckbox.click();

    await columnChooser.expectCheckboxDisabled(0);
    await columnChooser.expectCheckboxDisabled(1, false);
  });

  test('ColumnChooser should receive and render custom texts', async ({ page }) => {
    await page.evaluate(() => {
      (window as any).DevExpress.localization.loadMessages({
        en: {
          'dxDataGrid-columnChooserTitle': 'customTitle',
          'dxDataGrid-columnChooserEmptyText': 'customEmptyText',
        },
      });
    });

    await createWidget(page, 'dxDataGrid', {
      columnChooser: {
        height: '340px',
        enabled: true,
        mode: 'dragAndDrop',
        position: {
          my: 'right top',
          at: 'right bottom',
          of: '.dx-datagrid-column-chooser-button',
        },
      },
      dataSource: [],
      columns: [],
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    await expect.poll(() => dataGrid.isReady()).toBe(true);

    const columnChooserBtn = dataGrid.getColumnChooserButton();
    await columnChooserBtn.click();
    const columnChooser = dataGrid.getColumnChooser();
    const title = columnChooser.getTitle();
    const emptyMessage = columnChooser.getEmptyMessage();

    await expect(title).toHaveText('customTitle', { useInnerText: true });
    await expect(emptyMessage).toHaveText('customEmptyText', { useInnerText: true });
  });
});
