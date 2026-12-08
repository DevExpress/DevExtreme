import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { dragToElement } from '../../../helpers/dragUtils';
import TreeList from '../../../models/treeList';
import ExpandableCell from '../../../models/treeList/expandableCell';
import { collectWarnings } from '../../dataGrid/helpers/consoleWarnings';
import { waitForScrollHandled } from '../../dataGrid/helpers/waitForQueuedTimers';

const tasksT1228650 = [{
  Task_ID: 1,
  Task_Subject: 'Plans 2015',
  Task_Parent_ID: 0,
}, {
  Task_ID: 2,
  Task_Subject: 'Health Insurance',
  Task_Parent_ID: 1,
}, {
  Task_ID: 3,
  Task_Subject: 'Training',
  Task_Parent_ID: 2,
}];

test.describe('Row dragging', () => {
  test('TreeList - Expand/collapse mechanism breaks after dragging action in the space between the last row and the border (T1228650)', async ({ page }) => {
    await createWidget(page, 'dxTreeList', {
      dataSource: tasksT1228650,
      keyExpr: 'Task_ID',
      parentIdExpr: 'Task_Parent_ID',
      height: 200,
      wordWrapEnabled: true,
      showBorders: true,
      columnFixing: {
        // @ts-expect-error private option
        legacyMode: true,
      },
      columns: [
        {
          dataField: 'test',
          dataType: 'boolean',
        },
        {
          dataField: 'Task_Subject',
          fixed: true,
          fixedPosition: 'right',
        },
      ],
      showColumnLines: true,
      rowDragging: {
        allowDropInsideItem: true,
        allowReordering: false,
        showDragIcons: false,
        group: 'none',
      },
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const dataRow = treeList.getDataRow(0);
    const expandButton = new ExpandableCell(dataRow.getDataCell(0)).getExpandButton();
    const freeSpaceRow = treeList.getFreeSpaceRow();

    await dragToElement(page, freeSpaceRow, dataRow.element);
    await expandButton.click();
    await expect(treeList.getDataRow(1).element).toBeAttached();
  });

  [undefined, 200].forEach((height) => {
    test(`TreeList - The W1025 warning occurs when dragging a row (height: ${height ?? 'not set'}). (T1280519)`, async ({ page }) => {
      const warnings = collectWarnings(page, 'W1025');

      await createWidget(page, 'dxTreeList', {
        height,
        scrolling: {
          mode: 'virtual',
        },
        dataSource: tasksT1228650,
        keyExpr: 'Task_ID',
        parentIdExpr: 'Task_Parent_ID',
        rowDragging: {
          allowReordering: true,
        },
      });

      const treeList = new TreeList(page, DEFAULT_SELECTOR);

      await expect.poll(() => treeList.isReady()).toBe(true);

      await treeList.moveRow(0, 10, 10, true);

      // The dragged row is shown by a tree list of its own, the drag view. It has no height and
      // scrolls virtually by default, so it would warn as it sizes itself over the next frames
      // and timers: the check waits for both.
      await expect(page.locator(`.${treeList.addWidgetPrefix('dragview')}`)).toBeAttached();
      await waitForScrollHandled(page);

      expect(warnings.length > 0).toBe(height === undefined);
    });
  });
});
