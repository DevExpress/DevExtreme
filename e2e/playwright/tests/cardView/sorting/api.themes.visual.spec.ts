import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import CardView from '../../../models/cardView';
import { data } from '../helpers/simpleArrayData';

const baseConfig = {
  dataSource: data,
  height: 500,
};

test.describe('CardView - Sorting Behavior', () => {
  test('Sort index API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      columns: [
        {
          dataField: 'id',
        },
        {
          dataField: 'title',
          sortOrder: 'desc',
          sortIndex: 1,
        },
        {
          dataField: 'name',
          sortOrder: 'asc',
          sortIndex: 0,
        },
        {
          dataField: 'lastName',
        },
      ],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await testScreenshot(page, 'cardview_sort_index_api.png', { element: cardView.element });
  });

  test('ShowSortIndexes API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      sorting: {
        showSortIndexes: false,
      },
      columns: [
        {
          dataField: 'id',
        },
        {
          dataField: 'title',
          sortOrder: 'desc',
          sortIndex: 1,
        },
        {
          dataField: 'name',
          sortOrder: 'asc',
          sortIndex: 0,
        },
        {
          dataField: 'lastName',
        },
      ],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await testScreenshot(page, 'cardview_show_sort_indexes_api.png', { element: cardView.element });
  });

  test('AllowSorting API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      sorting: {
        showSortIndexes: false,
      },
      columns: [
        {
          dataField: 'id',
        },
        {
          dataField: 'title',
          sortOrder: 'desc',
          sortIndex: 1,
          allowSorting: false,
        },
        {
          dataField: 'name',
          sortOrder: 'asc',
          sortIndex: 0,
        },
        {
          dataField: 'lastName',
        },
      ],
      height: 500,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await cardView.getHeaderPanel().getHeaderItemByText('Title').element.click();

    await testScreenshot(page, 'cardview_allow_sorting_api.png', { element: cardView.element });
  });

  (['function', 'field'] as const).forEach((calculateSortValueType) => {
    test(`CalculateSortValue API: ${calculateSortValueType}`, async ({ page }) => {
      await createWidget(page, 'dxCardView', ({ config, type }) => ({
        ...config,
        sorting: {
          showSortIndexes: false,
        },
        columns: [
          {
            dataField: 'id',
          },
          {
            dataField: 'title',
            sortOrder: 'asc',
            calculateSortValue: type === 'field'
              ? 'name'
              // eslint-disable-next-line func-names
              : function (rowData: { id: number }) {
                return rowData.id % 3;
              },
          },
          {
            dataField: 'name',
          },
          {
            dataField: 'lastName',
          },
        ],
      }), DEFAULT_SELECTOR, { arg: { config: baseConfig, type: calculateSortValueType } });

      const cardView = new CardView(page, DEFAULT_SELECTOR);

      await testScreenshot(page, `cardview_calculate_sort_value_is_${calculateSortValueType === 'field' ? 'filed' : 'function'}_api.png`, { element: cardView.element });
    });
  });

  test('SortingMethod API', async ({ page }) => {
    await createWidget(page, 'dxCardView', (config) => ({
      ...config,
      sorting: {
        showSortIndexes: false,
      },
      columns: [
        {
          dataField: 'id',
        },
        {
          dataField: 'title',
          sortOrder: 'asc',
          sortingMethod(value1, value2) {
            if (value1 === 'Mr.' && value2 !== 'Mr.') return 1;
            if (value1 !== 'Mr.' && value2 === 'Mr.') return -1;
            return value1.localeCompare(value2);
          },
        },
        {
          dataField: 'name',
        },
        {
          dataField: 'lastName',
        },
      ],
    }), DEFAULT_SELECTOR, { arg: baseConfig });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await testScreenshot(page, 'cardview_sorting_method_api.png', { element: cardView.element });
  });
});
