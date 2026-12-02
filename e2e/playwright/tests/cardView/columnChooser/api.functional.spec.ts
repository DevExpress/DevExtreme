import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';

test.describe('CardView - ColumnChooser.Functional', () => {
  test('public method showColumnChooser', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      columns: ['Column 1'],
      columnChooser: {
        enabled: true,
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const columnChooser = cardView.getColumnChooser();

    await columnChooser.expectOpened(false);

    await cardView.apiShowColumnChooser();
    await columnChooser.expectOpened();
  });

  test('public method hideColumnChooser', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      columns: ['Column 1'],
      columnChooser: {
        enabled: true,
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const columnChooser = cardView.getColumnChooser();

    await cardView.getColumnChooserButton().click();
    await columnChooser.expectOpened();

    await cardView.apiHideColumnChooser();
    await columnChooser.expectOpened(false);
  });
});
