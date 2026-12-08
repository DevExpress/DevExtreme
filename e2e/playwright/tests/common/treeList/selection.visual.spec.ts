import { test } from '../../../fixtures';
import { mockApi } from '../../../helpers/apiMock';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import TreeList from '../../../models/treeList';
import ExpandableCell from '../../../models/treeList/expandableCell';
import { typeText } from '../../dataGrid/helpers/typeText';
import { tasksApiMock } from './apiMocks/tasksApiMock';

test.describe('Selection', () => {
  // T1109666
  test('TreeList with selection and boolean data in first column should render right', async ({ page }) => {
    await createWidget(page, 'dxTreeList', {
      dataSource: [
        {
          id: 1, parentId: 0, value: true, value1: 'text',
        },
        {
          id: 2, parentId: 1, value: true, value1: 'text',
        },
        {
          id: 3, parentId: 2, value: true, value1: 'text',
        },
        {
          id: 4, parentId: 3, value: true, value1: 'text',
        },
        {
          id: 5, parentId: 4, value: true, value1: 'text',
        },
        {
          id: 6, parentId: 5, value: true, value1: 'text',
        },
        {
          id: 7, parentId: 6, value: true, value1: 'text',
        },
        {
          id: 8, parentId: 7, value: true, value1: 'text',
        },
      ],
      height: 300,
      width: 400,
      autoExpandAll: true,
      columns: [{
        dataField: 'value',
        width: 100,
      }, {
        dataField: 'value1',
      }],
      selection: {
        mode: 'multiple',
      },
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await testScreenshot(page, 'T1109666-selection', { element: treeList.element });
  });

  // T1264312
  test('TreeList restore selection after the search panel has cleared', async ({ page }) => {
    await mockApi(page, tasksApiMock);
    await createWidget(page, 'dxTreeList', () => ({
      dataSource: (window as any).DevExpress.data.AspNet.createStore({
        key: 'Task_ID',
        loadUrl: 'https://api/data',
      }),
      selection: { mode: 'multiple', recursive: true, allowSelectAll: false },
      remoteOperations: { filtering: true, sorting: true, grouping: true },
      parentIdExpr: 'Task_Parent_ID',
      hasItemsExpr: 'Has_Items',
      searchPanel: {
        visible: true,
      },
      headerFilter: {
        visible: true,
      },
      showRowLines: true,
      showBorders: true,
      columnWidth: 180,
      columns: [{
        dataField: 'Task_Subject',
        width: 300,
      }, {
        dataField: 'Task_Assigned_Employee_ID',
        caption: 'Assigned',
      }, {
        dataField: 'Task_Status',
        caption: 'Status',
      }, {
        dataField: 'Task_Start_Date',
        caption: 'Start Date',
        dataType: 'date',
      }, {
        dataField: 'Task_Due_Date',
        caption: 'Due Date',
        dataType: 'date',
      },
      ],
    }));

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const dataRow = treeList.getDataRow(0);
    const expandableCell = new ExpandableCell(dataRow.getDataCell(0));
    const searchBox = treeList.getSearchBox();

    await dataRow.getSelectCheckBox().click();
    await dataRow.expectSelected();
    await expandableCell.getExpandButton().click();
    await expandableCell.expectExpanded();
    await testScreenshot(page, 'T1264312-selection-checked-all', { element: treeList.element });

    await expandableCell.getCollapseButton().click();
    await typeText(searchBox.input, 'google');
    await expandableCell.expectExpanded();
    await testScreenshot(page, 'T1264312-selection-checked-searched', { element: treeList.element });

    await dataRow.getSelectCheckBox().click();
    await dataRow.expectSelected(false);
    await testScreenshot(page, 'T1264312-selection-unchecked-searched', { element: treeList.element });

    await searchBox.getClearButton().click();
    await expandableCell.getExpandButton().click();
    await expandableCell.expectExpanded();
    await testScreenshot(page, 'T1264312-selection-unchecked-all.png', { element: treeList.element });
  });
});
