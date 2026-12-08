import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';
import { typeText } from '../../dataGrid/helpers/typeText';
import { baseConfig } from './helpers/baseConfig';

test.describe('CardView - SearchPanel API', () => {
  test('Search panel should filter cards', async ({ page }) => {
    await createWidget(page, 'dxCardView', baseConfig);

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const searchInput = cardView.getSearchBox().input;

    await expect(cardView.getCards()).toHaveCount(4);
    await typeText(searchInput, 'rt');
    await expect(cardView.getCards()).toHaveCount(2);
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Backspace');
    await expect(cardView.getCards()).toHaveCount(4);
  });

  test('Search panel should should take into account calculateFilterExpression', async ({ page }) => {
    await createWidget(page, 'dxCardView', (config) => ({
      ...config,
      columns: [
        {
          dataField: 'id',
          calculateFilterExpression() {
            return [this.dataField, '>', '2'];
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
    }), DEFAULT_SELECTOR, { arg: baseConfig });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const searchInput = cardView.getSearchBox().input;

    await expect(cardView.getCards()).toHaveCount(4);
    await typeText(searchInput, '1');
    await expect(cardView.getCards()).toHaveCount(2);
    await expect(cardView.getCard(0).getFieldValueCell('Last Name')).toHaveText('Reagan');
    await expect(cardView.getCard(1).getFieldValueCell('Last Name')).toHaveText('Sims');
  });
});
