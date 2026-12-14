import type { Page } from '@playwright/test';
import { test } from '../../fixtures';
import { DEFAULT_SELECTOR } from '../../helpers/const';
import { createWidget, disposeWidget } from '../../helpers/createWidget';
import { testScreenshot } from '../../helpers/screenshots';
import CardView from '../../models/cardView';

const createCardViewWithPager = async (
  page: Page,
  config: Record<string, unknown> = {},
): Promise<void> => {
  const dataSource = Array.from({ length: 20 }, (_, i) => ({ text: i.toString(), value: i }));

  await createWidget(page, 'dxCardView', {
    dataSource,

    // TODO: resolve the situation when colums are not set in config
    // There is the 'Maximum call stack size exceeded' error in this case
    columns: [
      'text',
      'value',
    ],
    paging: {
      pageSize: 2,
      pageIndex: 5,
    },
    pager: {
      showPageSizeSelector: true,
      allowedPageSizes: [2, 3, 4],
      showInfo: true,
      showNavigationButtons: true,
    },
    ...config,
  });
};

test.describe('Pager', () => {
  test('Runtime filterValue change updates paging', async ({ page }) => {
    const cardView = new CardView(page, DEFAULT_SELECTOR);

    for (const remoteOperation of [true, false]) {
      await test.step(`remoteOperations = ${remoteOperation}`, async () => {
        await disposeWidget(page);
        await createCardViewWithPager(page, { remoteOperations: remoteOperation });

        await cardView.apiOption('filterValue', [
          ['value', '=', '1'],
          'or', ['value', '=', '2'],
          'or', ['value', '=', '3'],
          'or', ['value', '=', '4'],
        ]);

        await testScreenshot(page, `filter-value-edit-paging-update-remoteOperations-${remoteOperation}.png`, { element: cardView.element });
      });
    }
  });
});
