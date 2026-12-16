import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import DataGrid from '../../../models/dataGrid';
import { typeText } from '../../../helpers/typeText';

test.describe('Header Panel', () => {
  test('Toolbar should render on changing visibility if visibility is false initially', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      showBorders: true,
      toolbar: {
        items: [{
          location: 'before',
          widget: 'dxButton',
          options: {
            text: 'myTestButton',
          },
        }],
        visible: false,
      },
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);

    await expect(dataGrid.getHeaderPanel().element).toBeHidden();

    await dataGrid.option('toolbar.visible', true);

    await expect(dataGrid.getHeaderPanel().element).toBeVisible();
    await expect(dataGrid.getHeaderPanel().element.locator('.dx-button')).toHaveText('myTestButton');

    await dataGrid.option('toolbar.visible', false);

    await expect(dataGrid.getHeaderPanel().element).toBeHidden();
  });

  test('Toolbar should not reset its widget values when changing the disabled property', async ({ page }) => {
    await createWidget(page, 'dxDataGrid', {
      showBorders: true,
      toolbar: {
        items: [{
          widget: 'dxTextBox',
        }],
      },
    });

    const dataGrid = new DataGrid(page, DEFAULT_SELECTOR);
    const toolbar = dataGrid.getToolbar();
    const textBox = toolbar.getItem(0);

    // act
    await typeText(textBox.locator('input'), 'test');

    // assert
    await expect(textBox.locator('input')).toHaveValue('test');

    // act
    await dataGrid.option('toolbar.disabled', false);

    // assert
    await expect(textBox.locator('input')).toHaveValue('test');
  });
});
