import type { Page } from '@playwright/test';
import { expect, test } from '../../../../fixtures';
import { mockApi } from '../../../../helpers/apiMock';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import PivotGrid from '../../../../models/pivotGrid';

const mockDataApi = (page: Page): Promise<void> => mockApi(page, [{
  url: /\/api\/data\?skip/,
  body: {
    data: [
      { id: 0, label: 'A', value: 10 },
      { id: 1, label: 'B', value: 20 },
      { id: 2, label: 'C', value: 30 },
    ],
  },
  headers: { 'access-control-allow-origin': '*' },
}, {
  url: /\/api\/data\?group/,
  body: {
    data: [
      {
        key: 'A',
        items: null,
        summary: [10],
      },
      {
        key: 'B',
        items: null,
        summary: [20],
      },
      {
        key: 'C',
        items: null,
        summary: [30],
      },
    ],
  },
  headers: { 'access-control-allow-origin': '*' },
}]);

const countDataRequests = (page: Page): { value: number } => {
  const counter = { value: 0 };

  page.on('request', (request) => {
    if (request.url().includes('/api/data')) {
      counter.value += 1;
    }
  });

  return counter;
};

test.describe('pivotGrid_sort', () => {
  test('Should sort without DataSource reload if scrolling mode isn\'t virtual', async ({ page }) => {
    await mockDataApi(page);

    await createWidget(page, 'dxPivotGrid', () => ({
      allowSorting: true,
      fieldPanel: { visible: true },
      dataSource: {
        remoteOperations: true,
        store: (window as any).DevExpress.data.AspNet.createStore({
          key: 'id',
          loadUrl: 'https://api/data',
        }),
        fields: [
          {
            dataField: 'label',
            area: 'column',
          },
          {
            dataField: 'value',
            dataType: 'number',
            area: 'data',
          },
        ],
      },
    }));

    const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);
    const firstColumnCell = pivotGrid.getColumnsArea().getCell(0, 0);

    await expect(firstColumnCell).toHaveText('A');

    const requestCounter = countDataRequests(page);

    await pivotGrid.getColumnHeaderArea().getField().click();

    await expect(firstColumnCell).toHaveText('C');

    expect(requestCounter.value).toBe(0);
  });

  test('Should sort with DataSource reload if scrolling mode is virtual', async ({ page }) => {
    await mockDataApi(page);

    await createWidget(page, 'dxPivotGrid', () => ({
      allowSorting: true,
      fieldPanel: { visible: true },
      scrolling: { mode: 'virtual' },
      dataSource: {
        remoteOperations: true,
        store: (window as any).DevExpress.data.AspNet.createStore({
          key: 'id',
          loadUrl: 'https://api/data',
        }),
        fields: [
          {
            dataField: 'label',
            area: 'column',
          },
          {
            dataField: 'value',
            dataType: 'number',
            area: 'data',
          },
        ],
      },
    }));

    const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);
    const firstColumnCell = pivotGrid.getColumnsArea().getCell(0, 0);

    await expect(firstColumnCell).toHaveText('A');

    const requestCounter = countDataRequests(page);

    await pivotGrid.getColumnHeaderArea().getField().click();

    await expect(firstColumnCell).toHaveText('C');

    expect(requestCounter.value).toBe(1);
  });
});
