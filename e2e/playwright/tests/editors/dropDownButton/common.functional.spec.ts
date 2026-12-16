import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo } from '../../../helpers/domUtils';
import DropDownButton from '../../../models/dropDownButton';

test.describe('Drop Down Button', () => {
  test('Item collection should be updated after direct option changing (T817436)', async ({ page }) => {
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'dropDownButton1');
    await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'dropDownButton2');

    await createWidget(page, 'dxDropDownButton', {
      items: [{ text: 'text1' }, { text: 'text2' }],
      displayExpr: 'text',
    }, '#dropDownButton1');

    await createWidget(page, 'dxDropDownButton', {
      dataSource: [{ text: 'text1' }, { text: 'text2' }],
      displayExpr: 'text',
    }, '#dropDownButton2');

    const dropDownButton1 = new DropDownButton(page, '#dropDownButton1');
    const dropDownButton2 = new DropDownButton(page, '#dropDownButton2');

    await dropDownButton1.element.click();
    const list1 = await dropDownButton1.getList();
    await dropDownButton2.element.click();
    const list2 = await dropDownButton2.getList();

    await list1.getItem().expectDisabled(false);
    await list2.getItem().expectDisabled(false);

    await dropDownButton1.option('items[0].disabled', true);
    await dropDownButton2.option('dataSource[0].disabled', true);

    await dropDownButton1.element.click();
    await list1.getItem().expectDisabled();
    await dropDownButton2.element.click();
    await list2.getItem().expectDisabled();
  });
});
