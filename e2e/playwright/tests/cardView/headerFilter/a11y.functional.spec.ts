import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';

test.describe('HeaderFilter.A11y.Functional', () => {
  test('should open popup by enter if filter icon in the focused state', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        { A: 'A_0' },
        { A: 'A_1' },
        { A: 'A_2' },
      ],
      columns: [{ dataField: 'A', caption: 'LONG_COLUMN_A_CAPTION' }],
      headerFilter: {
        visible: true,
      },
      height: 600,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const firstHeaderItem = cardView
      .getHeaderPanel()
      .getHeaderItem();
    await firstHeaderItem.element.click();
    await page.keyboard.press('Alt+ArrowDown');

    // NOTE: We check list here, because this list rendered inside popup
    const list = cardView.getHeaderFilterList();

    await expect(list.element).toBeAttached();
  });

  test('should return focus on the same icon after the popup closing', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        { A: 'A_0' },
        { A: 'A_1' },
        { A: 'A_2' },
      ],
      columns: [{ dataField: 'A', caption: 'LONG_COLUMN_A_CAPTION' }],
      headerFilter: {
        visible: true,
      },
      height: 600,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const firstHeaderItem = cardView
      .getHeaderPanel()
      .getHeaderItem();
    await firstHeaderItem.element.click();
    await page.keyboard.press('Alt+ArrowDown');

    // NOTE: We check list here, because this list rendered inside popup
    const list = cardView.getHeaderFilterList();
    await expect(list.element).toBeAttached();

    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');

    await expect(firstHeaderItem.element).toBeFocused();
  });
});
