import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import TreeList from '../../../../models/treeList';
import { getFirstDataRow } from '../../../dataGrid/helpers/getFirstDataRow';
import { typeText } from '../../../dataGrid/helpers/typeText';

test.describe('Treelist - Editing', () => {
  // T1247158
  test('TreeList - Insertafterkey doesn\'t work on children nodes', async ({ page }) => {
    await createWidget(page, 'dxTreeList', () => ({
      dataSource: [
        {
          ID: 1,
          Head_ID: -1,
          Full_Name: 'John Heart',
        },
        {
          ID: 2,
          Head_ID: 1,
          Full_Name: 'Samantha Bright',
        },
      ],
      rootValue: -1,
      keyExpr: 'ID',
      parentIdExpr: 'Head_ID',
      columns: ['Full_Name'],
      editing: {
        mode: 'batch',
        allowAdding: true,
        allowUpdating: true,
        useIcons: true,
      },
      focusedRowEnabled: true,
      expandedRowKeys: [1],
      onKeyDown(e) {
        if (e.event!.ctrlKey && e.event!.key === 'Enter') {
          const currentSelectedParentTaskId = e.component.getNodeByKey(
            e.component.option('focusedRowKey'),
          )?.parent?.key;
          const key = new (window as any).DevExpress.data.Guid().toString();
          const data = { Head_ID: currentSelectedParentTaskId };
          e.component.option('editing.changes', [
            {
              key,
              type: 'insert',
              insertAfterKey: e.component.option('focusedRowKey'),
              data,
            },
          ]);
        }
      },
    }));

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const expectedInsertedRowIndex = 2;

    await treeList.getDataCell(1, 0).element.click();
    await page.keyboard.press('Control+Enter');
    await treeList.getDataRow(expectedInsertedRowIndex).expectInserted();
  });

  test('TreeList - New row should stay visible after editing the parentId column with setCellValue (T1307499)', async ({ page }) => {
    await createWidget(page, 'dxTreeList', () => ({
      dataSource: [{ id: 1, parentId: 0, text: 'item 1' }],
      keyExpr: 'id',
      parentIdExpr: 'parentId',
      editing: {
        allowAdding: true,
      },
      columns: ['id', {
        dataField: 'parentId',
        setCellValue(newData, value) {
          // eslint-disable-next-line no-param-reassign
          newData.parentId = value;
        },
      }, 'text'],
    }));

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const addRowButton = treeList.getHeaderPanel().getAddRowButton();

    await expect.poll(() => treeList.isReady()).toBe(true);

    await addRowButton.click();

    const newRow = getFirstDataRow(treeList);
    const parentIdCellEditor = newRow.getDataCell(1).getEditor();

    await newRow.expectInserted();
    await expect(parentIdCellEditor.element).toHaveValue('0');
    await expect(treeList.getDataRows()).toHaveCount(2);

    await typeText(parentIdCellEditor.element, '1', { replace: true });
    await page.keyboard.press('Tab');

    await expect(parentIdCellEditor.element).toHaveValue('1');
    await expect(treeList.getDataRows()).toHaveCount(2);
  });
});
