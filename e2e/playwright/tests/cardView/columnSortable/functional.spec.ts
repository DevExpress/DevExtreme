import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget, disposeWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';
import TreeView from '../../../models/treeView';
import { typeText } from '../../../helpers/typeText';
import { getCardFieldCaptions } from '../helpers/cardUtils';
import {
  arrayMoveToGap,
  dragToColumnChooser,
  dragToHeaderPanel,
  expectColumns,
  getColumnItem,
  triggerDragStart,
  triggerDragEnd,
  SELECTORS,
} from './utils';

test.describe('CardView - ColumnSortable.Functional', () => {
  test('header column is draggable', async ({ page }) => {
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const columnElement = cardView.getHeaderPanel().getHeaderItem(0).element;

    for (const { allowColumnReordering, allowReordering, result } of [
      { allowColumnReordering: false, allowReordering: false, result: false },
      { allowColumnReordering: false, allowReordering: true, result: false },
      { allowColumnReordering: true, allowReordering: false, result: false },
      { allowColumnReordering: true, allowReordering: true, result: true },
    ]) {
      await test.step(`${result}, when allowColumnReordering: ${allowColumnReordering}, allowReordering: ${allowReordering}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', {
          allowColumnReordering,
          columns: [{
            dataField: 'test',
            allowReordering,
          }],
        });

        await triggerDragStart(columnElement);

        try {
          const draggingElement = page.locator(SELECTORS.dragging);

          if (result) {
            await expect(draggingElement).toBeAttached();
          } else {
            await expect(draggingElement).not.toBeAttached();
          }
        } finally {
          await triggerDragEnd(columnElement);
        }
      });
    }
  });

  test('headerPanel column is draggable when allowReodering: false', async ({ page }) => {
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const columnElement = cardView.getHeaderPanel().getHeaderItem(0).element;

    for (const { columnChooserMode, allowHiding, result } of [
      { columnChooserMode: 'dragAndDrop', allowHiding: false, result: false },
      { columnChooserMode: 'dragAndDrop', allowHiding: true, result: true },
      { columnChooserMode: 'select', allowHiding: false, result: false },
      { columnChooserMode: 'select', allowHiding: true, result: false },
    ]) {
      await test.step(`${result}, when allowHiding: ${allowHiding}, columnChooserMode: ${columnChooserMode}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', {
          allowColumnReordering: true,
          columns: [{
            dataField: 'test',
            allowReordering: false,
            allowHiding,
          }],
          columnChooser: {
            enabled: true,
            mode: columnChooserMode as 'dragAndDrop' | 'select',
          },
        });

        await cardView.apiShowColumnChooser();

        await triggerDragStart(columnElement);

        try {
          const draggingElement = page.locator(SELECTORS.dragging);

          if (result) {
            await expect(draggingElement).toBeAttached();
          } else {
            await expect(draggingElement).not.toBeAttached();
          }
        } finally {
          await triggerDragEnd(columnElement);
        }
      });
    }
  });

  [0, 1, 2, 3].forEach((columnIndex) => {
    test(`drag from headerPanel to headerPanel: from index ${columnIndex}`, async ({ page }) => {
      const cardView = new CardView(page, DEFAULT_SELECTOR);
      const columnElement = getColumnItem(cardView, columnIndex);

      for (const gapIndex of [0, 1, 2, 3, 4]) {
        await test.step(`to index ${gapIndex}`, async () => {
          await disposeWidget(page);
          await createWidget(page, 'dxCardView', {
            allowColumnReordering: true,
            columns: ['Column 0', 'Column 1', 'Column 2', 'Column 3'],
          });

          const columnIndices = [0, 1, 2, 3];
          const expectedColumns = arrayMoveToGap(columnIndices, columnIndex, gapIndex);

          // dropping next to the dragged column is a no-op, so no placeholder appears
          const isNoOp = gapIndex === columnIndex || gapIndex === columnIndex + 1;

          await dragToHeaderPanel(page, cardView, columnElement, gapIndex, isNoOp);

          await expectColumns(cardView, expectedColumns);
        });
      }
    });
  });

  [0, 1].forEach((columnIndex) => {
    test(`drag from columnChooser to headerPanel: from index ${columnIndex}`, async ({ page }) => {
      const cardView = new CardView(page, DEFAULT_SELECTOR);
      const columnElement = getColumnItem(cardView, columnIndex, 'columnChooser');

      for (const gapIndex of [0, 1, 2]) {
        await test.step(`to index ${gapIndex}`, async () => {
          await disposeWidget(page);
          await createWidget(page, 'dxCardView', {
            allowColumnReordering: true,
            columns: [
              { dataField: 'Column 0', visible: false },
              { dataField: 'Column 1', visible: false },
              { dataField: 'Column 2' },
              { dataField: 'Column 3' },
            ],
          });

          await cardView.apiShowColumnChooser();

          await dragToHeaderPanel(page, cardView, columnElement, gapIndex);

          const headerPanelColumns = [2, 3];
          headerPanelColumns.splice(gapIndex, 0, columnIndex);

          const chooserColumns = [0, 1].filter((c) => c !== columnIndex);

          await expectColumns(cardView, headerPanelColumns);
          await expectColumns(cardView, chooserColumns, 'columnChooser');
        });
      }
    });
  });

  test('drag from headerPanel to columnChooser', async ({ page }) => {
    const cardView = new CardView(page, DEFAULT_SELECTOR);

    for (const columnIndex of [0, 1, 2, 3]) {
      await test.step(`from index ${columnIndex}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', {
          allowColumnReordering: true,
          columns: [
            { dataField: 'Column 0' },
            { dataField: 'Column 1' },
            { dataField: 'Column 2' },
            { dataField: 'Column 3' },
            { dataField: 'Column 4', visible: false },
          ],
        });

        await cardView.apiShowColumnChooser();

        const columnElement = getColumnItem(cardView, columnIndex);

        await dragToColumnChooser(page, columnElement);

        const chooserColumns = [columnIndex, 4];
        const headerPanelColumns = [0, 1, 2, 3, 4].filter((c) => !chooserColumns.includes(c));

        await expectColumns(cardView, headerPanelColumns);
        await expectColumns(cardView, chooserColumns, 'columnChooser');
      });
    }
  });

  [
    [
      { gapIndex: 0, result: false },
      { gapIndex: 1, result: true },
      { gapIndex: 2, result: true },
      { gapIndex: 3, result: true },
      { gapIndex: 4, result: true },
    ],
    [
      { gapIndex: 5, result: false },
      { gapIndex: 6, result: true },
      { gapIndex: 7, result: true },
      { gapIndex: 8, result: true },
      { gapIndex: 9, result: false },
    ],
  ].forEach((cases) => {
    const firstGapIndex = cases[0].gapIndex;
    const lastGapIndex = cases[cases.length - 1].gapIndex;

    test(`drag from headerPanel to headerPanel: with unreordarable columns when dragging to indexes ${firstGapIndex}-${lastGapIndex}`, async ({ page }) => {
      const draggingColumnIndex = 2;
      const cardView = new CardView(page, DEFAULT_SELECTOR);
      const columnElement = getColumnItem(cardView, draggingColumnIndex);

      for (const { gapIndex, result } of cases) {
        await test.step(`to index: ${gapIndex}`, async () => {
          await disposeWidget(page);
          await createWidget(page, 'dxCardView', {
            allowColumnReordering: true,
            columns: [
              { dataField: 'Column 0', allowReordering: false },
              { dataField: 'Column 1' },
              { dataField: 'Column 2' },
              { dataField: 'Column 3' },
              { dataField: 'Column 4', allowReordering: false },
              { dataField: 'Column 5', allowReordering: false },
              { dataField: 'Column 6' },
              { dataField: 'Column 7' },
              { dataField: 'Column 8', allowReordering: false },
            ],
          });

          const columnIndices = [0, 1, 2, 3, 4, 5, 6, 7, 8];
          const expectedColumns = result
            ? arrayMoveToGap(columnIndices, draggingColumnIndex, gapIndex)
            : columnIndices;

          // dropping next to the dragged column is a no-op, so no placeholder appears
          const isNoOp = gapIndex === draggingColumnIndex || gapIndex === draggingColumnIndex + 1;

          await dragToHeaderPanel(page, cardView, columnElement, gapIndex, isNoOp);

          await expectColumns(cardView, expectedColumns);
        });
      }
    });
  });

  test('drag from columnChooser to headerPanel: when columnChooser.sortOrder is defined', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      allowColumnReordering: true,
      columns: [
        { dataField: 'Column 0' },
        { dataField: 'Column 1' },
        { dataField: 'Column 2', visible: false },
        { dataField: 'Column 3', visible: false },
      ],
      columnChooser: {
        enabled: true,
        mode: 'dragAndDrop',
        sortOrder: 'desc',
      },
    });

    const expectedColumns = [0, 1, 3];

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const columnElement = getColumnItem(cardView, 0, 'columnChooser');

    await cardView.apiShowColumnChooser();

    await dragToHeaderPanel(page, cardView, columnElement, 2);

    await expectColumns(cardView, expectedColumns);
  });

  test('drag from columnChooser to headerPanel: when columnChooser searchPanel has value', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      allowColumnReordering: true,
      columns: [
        { dataField: 'Column 0' },
        { dataField: 'Column 1' },
        { dataField: 'Column 2', visible: false },
        { dataField: 'Column 3', visible: false },
      ],
      columnChooser: {
        enabled: true,
        mode: 'dragAndDrop',
        search: {
          enabled: true,
          // eslint-disable-next-line no-restricted-syntax -- the search option, not a wait
          timeout: 0,
        },
      },
    });

    const expectedColumns = [0, 1, 3];

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const columnElement = getColumnItem(cardView, 0, 'columnChooser');

    await cardView.apiShowColumnChooser();

    const treeView = new TreeView(page, page.locator(SELECTORS.treeView));
    const input = treeView.getSearchTextBox().locator('input');

    await typeText(input, '3');

    await dragToHeaderPanel(page, cardView, columnElement, 2);

    await expectColumns(cardView, expectedColumns);
  });

  test('drag from headerPanel to columnChooser: when allowHiding: false', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      allowColumnReordering: true,
      columns: [
        { dataField: 'Column 0', allowHiding: false },
        { dataField: 'Column 1' },
        { dataField: 'Column 2' },
      ],
      columnChooser: {
        enabled: true,
        mode: 'dragAndDrop',
      },
    });

    const expectedColumns = [0, 1, 2];

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const columnElement = getColumnItem(cardView, 0);

    await cardView.apiShowColumnChooser();

    await dragToColumnChooser(page, columnElement);

    await expectColumns(cardView, expectedColumns);
  });

  test('drag from columnChooser to headerPanel: when allowReordering: false', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      allowColumnReordering: true,
      columns: [
        {
          dataField: 'Column 0', allowReordering: false, visible: false, visibleIndex: 0,
        },
        { dataField: 'Column 1' },
        { dataField: 'Column 2' },
      ],
      columnChooser: {
        enabled: true,
        mode: 'dragAndDrop',
      },
    });

    const expectedColumns = [0, 1, 2];

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const columnElement = getColumnItem(cardView, 0, 'columnChooser');

    await cardView.apiShowColumnChooser();

    await dragToHeaderPanel(page, cardView, columnElement, 2);

    await expectColumns(cardView, expectedColumns);
  });

  test('cards should update when columns are reordered (T1324855)', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        { a: 1, b: 2, c: 3 },
      ],
      columns: ['a', 'b', 'c'],
      allowColumnReordering: true,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const initialCaptions = await getCardFieldCaptions(cardView, 3);
    expect(initialCaptions).toEqual(['A', 'B', 'C']);

    const headerPanel = cardView.getHeaderPanel();
    const firstHeader = headerPanel.getHeaderItem(0).element;

    await dragToHeaderPanel(page, cardView, firstHeader, 2);

    await expect(headerPanel.getHeaderItem(0).element).not.toHaveText('A', { useInnerText: true });

    const headerCaptions = await headerPanel.getHeaderItemsElements().allInnerTexts();

    const cardCaptions = await getCardFieldCaptions(cardView, headerCaptions.length);
    expect(cardCaptions).toEqual(headerCaptions);
  });
});
