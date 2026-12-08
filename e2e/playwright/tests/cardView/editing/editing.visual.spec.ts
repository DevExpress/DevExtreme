import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import CardView from '../../../models/cardView';
import { columns, data } from '../helpers/simpleArrayData';

const baseConfig = {
  columns,
  dataSource: data,
  keyExpr: 'id',
  editing: {
    allowUpdating: true,
    allowDeleting: true,
    allowAdding: true,
  },
};

test.describe('CardView - Editing', () => {
  test.use({ browserSize: [1100, 700] });

  test('default render', async ({ page }) => {
    await createWidget(page, 'dxCardView', baseConfig);

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await testScreenshot(page, 'editing-default-render.png', { element: cardView.element });
  });

  test('render of add card popup', async ({ page }) => {
    await createWidget(page, 'dxCardView', baseConfig);

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await cardView.getToolbar().getAddButton().element.click();
    await testScreenshot(page, 'editing-popup-add.png', { element: cardView.element });
  });

  test('render of edit card popup', async ({ page }) => {
    await createWidget(page, 'dxCardView', baseConfig);

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await cardView.getCard(0).getToolbarItem(0).click();
    await testScreenshot(page, 'editing-popup-edit.png', { element: cardView.element });
  });
});
