import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { insertStylesheetRulesToPage } from '../../../helpers/domUtils';
import { scrollIntoView } from '../../../helpers/dragUtils';
import FilterBuilder from '../../../models/filterBuilder';
import { fields, filter } from './data';

test.describe('Filter Builder Scrolling Test', () => {
  // T1273328 > T1294239
  test('FilterBuilder - The field drop-down closes with the page scroll', async ({ page }) => {
    await insertStylesheetRulesToPage(page, `${DEFAULT_SELECTOR} {height: 150px; overflow: scroll;}`);

    await createWidget(page, 'dxFilterBuilder', {
      fields,
      value: filter,
    });

    const filterBuilder = new FilterBuilder(page, DEFAULT_SELECTOR);

    await expect.poll(() => filterBuilder.isReady()).toBe(true);

    await filterBuilder.getItem('operation').first().click();
    await scrollIntoView(filterBuilder.getItem('operation', 4));

    await expect(FilterBuilder.getPopupTreeView(page)).toHaveCount(0);
  });
});
