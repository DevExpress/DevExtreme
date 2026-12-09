import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { dragToElement } from '../../../helpers/dragUtils';
import { testScreenshot } from '../../../helpers/screenshots';
import { isFluent, isMaterialBased } from '../../../helpers/themeUtils';
import List from '../../../models/list';

test.describe('List', () => {
  test('Grouped list can not reorder items (T727360)', async ({ page, theme }) => {
    const data = [
      { group: 'group1', value: '11' },
      { group: 'group1', value: '12' },
      { group: 'group1', value: '13' },
      { group: 'group2', value: '21' },
      { group: 'group2', value: '22' },
      { group: 'group2', value: '23' },
      { group: 'group2', value: '24' },
      { group: 'group2', value: '25' },
      { group: 'group2', value: '26' },
      { group: 'group2', value: '27' },
      { group: 'group2', value: '28' },
      { group: 'group2', value: '29' },
      { group: 'group2', value: '20' },
      { group: 'group3', value: '31' },
      { group: 'group3', value: '32' },
      { group: 'group3', value: '33' },
      { group: 'group3', value: '34' },
      { group: 'group3', value: '35' },
      { group: 'group3', value: '36' },
      { group: 'group3', value: '37' },
      { group: 'group3', value: '38' },
      { group: 'group3', value: '39' },
      { group: 'group3', value: '30' },
    ];

    await createWidget(page, 'dxList', (store) => ({
      dataSource: {
        store,
        group: 'group',
      },
      itemDragging: {
        allowReordering: true,
      },
      collapsibleGroups: true,
      grouped: true,
      itemTemplate: ({ value }: { value: string }, _: number, el: JQuery) => el.append($('<b>').text(value)),
    }), undefined, { arg: data });

    const list = new List(page, DEFAULT_SELECTOR);
    const firstGroup = list.getGroup();
    const secondGroup = list.getGroup(1);
    const thirdGroup = list.getGroup(2);

    await secondGroup.header.click();
    await thirdGroup.header.click();

    await dragToElement(page, firstGroup.getItem().reorderHandle, firstGroup.getItem(1).element);
    await expect(firstGroup.getItem().element).toHaveText(isFluent(theme) ? '11' : '12');
    await expect(firstGroup.getItem(1).element).toHaveText(isFluent(theme) ? '12' : '11');

    await firstGroup.header.click();
    await secondGroup.header.click();

    await dragToElement(page, secondGroup.getItem().reorderHandle, secondGroup.getItem(1).element);
    await expect(secondGroup.getItem().element).toHaveText(isFluent(theme) ? '21' : '22');
    await expect(secondGroup.getItem(1).element).toHaveText(isFluent(theme) ? '22' : '21');

    await secondGroup.header.click();
    await thirdGroup.header.click();

    await dragToElement(page, thirdGroup.getItem().reorderHandle, thirdGroup.getItem(1).element);
    await expect(thirdGroup.getItem().element).toHaveText(isMaterialBased(theme) ? '31' : '32');
    await expect(thirdGroup.getItem(1).element).toHaveText(isMaterialBased(theme) ? '32' : '31');
  });

  test('The delete button should be displayed correctly after the list item focused (T1216108)', async ({ page }) => {
    await createWidget(page, 'dxList', {
      dataSource: [{
        text: 'item 1',
        icon: 'user',
      }],
      allowItemDeleting: true,
      itemDeleteMode: 'static',
    });

    const list = new List(page, DEFAULT_SELECTOR);

    await list.focus();

    await testScreenshot(page, 'List delete button when item is focused.png');
  });

  test('The button icon in custom template should be displayed correctly after the list item focused (T1216108)', async ({ page }) => {
    await createWidget(page, 'dxList', () => ({
      dataSource: [{ text: 'item 1' }],
      itemTemplate: (_: unknown, __: number, element: JQuery) => {
        const button = ($('<div>') as any).dxButton({
          text: 'custom',
          icon: 'home',
        });

        element.append(button);
      },
    }));

    const list = new List(page, DEFAULT_SELECTOR);

    await list.focus();

    await testScreenshot(page, 'List icon in button when item is focused.png');
  });
});
