import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { clickWithOffset } from '../../../helpers/clickUtils';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget, disposeWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';
import { data } from '../helpers/simpleArrayData';

type SortingMode = 'none' | 'single' | 'multiple';
type SortState = [string | undefined, number | undefined];
type Modifier = 'Shift' | 'Control' | 'Meta';

const SORTING_MODES: SortingMode[] = ['none', 'single', 'multiple'];

const getModifiers = (shift: boolean, ctrl: boolean, meta: boolean): Modifier[] => {
  const modifiers: Modifier[] = [];

  if (shift) {
    modifiers.push('Shift');
  }
  if (ctrl) {
    modifiers.push('Control');
  }
  if (meta) {
    modifiers.push('Meta');
  }

  return modifiers;
};

// An item of a column that cannot change its sorting is disabled, and a locator click would wait
// for it to be enabled. A mouse click at its center lands on it, and nothing happens.
const clickMenuItem = (page: Page, cardView: CardView, index: number): Promise<void> => (
  clickWithOffset(page, cardView.getContextMenu().getItemByIndex(index))
);

const SORT_ACSENDING_MENUITEM_INDEX = 0;
const SORT_DESCENDING_MENUITEM_INDEX = 1;
const CLEAR_SORTING_MENUITEM_INDEX = 2;

