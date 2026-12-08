import type { DataType } from 'devextreme/ui/filter_builder';
import { expect, test } from '../../../fixtures';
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

  [
    { dataType: 'date', value: 1740441600000 },
    { dataType: 'date', value: '2025-02-25T00:00:00.000Z' },
    { dataType: 'date', value: new Date('2025-02-25T00:00:00.000Z') },
    { dataType: 'datetime', value: 1740441600000 },
    { dataType: 'datetime', value: '2025-02-25T00:00:00.000Z' },
    { dataType: 'datetime', value: new Date('2025-02-25T00:00:00.000Z') },
  ].forEach(({ dataType, value }) => {
    test(`item value text should be correct for dataType: ${dataType} and valueType: ${typeof value}`, async ({ page }) => {
      await createWidget(page, 'dxFilterBuilder', {
        fields: [
          {
            dataField: 'field1',
            dataType: dataType as DataType,
          },
        ],
        value: ['field1', '=', value],
      });

      const filterBuilder = new FilterBuilder(page, DEFAULT_SELECTOR);

      const date = new Date(value);
      const dateString = date.toLocaleDateString();
      const timeString = date.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true, minute: '2-digit' });

      const expectedValue = dataType === 'date' ? dateString : `${dateString}, ${timeString}`;

      await expect(filterBuilder.getField(0).getValueText()).toHaveText(expectedValue);
    });
  });
});
