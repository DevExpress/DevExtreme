import type { Page } from '@playwright/test';
import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import CardView from '../../../models/cardView';

const visualTest = async (
  page: Page,
  etalonName: string,
  config: Record<string, unknown>,
): Promise<void> => {
  await createWidget(page, 'dxCardView', config);

  const cardView = new CardView(page, DEFAULT_SELECTOR);

  await testScreenshot(
    page,
    etalonName,
    { element: cardView.getHeaderPanel().element },
  );
};

test.describe('CardView - HeaderPanel', () => {
  test('default render', async ({ page }) => {
    await visualTest(page, 'default-render.png', {
      dataSource: [
        {
          id: 0, filedA: 'A_0', filedB: 'B_0', fieldC: 'C_0',
        },
      ],
      width: 600,
    });
  });

  test('render with header filter enabled', async ({ page }) => {
    await visualTest(page, 'header-filter-enabled.png', {
      dataSource: [
        {
          id: 0, filedA: 'A_0', filedB: 'B_0', fieldC: 'C_0',
        },
      ],
      headerFilter: {
        visible: true,
      },
      width: 600,
    });
  });

  test('render with header filter enabled with filter values', async ({ page }) => {
    await visualTest(page, 'header-filter-enabled-with-values.png', {
      dataSource: [
        {
          id: 0, filedA: 'A_0', filedB: 'B_0', fieldC: 'C_0',
        },
      ],
      columns: [
        'id',
        'filedA',
        {
          dataField: 'filedB',
          filterValues: ['B_0'],
        },
        {
          dataField: 'filedC',
          filterValues: ['C_0'],
        },
      ],
      headerFilter: {
        visible: true,
      },
      width: 600,
    });
  });

  test('render with single sorting', async ({ page }) => {
    await visualTest(page, 'single-sorting.png', {
      dataSource: [
        {
          id: 0, filedA: 'A_0', filedB: 'B_0', fieldC: 'C_0',
        },
      ],
      columns: [
        'id',
        'filedA',
        {
          dataField: 'filedB',
          sortOrder: 'asc',
        },
        'fieldC',
      ],
      width: 600,
    });
  });

  test('render with single sorting and header filter enabled', async ({ page }) => {
    await visualTest(page, 'single-sorting-with-header-filter-enabled.png', {
      dataSource: [
        {
          id: 0, filedA: 'A_0', filedB: 'B_0', fieldC: 'C_0',
        },
      ],
      columns: [
        'id',
        'filedA',
        {
          dataField: 'filedB',
          sortOrder: 'asc',
        },
        'fieldC',
      ],
      headerFilter: {
        visible: true,
      },
      width: 600,
    });
  });

  test('render with multiple sorting', async ({ page }) => {
    await visualTest(page, 'multiple-sorting.png', {
      dataSource: [
        {
          id: 0, filedA: 'A_0', filedB: 'B_0', fieldC: 'C_0',
        },
      ],
      columns: [
        'id',
        'filedA',
        {
          dataField: 'filedB',
          sortOrder: 'asc',
          sortIndex: 1,
        },
        {
          dataField: 'filedC',
          sortOrder: 'desc',
          sortIndex: 0,
        },
      ],
      sorting: {
        mode: 'multiple',
      },
      width: 600,
    });
  });

  test('render with multiple sorting and header filter', async ({ page }) => {
    await visualTest(page, 'multiple-sorting-with-header-filter-enabled.png', {
      dataSource: [
        {
          id: 0, filedA: 'A_0', filedB: 'B_0', fieldC: 'C_0',
        },
      ],
      columns: [
        'id',
        'filedA',
        {
          dataField: 'filedB',
          sortOrder: 'asc',
          sortIndex: 1,
        },
        {
          dataField: 'filedC',
          sortOrder: 'desc',
          sortIndex: 0,
        },
      ],
      sorting: {
        mode: 'multiple',
      },
      headerFilter: {
        visible: true,
      },
      width: 600,
    });
  });

  test('render with horizontal scroll', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      columns: [
        {
          dataField: 'A',
          caption: 'First long caption',
        },
        {
          dataField: 'B',
          caption: 'Second long caption',
        },
      ],
      width: 250,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstItem = cardView.getHeaderPanel().getHeaderItem(0);

    await testScreenshot(
      page,
      'render-with-horizontal-scroll.png',
      { element: firstItem.element },
    );
  });

  test('headerPanel column chooser link opens column chooser on click', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      height: 600,
      columns: [
        { dataField: 'Column 1', visible: false },
      ],
      columnChooser: {
        enabled: true,
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const headerPanel = cardView.getHeaderPanel();

    await headerPanel.getColumnChooserLink().click();

    await testScreenshot(page, 'card-view-column-chooser-opened-on-empty-header-panel-link-click.png', { element: cardView.element });
  });
});
