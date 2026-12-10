import type { DataType } from 'devextreme/ui/filter_builder';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import FilterBuilder from '../../../models/filterBuilder';

test.describe('Editing events', () => {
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
