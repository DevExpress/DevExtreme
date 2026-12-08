import type { Page } from '@playwright/test';
import { expect, test } from '../../fixtures';
import { DEFAULT_SELECTOR } from '../../helpers/const';
import { createWidget } from '../../helpers/createWidget';
import { expectClass } from '../../models/internal/classMatcher';
import { testScreenshot } from '../../helpers/screenshots';
import CardView from '../../models/cardView';

const SELECTION_CLASS = 'dx-selection';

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
  test('Page index interaction', async ({ page }) => {
    await createCardViewWithPager(page);

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const pager = cardView.getPager();

    await expectClass(pager.getPageSize(0), SELECTION_CLASS);
    await expectClass(pager.getNavPage('6'), SELECTION_CLASS);
    await expect(pager.getInfoText()).toHaveText('Page 6 of 10 (20 items)');
    await expect(cardView.getCard(1).getFieldValueCell('Text')).toHaveText('11');

    // set page index 7
    await pager.getNavPage('7').click();
    await expect(cardView.getCard(1).getFieldValueCell('Text')).toHaveText('13');
    await expect(pager.getInfoText()).toHaveText('Page 7 of 10 (20 items)');

    // navigate to prev page (6)
    await pager.getPrevNavButton().click();
    await expect(pager.getInfoText()).toHaveText('Page 6 of 10 (20 items)');
  });

  [true, false].forEach((remoteOperation) => {
    test(`Runtime filterValue change updates paging when remoteOperations = ${remoteOperation}`, async ({ page }) => {
      await createCardViewWithPager(page, { remoteOperations: remoteOperation });

      const cardView = new CardView(page, DEFAULT_SELECTOR);

      await cardView.apiOption('filterValue', [
        ['value', '=', '1'],
        'or', ['value', '=', '2'],
        'or', ['value', '=', '3'],
        'or', ['value', '=', '4'],
      ]);

      await testScreenshot(page, `filter-value-edit-paging-update-remoteOperations-${remoteOperation}.png`, { element: cardView.element });
    });
  });

  test('Paging after resetting filter', async ({ page }) => {
    await createCardViewWithPager(page, {
      filterPanel: {
        visible: true,
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const pager = cardView.getPager();

    await cardView.apiOption('filterValue', ['text', '=', '0']);

    // only one card should be visible, so Pager is not rendered
    await expect(pager.element).not.toBeAttached();

    await cardView.apiClearFilter();
    await expect(pager.element).toBeAttached();
    await expect(pager.getInfoText()).toHaveText('Page 1 of 10 (20 items)');

    // navigate to next page
    await pager.getNextNavButton().click();
    await expect(cardView.getCard(1).getFieldValueCell('Text')).toHaveText('3');
  });
});
