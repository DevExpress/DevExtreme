import type { SingleMultipleAllOrNone } from 'devextreme/common';
import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo, setAttribute } from '../../../helpers/domUtils';
import { testScreenshot } from '../../../helpers/screenshots';

test.describe('Search', () => {
  test('List with search bar appearance', async ({ page }) => {
    await setAttribute(page, DEFAULT_SELECTOR, 'style', 'display: flex; gap: 40px; padding: 8px; width: fit-content;');

    const dataSource = Array.from({ length: 8 }, (_, i) => `Item_${i + 1}`);
    const selectionModes: SingleMultipleAllOrNone[] = ['none', 'single', 'multiple', 'all'];

    for (const mode of selectionModes) {
      await appendElementTo(page, DEFAULT_SELECTOR, 'div', `list-${mode}`);
    }

    for (const mode of selectionModes) {
      await createWidget(page, 'dxList', {
        dataSource,
        height: 400,
        width: 200,
        searchEnabled: true,
        showSelectionControls: true,
        selectionMode: mode,
      }, `#list-${mode}`);
    }

    await testScreenshot(page, 'List with search.png', { element: DEFAULT_SELECTOR });
  });
});
