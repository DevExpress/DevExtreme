import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget, disposeWidget } from '../../../helpers/createWidget';
import { dragToElement } from '../../../helpers/dragUtils';
import CardView from '../../../models/cardView';
import { getCardFieldCaptions } from '../helpers/cardUtils';

const SORTABLE_DRAGGING_SELECTOR = '.dx-sortable-dragging';

const waitForDragEnd = async (page: Page, cardView: CardView): Promise<void> => {
  await expect(page.locator(SORTABLE_DRAGGING_SELECTOR)).toHaveCount(0);
  await expect.poll(() => cardView.isReady()).toBe(true);
};

const dragHeaderColumnToColumnChooser = async (
  page: Page,
  cardView: CardView,
  columnIndex: number,
): Promise<void> => {
  await dragToElement(
    page,
    cardView.getHeaderPanel().getHeaderItem(columnIndex).element,
    cardView.getColumnChooser().content,
  );
  await waitForDragEnd(page, cardView);
};

const dragColumnChooserColumnToHeaderPanel = async (
  page: Page,
  cardView: CardView,
  columnIndex: number,
): Promise<void> => {
  await dragToElement(
    page,
    cardView.getColumnChooser().getColumn(columnIndex),
    cardView.getHeaderPanel().element,
  );
  await waitForDragEnd(page, cardView);
};

interface TestModel {
  name: string;
  hideFirstColumn: (page: Page, cardView: CardView) => Promise<void>;
  showFirstColumn: (page: Page, cardView: CardView) => Promise<void>;
  assertFirstColumnVisible: (cardView: CardView) => Promise<void>;
  assertFirstColumnHidden: (cardView: CardView) => Promise<void>;
  config: Record<string, unknown>;
}

function testsFactory(testModels: TestModel[]): void {
  test('column chooser should work after multiple hide/show actions', async ({ page }) => {
    const cardView = new CardView(page, DEFAULT_SELECTOR);

    for (const testModel of testModels) {
      await test.step(`${testModel.name} mode`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', {
          dataSource: [
            { a: 1, b: 2, c: 3 },
            { a: 1, b: 2, c: 3 },
            { a: 1, b: 2, c: 3 },
          ],
          columns: [
            'a', 'b', 'c',
          ],
          ...testModel.config,
        });

        await cardView.apiShowColumnChooser();
        await testModel.assertFirstColumnVisible(cardView);

        await testModel.hideFirstColumn(page, cardView);
        await testModel.assertFirstColumnHidden(cardView);

        await testModel.showFirstColumn(page, cardView);
        await testModel.assertFirstColumnVisible(cardView);

        await testModel.hideFirstColumn(page, cardView);
        await testModel.assertFirstColumnHidden(cardView);

        await testModel.showFirstColumn(page, cardView);
        await testModel.assertFirstColumnVisible(cardView);
      });
    }
  });
}

