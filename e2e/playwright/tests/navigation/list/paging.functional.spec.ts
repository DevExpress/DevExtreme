import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import List from '../../../models/list';

const generateData = (count: number): { id: number }[] => Array.from(
  { length: count },
  (_, i) => ({ id: i + 1 }),
);

test.describe('List', () => {
  test('Should not initiate load next page if not reach the bottom when pullRefreshEnabled is true', async ({ page }) => {
    await createWidget(page, 'dxList', {
      dataSource: {
        store: generateData(12),
        paginate: true,
        pageSize: 2,
      },
      pullRefreshEnabled: true,
      height: 130,
      width: 200,
      pageLoadMode: 'scrollBottom',
      displayExpr: 'id',
    });

    const list = new List(page, DEFAULT_SELECTOR);

    await list.scrollTo(1);

    await expect(list.items).toHaveCount(4);
  });

  test('Should initiate load next page on select last item by keyboard', async ({ page }) => {
    await createWidget(page, 'dxList', {
      dataSource: {
        store: generateData(12),
        paginate: true,
        pageSize: 3,
      },
      pullRefreshEnabled: true,
      height: 160,
      width: 200,
      pageLoadMode: 'scrollBottom',
      displayExpr: 'id',
    });

    const list = new List(page, DEFAULT_SELECTOR);

    await list.focus();

    await expect(list.items).toHaveCount(6);

    for (let i = 0; i < 5; i += 1) {
      await page.keyboard.press('ArrowDown');
    }

    await expect(list.items).toHaveCount(9);
  });
});
