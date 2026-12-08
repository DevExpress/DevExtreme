import { expect, test } from '../../fixtures';
import { DEFAULT_SELECTOR } from '../../helpers/const';
import { createWidget } from '../../helpers/createWidget';
import CardView from '../../models/cardView';

const UNSAFE_TEXT = '<script>console.log("XSS!")</script>';

test.describe('CardView - Security', () => {
  test('Script inside cell text should not be executed after opening header filter', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      columns: ['caption'],
      headerFilter: {
        visible: true,
      },
      dataSource: [
        { id: 1, caption: UNSAFE_TEXT },
      ],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await cardView.getHeaderPanel().getHeaderItem().getFilterIcon().click();

    await expect(cardView.getHeaderFilterList().getItem(0).element).toHaveText(UNSAFE_TEXT);
  });
});