test.describe('CardView - ColumnChooser.Functional', () => {
  testsFactory([{
    name: 'select',
    config: {
      columnChooser: {
        enabled: true,
        mode: 'select',
      },
    },
    async hideFirstColumn(_, cardView) {
      await cardView.getColumnChooser().getCheckbox(0).click();
      await expect.poll(() => cardView.isReady()).toBe(true);
    },
    async showFirstColumn(_, cardView) {
      await cardView.getColumnChooser().getCheckbox(0).click();
      await expect.poll(() => cardView.isReady()).toBe(true);
    },
    async assertFirstColumnVisible(cardView) {
      await expect(cardView.getColumnChooser().getColumns()).toHaveCount(3);

      await cardView.getColumnChooser().expectCheckboxChecked(0);
      await cardView.getColumnChooser().expectCheckboxChecked(1);
      await cardView.getColumnChooser().expectCheckboxChecked(2);
    },
    async assertFirstColumnHidden(cardView) {
      await expect(cardView.getColumnChooser().getColumns()).toHaveCount(3);

      await cardView.getColumnChooser().expectCheckboxChecked(0, false);
      await cardView.getColumnChooser().expectCheckboxChecked(1);
      await cardView.getColumnChooser().expectCheckboxChecked(2);
    },
  }, {
    name: 'dragAndDrop',
    config: {
      columnChooser: {
        enabled: true,
        mode: 'dragAndDrop',
      },
    },
    async hideFirstColumn(page, cardView) {
      await dragHeaderColumnToColumnChooser(page, cardView, 0);
    },
    async showFirstColumn(page, cardView) {
      await dragColumnChooserColumnToHeaderPanel(page, cardView, 0);
    },
    async assertFirstColumnVisible(cardView) {
      await expect(cardView.getHeaderPanel().getHeaderItemsElements()).toHaveCount(3);

      await expect(cardView.getHeaderPanel().getHeaderItem(0).element).toHaveText('A');
      await expect(cardView.getHeaderPanel().getHeaderItem(1).element).toHaveText('B');
      await expect(cardView.getHeaderPanel().getHeaderItem(2).element).toHaveText('C');
    },
    async assertFirstColumnHidden(cardView) {
      await expect(cardView.getHeaderPanel().getHeaderItemsElements()).toHaveCount(2);

      await expect(cardView.getHeaderPanel().getHeaderItem(0).element).toHaveText('B');
      await expect(cardView.getHeaderPanel().getHeaderItem(1).element).toHaveText('C');

      await expect(cardView.getColumnChooser().getColumns()).toHaveCount(1);

      await expect(cardView.getColumnChooser().getColumn(0)).toHaveText('A');
    },
  }]);

  test('ColumnChooser should receive and render custom texts', async ({ page }) => {
    await page.evaluate(() => {
      (window as any).DevExpress.localization.loadMessages({
        en: {
          'dxDataGrid-columnChooserTitle': 'customTitle',
          'dxDataGrid-columnChooserEmptyText': 'customEmptyText',
        },
      });
    });

    await createWidget(page, 'dxCardView', {
      dataSource: [],
      keyExpr: 'ID',
      cardsPerRow: 'auto',
      cardMinWidth: 300,
      columnChooser: {
        enabled: true,
        mode: 'dragAndDrop',
        height: '340px',
      },
      columns: [],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const columnChooserBtn = cardView.getColumnChooserButton();
    await columnChooserBtn.click();
    const columnChooser = cardView.getColumnChooser();
    const title = columnChooser.getTitle();
    const emptyMessage = columnChooser.getEmptyMessage();

    await expect(title).toHaveText('customTitle');
    await expect(emptyMessage).toHaveText('customEmptyText');
  });

  test('cards should update when column is hidden via column chooser (select mode) (T1324855)', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        { a: 1, b: 2, c: 3 },
      ],
      columns: ['a', 'b', 'c'],
      columnChooser: {
        enabled: true,
        mode: 'select',
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const initialCaptions = await getCardFieldCaptions(cardView, 3);
    expect(initialCaptions).toEqual(['A', 'B', 'C']);

    await cardView.apiShowColumnChooser();
    await cardView.getColumnChooser().expectCheckboxChecked(0);

    await cardView.getColumnChooser().getCheckbox(0).click();

    const captionsAfterHide = await getCardFieldCaptions(cardView, 2);
    expect(captionsAfterHide).toEqual(['B', 'C']);
    await cardView.getColumnChooser().expectCheckboxChecked(0, false);

    await cardView.getColumnChooser().getCheckbox(0).click();

    const captionsAfterShow = await getCardFieldCaptions(cardView, 3);
    expect(captionsAfterShow).toEqual(['A', 'B', 'C']);
  });

  test('cards should update when column is hidden via column chooser (dragAndDrop mode) (T1324855)', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        { a: 1, b: 2, c: 3 },
      ],
      columns: ['a', 'b', 'c'],
      columnChooser: {
        enabled: true,
        mode: 'dragAndDrop',
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const initialCaptions = await getCardFieldCaptions(cardView, 3);
    expect(initialCaptions).toEqual(['A', 'B', 'C']);

    await cardView.apiShowColumnChooser();

    await dragHeaderColumnToColumnChooser(page, cardView, 0);

    const captionsAfterHide = await getCardFieldCaptions(cardView, 2);
    expect(captionsAfterHide).toEqual(['B', 'C']);

    await dragColumnChooserColumnToHeaderPanel(page, cardView, 0);

    const captionsAfterShow = await getCardFieldCaptions(cardView, 3);
    expect(captionsAfterShow).toEqual(['A', 'B', 'C']);
  });
});
