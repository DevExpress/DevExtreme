import { test } from '../../fixtures';
import { DEFAULT_SELECTOR } from '../../helpers/const';
import { disposeWidget } from '../../helpers/createWidget';
import { testScreenshot } from '../../helpers/screenshots';
import CardView from '../../models/cardView';
import { createCardViewWithPager } from './helpers/createCardViewWithPager';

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
