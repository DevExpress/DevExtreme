import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import TagBox from '../../../models/tagBox';

test.describe('TagBox', () => {
  test.describe(() => {
    test.use({ browserSize: [300, 300] });

    test('TagBox with selection controls', async ({ page }) => {
      await createWidget(page, 'dxTagBox', {
        items: [1, 2, 3, 4, 5, 6, 7],
        showSelectionControls: true,
        width: 300,
      });

      const tagBox = new TagBox(page, DEFAULT_SELECTOR);

      // The editor and the body margin are wider than the window. A click scrolls only to its
      // point, so the focus would scroll the page after it, and the drop-down would close on that
      // scroll.
      await tagBox.element.evaluate((element) => {
        element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
      await tagBox.element.click();

      await testScreenshot(page, 'TagBox with selection controls.png');
    });
  });

  test('Placeholder is visible after items option change when value is not chosen (T1099804)', async ({ page }) => {
    await createWidget(page, 'dxTagBox', {
      width: 300,
      placeholder: 'Choose a value',
    });

    const tagBox = new TagBox(page, DEFAULT_SELECTOR);

    await tagBox.option('items', [1, 2, 3]);

    await testScreenshot(page, 'TagBox placeholder if value is not choosen.png', { element: DEFAULT_SELECTOR });
  });
});
