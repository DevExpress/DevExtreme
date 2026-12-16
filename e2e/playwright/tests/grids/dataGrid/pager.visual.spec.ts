import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import DataGrid from '../../../models/dataGrid';
import { expectClass } from '../../../models/internal/classMatcher';
import TextBox from '../../../models/textBox';
import { typeText } from '../../../helpers/typeText';

const SELECTION_CLASS = 'dx-selection';

async function createDataGridWithPager(page: Page): Promise<void> {
  const dataSource = Array.from({ length: 100 }, (_, room) => ({ name: 'Alex', phone: '555555', room }));
  return createWidget(page, 'dxDataGrid', {
    dataSource,
    columns: ['name', 'phone', 'room'],
    paging: {
      pageSize: 5,
      pageIndex: 5,
    },
    pager: {
      showPageSizeSelector: true,
      allowedPageSizes: [5, 10, 20],
      showInfo: true,
      showNavigationButtons: true,
    },
  });
}

test.describe('Pager', () => {
  test('Full size pager', async ({ page }) => {
    await createDataGridWithPager(page);

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const pager = dataGrid.getPager();

    await page.setViewportSize({ width: 900, height: 600 });
    // page size 5 selected
    await expectClass(pager.getPageSize(0), SELECTION_CLASS);
    // page 6 selected
    await expectClass(pager.getNavPage('6'), SELECTION_CLASS);
    await expect(pager.getInfoText()).toHaveText('Page 6 of 20 (100 items)');
    await expect(dataGrid.getDataCell(29, 2).element).toHaveText('29');
    // set page size to 10
    await pager.getPageSize(1).click();
    await expect(dataGrid.getDataCell(10 * 6 - 1, 2).element).toHaveText('59');
    // set page index 7
    await pager.getNavPage('7').click();
    await expect(dataGrid.getDataCell(10 * 7 - 1, 2).element).toHaveText('69');
    await expect(pager.getInfoText()).toHaveText('Page 7 of 10 (100 items)');
    // navigate to prev page (6)
    await pager.getPrevNavButton().click();
    await expect(pager.getInfoText()).toHaveText('Page 6 of 10 (100 items)');
    // navigate to next page (7)
    await pager.getNextNavButton().click();
    await expect(pager.getInfoText()).toHaveText('Page 7 of 10 (100 items)');

    await testScreenshot(page, 'pager-full-allpages.png');
  });

  test.describe(() => {
    test.use({ browserSize: [350, 600] });

    test('Compact pager', async ({ page }) => {
      await createDataGridWithPager(page);

      const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
      const pager = dataGrid.getPager();
      const pageSizeWidget = pager.getPageSizeSelectBox();
      const pageIndexWidget = new TextBox(page, pager.getPageIndexWidget());

      await typeText(pageIndexWidget.input, '7', { replace: true });
      await pageSizeWidget.dropDownButton.click();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect(pageSizeWidget.input).toHaveValue('10');
      await expect(dataGrid.getDataCell(10 * 7 - 1, 2).element).toHaveText('69');

      await testScreenshot(page, 'pager-compact.png');
    });
  });

  test('Resize', async ({ page }) => {
    await createDataGridWithPager(page);

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const pagerElement = dataGrid.getPager().element;

    await page.setViewportSize({ width: 700, height: 600 });
    await testScreenshot(page, 'pager-resize-large.png', { element: pagerElement });
    await page.setViewportSize({ width: 600, height: 600 });
    await testScreenshot(page, 'pager-resize-large-noinfo.png', { element: pagerElement });
    await page.setViewportSize({ width: 350, height: 600 });
    await testScreenshot(page, 'pager-resize-small.png', { element: pagerElement });
    await page.setViewportSize({ width: 600, height: 600 });
    await testScreenshot(page, 'pager-resize-large-noinfo-enlarge.png', { element: pagerElement });
    await page.setViewportSize({ width: 700, height: 600 });
    await testScreenshot(page, 'pager-resize-large-enlarge.png', { element: pagerElement });
  });

  test('Resize without navigation buttons', async ({ page }) => {
    await createDataGridWithPager(page);

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    await dataGrid.option('pager.showNavigationButtons', false);
    const pagerElement = dataGrid.getPager().element;

    await page.setViewportSize({ width: 700, height: 600 });
    await testScreenshot(page, 'pager-resize-nobutton-large.png', { element: pagerElement });
    await page.setViewportSize({ width: 540, height: 600 });
    await testScreenshot(page, 'pager-resize-nobutton-large-noinfo.png', { element: pagerElement });
    await page.setViewportSize({ width: 350, height: 600 });
    await testScreenshot(page, 'pager-resize-nobutton-small.png', { element: pagerElement });
    await page.setViewportSize({ width: 540, height: 600 });
    await testScreenshot(page, 'pager-resize-nobutton-large-noinfo-enlarge.png', { element: pagerElement });
    await page.setViewportSize({ width: 700, height: 600 });
    await testScreenshot(page, 'pager-resize-nobutton-large-enlarge.png', { element: pagerElement });
  });

  test.describe(() => {
    test.use({ browserSize: [700, 600] });

    test('Compact pager (T1057735)', async ({ page }) => {
      await createWidget(page, 'dxDataGrid', {
        dataSource: [{ id: 1, name: 'test' }],
        keyExpr: 'id',
        paging: {
          pageSize: 10,
        },
        pager: {
          visible: true,
          allowedPageSizes: [5, 10, 'all'],
          showPageSizeSelector: true,
          showInfo: true,
          showNavigationButtons: true,
          displayMode: 'compact',
        },
      });

      const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
      const pagerElement = dataGrid.getPager().element;

      await testScreenshot(page, 'compact-pager.png', { element: pagerElement });
    });
  });
});
