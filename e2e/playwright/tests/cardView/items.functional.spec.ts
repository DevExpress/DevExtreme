import { expect, test } from '../../fixtures';
import { DEFAULT_SELECTOR } from '../../helpers/const';
import { createWidget } from '../../helpers/createWidget';
import CardView from '../../models/cardView';

test.describe('CardView - Items functional', () => {
  test('Column should show data from calculateDisplayValue if function\'s result has other dataType', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      columns: [{
        dataField: 'activity',
        columnType: 'number',
        calculateDisplayValue(e: { activity: number }) {
          return `activity ${e.activity}`;
        },
      }],
      dataSource: [
        { id: 1, activity: 1 },
      ],
      keyExpr: 'id',
    }));

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const valueCell = cardView.getCard().getFieldValueCell('Activity');

    await expect(valueCell).toHaveText('activity 1');
  });
});
