import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import FilterBuilder from '../../../models/filterBuilder';

test.describe('FilterBuilder - Field naming', () => {
  // T1253754
  test('FilterBuilder - First field uses the dataField property while subsequent fields use the name property in the filter value', async ({ page }) => {
    await createWidget(page, 'dxFilterBuilder', {
      value: [
        ['dataField1', '<>', 0],
      ],
      fields: [
        { dataField: 'dataField1', name: 'name1' },
        { dataField: 'dataField2', name: 'name2' },
      ],
    });

    const filterBuilder = new FilterBuilder(page, DEFAULT_SELECTOR);

    const expectedValues = [
      [
        ['name1', '<>', 0],
        'and',
        ['name1', 'contains', 'A'],
      ],
      [
        ['name1', '<>', 0],
        'and',
        ['name2', 'contains', 'A'],
      ],
    ];
    await expect.poll(() => filterBuilder.isReady()).toBe(true);

    await filterBuilder.getAddButton().click();
    await expect(FilterBuilder.getPopupTreeViewNode(page, 0)).toBeVisible();
    await FilterBuilder.getPopupTreeViewNode(page, 0).click();
    await expect(filterBuilder.getField(1, 'itemValue').element).toBeAttached();
    await filterBuilder.getField(1, 'itemValue').element.click();
    await page.keyboard.press('A');
    await page.keyboard.press('Enter');

    await expect.poll(() => filterBuilder.option('value')).toEqual(expectedValues[0]);

    await filterBuilder.getField(1, 'item').element.click();
    await expect(FilterBuilder.getPopupTreeViewNode(page, 1)).toBeVisible();
    await FilterBuilder.getPopupTreeViewNode(page, 1).click();
    await expect(filterBuilder.getField(1, 'itemValue').element).toBeAttached();
    await filterBuilder.getField(1, 'itemValue').element.click();
    await page.keyboard.press('A');
    await page.keyboard.press('Enter');

    await expect.poll(() => filterBuilder.option('value')).toEqual(expectedValues[1]);
  });
});
