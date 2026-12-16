import { test } from '../../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../../helpers/const';
import { createWidget } from '../../../../../helpers/createWidget';
import { testScreenshot } from '../../../../../helpers/screenshots';
import HtmlEditor from '../../../../../models/htmlEditor';

test.use({ libraries: ['quill'] });

const ADD_IMAGE_POPUP_CONTENT_SELECTOR = '.dx-htmleditor-add-image-popup .dx-overlay-content';
const LONG_FILE_UPLOADER_LABEL_TEXT = 'Drop an image here or click the button to browse';

test.describe('HtmlEditor - common', () => {
  test('TabPanel in HtmlEditor must have correct borders', async ({ page }) => {
    await createWidget(page, 'dxHtmlEditor', {
      height: 600,
      width: 800,
      imageUpload: {
        tabs: ['file', 'url'],
      },
      toolbar: { items: ['image'] },
    });

    const htmlEditor = new HtmlEditor(page, DEFAULT_SELECTOR);

    await htmlEditor.getToolbarItem('image').element.click();

    await testScreenshot(page, 'tabpanel-in-htmleditor.png', {
      element: ADD_IMAGE_POPUP_CONTENT_SELECTOR,
    });
  });

  test('File uploader label container should keep the full dialog width', async ({ page }) => {
    await createWidget(page, 'dxHtmlEditor', {
      height: 600,
      width: 800,
      imageUpload: {
        tabs: ['file'],
        fileUploaderOptions: {
          labelText: LONG_FILE_UPLOADER_LABEL_TEXT,
        },
      },
      toolbar: { items: ['image'] },
    });

    const htmlEditor = new HtmlEditor(page, DEFAULT_SELECTOR);

    await htmlEditor.getToolbarItem('image').element.click();

    await testScreenshot(page, 'htmleditor-add-image-long-file-uploader-label.png', {
      element: ADD_IMAGE_POPUP_CONTENT_SELECTOR,
    });
  });
});
