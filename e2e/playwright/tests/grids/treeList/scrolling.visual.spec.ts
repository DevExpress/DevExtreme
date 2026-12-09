import type { Page } from '@playwright/test';
import type { Properties } from 'devextreme/ui/tree_list';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import TreeList from '../../../models/treeList';
import { waitForScrollHandled } from '../helpers/waitForQueuedTimers';

const scrollWindowTo = (page: Page, position: ScrollToOptions): Promise<void> => page.evaluate(
  (options) => {
    window.scroll(options);
  },
  position,
);

function generateData(rowCount: number): Record<string, unknown>[] {
  const items: Record<string, unknown>[] = [];

  for (let i = 0; i < rowCount; i += 1) {
    items.push({
      ID: i,
      Head_ID: -1,
      Full_Name: 'Ken Samuelson Demo Demo Demo Demo Demo Demo Demo Demo Demo Demo',
      Prefix: 'Dr. Demo Demo Demo Demo Demo Demo Demo Demo Demo Demo',
      Title: 'Ombudsman Demo Demo Demo Demo Demo Demo Demo Demo Demo Demo',
      City: 'St. Louis Demo Demo Demo Demo Demo Demo Demo Demo Demo Demo',
      State: 'Missouri Demo Demo Demo Demo Demo Demo Demo Demo Demo Demo',
      Email: 'kents@dx-email.com Demo Demo Demo Demo Demo Demo Demo Demo Demo Demo',
      Skype: 'kents_DX_skype',
      Mobile_Phone: '(562) 555-9282',
      Birth_Date: '1972-09-11',
      Hire_Date: '2009-04-22',
    });
  }

  return items;
}

test.describe('Virtual Scrolling', () => {
  // T1129106
  test('The vertical scroll bar of the container\'s parent should not be displayed when the grid has no height, virtual scrolling and state storing are enabled', async ({ page }) => {
    await page.evaluate(() => {
      $('#container').wrap('<div id=\'wrapperContainer\' style=\'height: 100%; overflow: auto;\'></div>');
    });

    await page.setViewportSize({ width: 550, height: 700 });

    await createWidget(page, 'dxTreeList', ({ data }): Properties => ({
      dataSource: data,
      rootValue: -1,
      columnMinWidth: 80,
      wordWrapEnabled: true,
      columnAutoWidth: true,
      allowColumnResizing: true,
      keyExpr: 'ID',
      parentIdExpr: 'Head_ID',
      showRowLines: true,
      showBorders: true,
      autoExpandAll: true,
      scrolling: {
        mode: 'virtual',
      },
      stateStoring: {
        enabled: true,
        type: 'custom',
        customSave: () => {},
        // @ts-expect-error synchronous state, which the types don't allow
        customLoad: () => ({
          pageIndex: 50,
        }),
      },
      columns: ['Title', 'Full_Name', 'City', 'State', 'Mobile_Phone', 'Hire_Date'],
    }), DEFAULT_SELECTOR, { arg: { data: generateData(1000) } });

    // arrange, act
    const treeList = new TreeList(page, DEFAULT_SELECTOR);
    const waitForScrollSettled = async (): Promise<void> => {
      await waitForScrollHandled(page);
      await expect.poll(() => treeList.isViewportRowsRenderPending()).toBe(false);
      await expect.poll(() => treeList.hasResizeTimeout()).toBe(false);
    };

    await expect.poll(() => treeList.isReady()).toBe(true);
    await testScreenshot(page, 'T1129106-treelist-virtual-scrolling-1');

    // act
    await scrollWindowTo(page, { top: 10000000 });

    await waitForScrollSettled();
    await testScreenshot(page, 'T1129106-treelist-virtual-scrolling-2');

    // act
    await scrollWindowTo(page, { top: 0 });

    await waitForScrollSettled();
    await testScreenshot(page, 'T1129106-treelist-virtual-scrolling-3');
  });

  test.describe(() => {
    test.use({ browserSize: [800, 800] });

    // T1189118
    test('All items should be selected after select all and scroll down', async ({ page }) => {
      await createWidget(page, 'dxTreeList', {
        dataSource: generateData(100),
        height: 400,
        rootValue: -1,
        columnMinWidth: 80,
        columnAutoWidth: true,
        allowColumnResizing: true,
        keyExpr: 'ID',
        parentIdExpr: 'Head_ID',
        showRowLines: true,
        showBorders: true,
        autoExpandAll: true,
        scrolling: {
          mode: 'virtual',
        },
        selection: {
          allowSelectAll: true,
          mode: 'multiple',
        },
        columns: ['Title', 'Full_Name', 'City'],
      });

      // arrange
      const treeList = new TreeList(page, DEFAULT_SELECTOR);

      // assert
      await expect.poll(() => treeList.isReady()).toBe(true);

      // act
      const selectAllCheckBox = treeList.getHeaders().getHeaderRow(0).getHeaderCell(0).getEditor();

      await selectAllCheckBox.element.click();

      await testScreenshot(page, 'T1189118-treelist-select-all-with-virtual-scrolling-1', { element: treeList.element });

      // act
      await treeList.scrollTo({ top: 300 });

      await testScreenshot(page, 'T1189118-treelist-select-all-with-virtual-scrolling-2', { element: treeList.element });
    });
  });
});
