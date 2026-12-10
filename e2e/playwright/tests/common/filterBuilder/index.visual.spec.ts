import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import FilterBuilder from '../../../models/filterBuilder';
import { fields, filter } from './data';

test.describe('Editing events', () => {
  test('Field dropdown popup', async ({ page }) => {
    await createWidget(page, 'dxFilterBuilder', {
      fields,
      value: filter,
      allowHierarchicalFields: true,
    });

    const filterBuilder = new FilterBuilder(page, DEFAULT_SELECTOR);

    await filterBuilder.getField(0, 'item').element.click();

    await testScreenshot(page, 'field-dropdown.png', { element: filterBuilder.element });
  });

  test('operation dropdown popup', async ({ page }) => {
    await createWidget(page, 'dxFilterBuilder', {
      fields,
      value: filter,
      allowHierarchicalFields: true,
    });

    const filterBuilder = new FilterBuilder(page, DEFAULT_SELECTOR);

    await filterBuilder.getField(0, 'itemOperation').element.click();

    await testScreenshot(page, 'operation-dropdown.png', { element: filterBuilder.element });
  });

  // T1222027
  test('Dropdown Treeview should have no empty space', async ({ page }) => {
    await createWidget(page, 'dxFilterBuilder', {
      fields,
      value: filter,
      allowHierarchicalFields: true,
    });

    const filterBuilder = new FilterBuilder(page, DEFAULT_SELECTOR);

    await filterBuilder.getField(0, 'itemAction').element.click();

    await testScreenshot(page, 'dropdown-space.png', { element: filterBuilder.element });
  });
});
