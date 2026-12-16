import { expect, test } from '../../fixtures';
import { DEFAULT_SELECTOR } from '../../helpers/const';
import { expectClass } from '../../models/internal/classMatcher';
import CardView from '../../models/cardView';
import { createCardViewWithPager } from './helpers/createCardViewWithPager';

const SELECTION_CLASS = 'dx-selection';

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
