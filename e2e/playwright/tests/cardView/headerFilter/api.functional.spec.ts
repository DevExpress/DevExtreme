import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';
import { baseConfig } from './helpers/baseConfig';

test.describe('HeaderFilter.API.Functional', () => {
  test('clearFilter API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const popup = cardView.getHeaderFilterPopup();
    const list = cardView.getHeaderFilterList();
    const doneBtn = popup.getButton(0);
    const firstItem = list.getItem(0);

    await expect(cardView.getCards()).toHaveCount(4);

    await firstItem.element.click();
    await doneBtn.element.click();

    await expect(cardView.getCards()).toHaveCount(1);

    await cardView.apiClearFilter();

    await expect(cardView.getCards()).toHaveCount(4);
  });

  test('getCombinedFilter API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      remoteOperations: true, // NOTE: for more easy match of selector. If local, selector is func
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const popup = cardView.getHeaderFilterPopup();
    const list = cardView.getHeaderFilterList();
    const doneBtn = popup.getButton(0);
    const firstItem = list.getItem(0);

    await expect(cardView.getCards()).toHaveCount(4);

    await firstItem.element.click();
    await doneBtn.element.click();

    await expect(cardView.getCards()).toHaveCount(1);

    await expect.poll(() => cardView.apiGetCombinedFilter()).toEqual(['id', '=', 1]);
  });

  test('groupInterval API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      ...{
        columns: [
          {
            dataField: 'id',
            dataType: 'number',
            headerFilter: {
              groupInterval: 2,
            },
          },
          {
            dataField: 'title',
          },
          {
            dataField: 'name',
          },
          {
            dataField: 'lastName',
          },
        ],
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const popup = cardView.getHeaderFilterPopup();
    const list = cardView.getHeaderFilterList();
    const doneBtn = popup.getButton(0);
    const firstItem = list.getItem(1);

    await expect(cardView.getCards()).toHaveCount(4);

    await firstItem.element.click();
    await doneBtn.element.click();

    await expect(cardView.getCards()).toHaveCount(2);
    await expect(cardView.getCard(0).getFieldValueCell('Id')).toHaveText('2');
    await expect(cardView.getCard(1).getFieldValueCell('Id')).toHaveText('3');
  });
});
