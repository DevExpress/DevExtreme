import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import FilterBuilder from '../../../models/filterBuilder';
import { fields, filter } from './data';

test.describe('Editing events', () => {
  // T1310528
  test('Change value editor to checkbox', { tag: ['@material.blue.light'] }, async ({ page }) => {
    await createWidget(page, 'dxFilterBuilder', (arg) => ({
      ...arg,
      allowHierarchicalFields: true,
      onEditorPreparing: (e) => {
        e.editorName = 'dxCheckBox';
      },
    }), DEFAULT_SELECTOR, { arg: { fields, value: filter } });

    const filterBuilder = new FilterBuilder(page, DEFAULT_SELECTOR);

    await filterBuilder.getField(0, 'itemValue').element.click();

    await testScreenshot(page, 'value-editor-checkbox.png', { element: filterBuilder.element });
  });

  // T1310528
  test('Change value editor to switch', async ({ page }) => {
    await createWidget(page, 'dxFilterBuilder', (arg) => ({
      ...arg,
      allowHierarchicalFields: true,
      onEditorPreparing: (e) => {
        e.editorName = 'dxSwitch';
      },
    }), DEFAULT_SELECTOR, { arg: { fields, value: filter } });

    const filterBuilder = new FilterBuilder(page, DEFAULT_SELECTOR);

    await filterBuilder.getField(0, 'itemValue').element.click();

    await testScreenshot(page, 'value-editor-switch.png', { element: filterBuilder.element });
  });
});
