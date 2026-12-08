import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';

test.describe('CardView - ColumnChooser.A11y.Functional', () => {
  test('column chooser popup should have aria-label attribute', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      columnChooser: {
        enabled: true,
      },
      columns: ['Column 1'],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const columnChooser = cardView.getColumnChooser();

    await cardView.apiShowColumnChooser();

    await expect(columnChooser.content).toHaveAttribute('aria-label', /./);
  });
});
