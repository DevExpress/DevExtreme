import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';

test.describe('FileManager', () => {
  test('Custom DropDown width for Material and Fluent themes', async ({ page }) => {
    await createWidget(page, 'dxFileManager', {
      name: 'fileManager',
      fileSystemProvider: [],
      height: 450,
    });

    await page.locator('.dx-filemanager-toolbar-viewmode-item').click();

    await testScreenshot(page, 'drop down width.png', { element: DEFAULT_SELECTOR });
  });

  test('Details view, focused row actions button', async ({ page }) => {
    await createWidget(page, 'dxFileManager', {
      fileSystemProvider: [
        {
          name: 'Documents',
          isDirectory: true,
          dateModified: '2024-01-15T10:00:00Z',
        },
        {
          name: 'report.txt',
          isDirectory: false,
          size: 2048,
          dateModified: '2024-01-16T10:00:00Z',
        },
        {
          name: 'photo.png',
          isDirectory: false,
          size: 10240,
          dateModified: '2024-01-17T10:00:00Z',
        },
      ],
      height: 450,
    });

    const row = page.locator('.dx-filemanager-details .dx-data-row').nth(1);

    await row.waitFor();
    await expect(page.locator('.dx-filemanager-details .dx-loadpanel-content')).toBeHidden();
    await row.click();
    await page.mouse.move(0, 0);

    await testScreenshot(
      page,
      'details view focused row actions button.png',
      { element: DEFAULT_SELECTOR },
    );
  });
});