test.describe('CardView - Sorting Behavior - Functional', () => {
  const sortedItemClickCases = [
    ['none', false, false, false, [undefined, undefined]],
    ['none', true, false, false, [undefined, undefined]],
    ['none', false, true, false, [undefined, undefined]],
    ['none', false, false, true, [undefined, undefined]],

    ['single', false, false, false, ['desc', undefined]],
    ['single', true, false, false, ['desc', undefined]],
    ['single', false, true, false, [undefined, undefined]],
    ['single', false, false, true, [undefined, undefined]],

    ['multiple', false, false, false, ['desc', 0]],
    ['multiple', true, false, false, ['desc', 0]],
    ['multiple', false, true, false, [undefined, undefined]],
    ['multiple', false, false, true, [undefined, undefined]],
  ] as [SortingMode, boolean, boolean, boolean, SortState][];

  SORTING_MODES.forEach((sortingMode) => {
    test(`Change sorting of sorted item in ${sortingMode} mode by click`, async ({ page }) => {
      const cardView = new CardView(page, DEFAULT_SELECTOR);
      const titleHeaderItem = cardView.getHeaderPanel().getHeaderItemByText('Title');
      const cases = sortedItemClickCases.filter(([mode]) => mode === sortingMode);

      for (const [mode, shift, ctrl, meta, [titleSortOrder, titleSortIndex]] of cases) {
        await test.step(`shift=${shift}, ctrl=${ctrl}, meta=${meta}`, async () => {
          await disposeWidget(page);
          await createWidget(page, 'dxCardView', {
            dataSource: data,
            sorting: {
              mode,
            },
            columns: [
              {
                dataField: 'title',
              },
              {
                dataField: 'name',
              },
            ],
          });

          await titleHeaderItem.element.click();

          await titleHeaderItem.element.click({ modifiers: getModifiers(shift, ctrl, meta) });
          await expect.poll(() => cardView.apiColumnOption('title', 'sortOrder')).toEqual(titleSortOrder);
          await expect.poll(() => cardView.apiColumnOption('title', 'sortIndex')).toEqual(titleSortIndex);
        });
      }
    });
  });

  const neighborNonSortedItemClickCases = [
    ['none', false, false, false, [undefined, undefined], [undefined, undefined]],
    ['none', true, false, false, [undefined, undefined], [undefined, undefined]],
    ['none', false, true, false, [undefined, undefined], [undefined, undefined]],
    ['none', false, false, true, [undefined, undefined], [undefined, undefined]],

    ['single', false, false, false, [undefined, undefined], ['asc', undefined]],
    ['single', true, false, false, [undefined, undefined], ['asc', undefined]],
    ['single', false, true, false, ['asc', undefined], [undefined, undefined]],
    ['single', false, false, true, ['asc', undefined], [undefined, undefined]],

    ['multiple', false, false, false, [undefined, undefined], ['asc', 0]],
    ['multiple', true, false, false, ['asc', 0], ['asc', 1]],
    ['multiple', false, true, false, ['asc', 0], [undefined, undefined]],
    ['multiple', false, false, true, ['asc', 0], [undefined, undefined]],
  ] as [SortingMode, boolean, boolean, boolean, SortState, SortState][];

  SORTING_MODES.forEach((sortingMode) => {
    test(`Change sorting of neighbour non sorted item in ${sortingMode} mode by click`, async ({ page }) => {
      const cardView = new CardView(page, DEFAULT_SELECTOR);
      const titleHeaderItem = cardView.getHeaderPanel().getHeaderItemByText('Title');
      const nameHeaderItem = cardView.getHeaderPanel().getHeaderItemByText('Name');
      const cases = neighborNonSortedItemClickCases.filter(([mode]) => mode === sortingMode);

      for (const [
        mode,
        shift,
        ctrl,
        meta,
        [titleSortOrder, titleSortIndex],
        [nameSortOrder, nameSortIndex],
      ] of cases) {
        await test.step(`shift=${shift}, ctrl=${ctrl}, meta=${meta}`, async () => {
          await disposeWidget(page);
          await createWidget(page, 'dxCardView', {
            dataSource: data,
            sorting: {
              mode,
            },
            columns: [
              {
                dataField: 'title',
              },
              {
                dataField: 'name',
              },
            ],
          });

          await titleHeaderItem.element.click();

          await nameHeaderItem.element.click({ modifiers: getModifiers(shift, ctrl, meta) });
          await expect.poll(() => cardView.apiColumnOption('title', 'sortOrder')).toEqual(titleSortOrder);
          await expect.poll(() => cardView.apiColumnOption('title', 'sortIndex')).toEqual(titleSortIndex);
          await expect.poll(() => cardView.apiColumnOption('name', 'sortOrder')).toEqual(nameSortOrder);
          await expect.poll(() => cardView.apiColumnOption('name', 'sortIndex')).toEqual(nameSortIndex);
        });
      }
    });
  });

  const neighborSortedItemClickCases = [
    ['none', false, false, false, [undefined, undefined], [undefined, undefined]],
    ['none', true, false, false, [undefined, undefined], [undefined, undefined]],
    ['none', false, true, false, [undefined, undefined], [undefined, undefined]],
    ['none', false, false, true, [undefined, undefined], [undefined, undefined]],

    ['single', false, false, false, [undefined, undefined], ['desc', undefined]],
    ['single', true, false, false, [undefined, undefined], ['desc', undefined]],
    ['single', false, true, false, [undefined, undefined], [undefined, undefined]],
    ['single', false, false, true, [undefined, undefined], [undefined, undefined]],

    ['multiple', false, false, false, [undefined, undefined], ['desc', 0]],
    ['multiple', true, false, false, ['asc', 0], ['desc', 1]],
    ['multiple', false, true, false, ['asc', 0], [undefined, undefined]],
    ['multiple', false, false, true, ['asc', 0], [undefined, undefined]],
  ] as [SortingMode, boolean, boolean, boolean, SortState, SortState][];

  SORTING_MODES.forEach((sortingMode) => {
    test(`Change sorting of neighbour sorted item in ${sortingMode} mode by click`, async ({ page }) => {
      const cardView = new CardView(page, DEFAULT_SELECTOR);
      const titleHeaderItem = cardView.getHeaderPanel().getHeaderItemByText('Title');
      const nameHeaderItem = cardView.getHeaderPanel().getHeaderItemByText('Name');
      const cases = neighborSortedItemClickCases.filter(([mode]) => mode === sortingMode);

      for (const [
        mode,
        shift,
        ctrl,
        meta,
        [titleSortOrder, titleSortIndex],
        [nameSortOrder, nameSortIndex],
      ] of cases) {
        await test.step(`shift=${shift}, ctrl=${ctrl}, meta=${meta}`, async () => {
          await disposeWidget(page);
          await createWidget(page, 'dxCardView', {
            dataSource: data,
            sorting: {
              mode,
            },
            columns: [
              {
                dataField: 'title',
              },
              {
                dataField: 'name',
              },
            ],
          });

          await titleHeaderItem.element.click();
          await nameHeaderItem.element.click({ modifiers: ['Shift'] });

          await nameHeaderItem.element.click({ modifiers: getModifiers(shift, ctrl, meta) });
          await expect.poll(() => cardView.apiColumnOption('title', 'sortOrder')).toEqual(titleSortOrder);
          await expect.poll(() => cardView.apiColumnOption('title', 'sortIndex')).toEqual(titleSortIndex);
          await expect.poll(() => cardView.apiColumnOption('name', 'sortOrder')).toEqual(nameSortOrder);
          await expect.poll(() => cardView.apiColumnOption('name', 'sortIndex')).toEqual(nameSortIndex);
        });
      }
    });
  });

  const sortedItemMenuCases = [
    ['none', SORT_ACSENDING_MENUITEM_INDEX, [undefined, undefined]],
    ['none', SORT_DESCENDING_MENUITEM_INDEX, [undefined, undefined]],
    ['none', CLEAR_SORTING_MENUITEM_INDEX, [undefined, undefined]],
    ['single', SORT_ACSENDING_MENUITEM_INDEX, ['asc', undefined]],
    ['single', SORT_DESCENDING_MENUITEM_INDEX, ['desc', undefined]],
    ['single', CLEAR_SORTING_MENUITEM_INDEX, [undefined, undefined]],
    ['multiple', SORT_ACSENDING_MENUITEM_INDEX, ['asc', 0]],
    ['multiple', SORT_DESCENDING_MENUITEM_INDEX, ['desc', 0]],
    ['multiple', CLEAR_SORTING_MENUITEM_INDEX, [undefined, undefined]],
  ] as [SortingMode, number, SortState][];

  SORTING_MODES.forEach((sortingMode) => {
    test(`Change sorting of sorted item in ${sortingMode} mode by context menu`, async ({ page }) => {
      const cardView = new CardView(page, DEFAULT_SELECTOR);
      const titleHeaderItem = cardView.getHeaderPanel().getHeaderItemByText('Title');
      const cases = sortedItemMenuCases.filter(([mode]) => mode === sortingMode);

      for (const [mode, menuItemIndex, [titleSortOrder, titleSortIndex]] of cases) {
        await test.step(`${menuItemIndex} context menu item`, async () => {
          await disposeWidget(page);
          await createWidget(page, 'dxCardView', {
            dataSource: data,
            sorting: {
              mode,
            },
            columns: [
              {
                dataField: 'title',
              },
              {
                dataField: 'name',
              },
            ],
          });

          await titleHeaderItem.element.click({ button: 'right' });
          await clickMenuItem(page, cardView, menuItemIndex);

          await expect.poll(() => cardView.apiColumnOption('title', 'sortOrder')).toEqual(titleSortOrder);
          await expect.poll(() => cardView.apiColumnOption('title', 'sortIndex')).toEqual(titleSortIndex);

          // Note: To ensure context menu is closed
          await page.locator('body').click();
          await cardView.getContextMenu().expectOpened(false);
        });
      }
    });
  });

  const neighborNonSortedItemMenuCases = [
    ['none', SORT_ACSENDING_MENUITEM_INDEX, [undefined, undefined], [undefined, undefined]],
    ['none', SORT_DESCENDING_MENUITEM_INDEX, [undefined, undefined], [undefined, undefined]],
    ['none', CLEAR_SORTING_MENUITEM_INDEX, [undefined, undefined], [undefined, undefined]],
    ['single', SORT_ACSENDING_MENUITEM_INDEX, [undefined, undefined], ['asc', undefined]],
    ['single', SORT_DESCENDING_MENUITEM_INDEX, [undefined, undefined], ['desc', undefined]],
    ['single', CLEAR_SORTING_MENUITEM_INDEX, ['asc', undefined], [undefined, undefined]],
    ['multiple', SORT_ACSENDING_MENUITEM_INDEX, ['asc', 0], ['asc', 1]],
    ['multiple', SORT_DESCENDING_MENUITEM_INDEX, ['asc', 0], ['desc', 1]],
    ['multiple', CLEAR_SORTING_MENUITEM_INDEX, ['asc', 0], [undefined, undefined]],
  ] as [SortingMode, number, SortState, SortState][];

  SORTING_MODES.forEach((sortingMode) => {
    test(`Change sorting of neighbour non sorted item in ${sortingMode} mode by context menu`, async ({ page }) => {
      const cardView = new CardView(page, DEFAULT_SELECTOR);
      const titleHeaderItem = cardView.getHeaderPanel().getHeaderItemByText('Title');
      const nameHeaderItem = cardView.getHeaderPanel().getHeaderItemByText('Name');
      const cases = neighborNonSortedItemMenuCases.filter(([mode]) => mode === sortingMode);

      for (const [
        mode,
        menuItemIndex,
        [titleSortOrder, titleSortIndex],
        [nameSortOrder, nameSortIndex],
      ] of cases) {
        await test.step(`${menuItemIndex} context menu item`, async () => {
          await disposeWidget(page);
          await createWidget(page, 'dxCardView', {
            dataSource: data,
            sorting: {
              mode,
            },
            columns: [
              {
                dataField: 'title',
              },
              {
                dataField: 'name',
              },
            ],
          });

          await titleHeaderItem.element.click();

          await nameHeaderItem.element.click({ button: 'right' });
          await clickMenuItem(page, cardView, menuItemIndex);

          await expect.poll(() => cardView.apiColumnOption('title', 'sortOrder')).toEqual(titleSortOrder);
          await expect.poll(() => cardView.apiColumnOption('title', 'sortIndex')).toEqual(titleSortIndex);
          await expect.poll(() => cardView.apiColumnOption('name', 'sortOrder')).toEqual(nameSortOrder);
          await expect.poll(() => cardView.apiColumnOption('name', 'sortIndex')).toEqual(nameSortIndex);

          // Note: Ensure context menu is closed
          await page.locator('body').click();
          await cardView.getContextMenu().expectOpened(false);
        });
      }
    });
  });

  const neighborSortedItemMenuCases = [
    ['none', SORT_ACSENDING_MENUITEM_INDEX, [undefined, undefined], [undefined, undefined]],
    ['none', SORT_DESCENDING_MENUITEM_INDEX, [undefined, undefined], [undefined, undefined]],
    ['none', CLEAR_SORTING_MENUITEM_INDEX, [undefined, undefined], [undefined, undefined]],
    ['single', SORT_ACSENDING_MENUITEM_INDEX, [undefined, undefined], ['asc', undefined]],
    ['single', SORT_DESCENDING_MENUITEM_INDEX, [undefined, undefined], ['desc', undefined]],
    ['single', CLEAR_SORTING_MENUITEM_INDEX, [undefined, undefined], [undefined, undefined]],
    ['multiple', SORT_ACSENDING_MENUITEM_INDEX, ['asc', 0], ['asc', 1]],
    ['multiple', SORT_DESCENDING_MENUITEM_INDEX, ['asc', 0], ['desc', 1]],
    ['multiple', CLEAR_SORTING_MENUITEM_INDEX, ['asc', 0], [undefined, undefined]],
  ] as [SortingMode, number, SortState, SortState][];

  SORTING_MODES.forEach((sortingMode) => {
    test(`Change sorting of neighbour sorted item in ${sortingMode} mode by context menu`, async ({ page }) => {
      const cardView = new CardView(page, DEFAULT_SELECTOR);
      const titleHeaderItem = cardView.getHeaderPanel().getHeaderItemByText('Title');
      const nameHeaderItem = cardView.getHeaderPanel().getHeaderItemByText('Name');
      const cases = neighborSortedItemMenuCases.filter(([mode]) => mode === sortingMode);

      for (const [
        mode,
        menuItemIndex,
        [titleSortOrder, titleSortIndex],
        [nameSortOrder, nameSortIndex],
      ] of cases) {
        await test.step(`${menuItemIndex} context menu item`, async () => {
          await disposeWidget(page);
          await createWidget(page, 'dxCardView', {
            dataSource: data,
            sorting: {
              mode,
            },
            columns: [
              {
                dataField: 'title',
              },
              {
                dataField: 'name',
              },
            ],
          });

          await titleHeaderItem.element.click();
          await nameHeaderItem.element.click({ modifiers: ['Shift'] });

          await nameHeaderItem.element.click({ button: 'right' });
          await clickMenuItem(page, cardView, menuItemIndex);

          await expect.poll(() => cardView.apiColumnOption('title', 'sortOrder')).toEqual(titleSortOrder);
          await expect.poll(() => cardView.apiColumnOption('title', 'sortIndex')).toEqual(titleSortIndex);
          await expect.poll(() => cardView.apiColumnOption('name', 'sortOrder')).toEqual(nameSortOrder);
          await expect.poll(() => cardView.apiColumnOption('name', 'sortIndex')).toEqual(nameSortIndex);

          // Note: Ensure context menu is closed
          await page.locator('body').click();
          await cardView.getContextMenu().expectOpened(false);
        });
      }
    });
  });

  test('Sorting should work with computed columns', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        { id: 0 }, { id: 1 }, { id: 2 }, { id: 3 },
      ],
      keyExpr: 'id',
      columns: [
        {
          caption: 'Computed',
          allowSorting: true,
          calculateFieldValue: ({ id }) => `str_${id}`,
        },
      ],
    }));

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const headerItem = cardView.getHeaderPanel().getHeaderItemByText('Computed');

    await headerItem.element.click();

    const getCardTexts = async (): Promise<(string | null)[]> => {
      await expect(cardView.getCards()).toHaveCount(4);

      return Promise.all(
        [0, 1, 2, 3].map((idx) => cardView.getCard(idx).getFieldValueCell('Computed').textContent()),
      );
    };

    await expect.poll(getCardTexts).toEqual(['str_0', 'str_1', 'str_2', 'str_3']);

    await headerItem.element.click();

    await expect.poll(getCardTexts).toEqual(['str_3', 'str_2', 'str_1', 'str_0']);
  });
});
