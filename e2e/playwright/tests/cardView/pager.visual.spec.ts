import { test } from '../../fixtures';
import { DEFAULT_SELECTOR } from '../../helpers/const';
import { testScreenshot } from '../../helpers/screenshots';
import CardView from '../../models/cardView';
import { createCardViewWithPager } from './helpers/createCardViewWithPager';

test.describe('Pager', () => {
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
});
