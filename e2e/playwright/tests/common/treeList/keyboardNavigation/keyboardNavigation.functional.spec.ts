import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR, OTHER_CONTAINER_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import Button from '../../../../models/button';
import TreeList from '../../../../models/treeList';

test.describe('Keyboard Navigation - common', () => {
  test('TreeList - Selection CheckBox in a data row isn\'t navigable with Tab button if this CheckBox was focused manually (T1207467)', async ({ page }) => {
    await createWidget(page, 'dxTreeList', {
      dataSource: [
        {
          id: 1, parentId: 0, name: 'Name 1', age: 19,
        },
        {
          id: 2, parentId: 1, name: 'Name 2', age: 11,
        },
        {
          id: 3, parentId: 0, name: 'Name 3', age: 15,
        },
      ],
      keyExpr: 'id',
      parentIdExpr: 'parentId',
      showBorders: true,
      selection: {
        mode: 'multiple',
        recursive: false,
      },
      columns: ['id', 'name', 'age'],
    });

    await createWidget(page, 'dxButton', () => ({
      text: 'Focus',
      onClick() {
        const checkbox = $('.dx-checkbox:visible')[1];
        if (checkbox) {
          checkbox.focus();
        }
      },
    }), OTHER_CONTAINER_SELECTOR);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const focusButton = new Button(page, OTHER_CONTAINER_SELECTOR);
    const expectedFocusedCell = treeList.getDataCell(0, 2);

    await focusButton.element.click();
    await treeList.getDataCell(0, 0).expectFocusVisible();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');

    await expectedFocusedCell.expectFocusVisible();
  });

  test('TreeList - Template button in a data row isn\'t navigable with Tab button if this button was focused manually (T1207467)', async ({ page }) => {
    await createWidget(page, 'dxTreeList', () => ({
      dataSource: [
        {
          id: 1, parentId: 0, name: 'Name 1', age: 19,
        },
        {
          id: 2, parentId: 1, name: 'Name 2', age: 11,
        },
        {
          id: 3, parentId: 0, name: 'Name 3', age: 15,
        },
      ],
      keyExpr: 'id',
      parentIdExpr: 'parentId',
      showBorders: true,
      selection: {
        mode: 'multiple',
        recursive: false,
      },
      columns: [{
        dataField: 'id',
      }, {
        dataField: 'name',
        cellTemplate(container) {
          const button = document.createElement('button');
          button.innerText = 'select';
          container.append(button);
        },
      }, 'age'],
    }));

    await createWidget(page, 'dxButton', () => ({
      text: 'Focus',
      onClick() {
        const btn = $('button')[0];
        if (btn) {
          btn.focus();
        }
      },
    }), OTHER_CONTAINER_SELECTOR);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const focusButton = new Button(page, OTHER_CONTAINER_SELECTOR);
    const expectedFocusedCell = treeList.getDataCell(0, 2);

    await focusButton.element.click();
    await treeList.getDataCell(0, 1).expectFocusVisible();
    await page.keyboard.press('Tab');

    await expectedFocusedCell.expectFocusVisible();
  });

  test('TreeList - Keyboard navigation on Expand/Collapse buttons is broken if the mouse used before (T1234949)', async ({ page }) => {
    await createWidget(page, 'dxTreeList', {
      dataSource: [
        {
          Task_ID: 1,
          Task_Subject: 'Plans 2015',
          Task_Parent_ID: 0,
        },
        {
          Task_ID: 2,
          Task_Subject: 'Health Insurance',
          Task_Parent_ID: 1,
        },
      ],
      keyExpr: 'Task_ID',
      parentIdExpr: 'Task_Parent_ID',
      columns: [
        {
          dataField: 'Task_Subject',
        },
        {
          dataField: 'Task_Assigned_Employee_ID',
        },
      ],
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const target = treeList.getDataRow(0).getDataCell(0);

    await treeList.getDataRow(0).getDataCell(0).element.locator(':scope > *').first().click();

    // The point lies below the grid, so a real pointer clicks the page there.
    const containerBox = await treeList.getContainer().boundingBox();
    await page.mouse.click(containerBox!.x + 100, containerBox!.y + 600);

    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');

    await expect(target.element).toBeFocused();
  });
});
