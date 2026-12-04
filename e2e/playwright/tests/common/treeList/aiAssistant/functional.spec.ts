/* eslint-disable no-underscore-dangle */
import type { Page } from '@playwright/test';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import TreeList from '../../../../models/treeList';
import {
  HANG,
  getRequestSchemaCommandNames,
  resetAIState,
  setupAIState,
} from '../../../dataGrid/common/aiAssistant/testHelpers';
import { typeText } from '../../../dataGrid/helpers/typeText';

const hierarchyRows = [
  {
    id: 1, parentId: 0, name: 'Alice', value: 30,
  },
  {
    id: 2, parentId: 1, name: 'Bob', value: 20,
  },
  {
    id: 3, parentId: 1, name: 'Charlie', value: 10,
  },
  {
    id: 4, parentId: 0, name: 'Dave', value: 40,
  },
];

const aiTreeListOptions = (): any => (window as any).__aiState.gridOptions();

const treeListBase = (
  overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
  dataSource: hierarchyRows,
  keyExpr: 'id',
  parentIdExpr: 'parentId',
  autoExpandAll: true,
  columns: ['name', 'value'],
  showBorders: true,
  ...overrides,
});

const createTreeListWithAIAssistant = async (
  page: Page,
  base: Record<string, unknown>,
  responses: unknown[],
): Promise<void> => {
  await resetAIState(page);
  await setupAIState(page, { base, responses });

  return createWidget(page, 'dxTreeList', aiTreeListOptions);
};

test.use({ libraries: ['aiIntegration'] });

test.describe('AI Assistant - TreeList', () => {
  test('Toolbar button, popup and chat behave like DataGrid (sorting)', async ({ page }) => {
    await createTreeListWithAIAssistant(page, treeListBase(), [
      { actions: [{ name: 'sorting', args: { dataField: 'name', sortOrder: 'asc' } }] },
    ]);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);
    await expect(treeList.getAIAssistantButton()).toBeAttached();

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await expect(aiChat.element).toBeVisible();

    await typeText(aiChat.getInput(), 'Sort by name');
    await page.keyboard.press('Enter');

    await expect(aiChat.getSuccessMessages()).toHaveCount(1);
    await expect(aiChat.getAIMessage(0).getSuccessActionItems()).toHaveCount(1);
    await expect.poll(() => treeList.apiColumnOption('name', 'sortOrder')).toBe('asc');
  });

  test('Searching behaves like DataGrid', async ({ page }) => {
    await createTreeListWithAIAssistant(page, treeListBase(), [
      { actions: [{ name: 'searching', args: { text: 'Bob' } }] },
    ]);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Search for Bob');
    await page.keyboard.press('Enter');

    await expect(aiChat.getSuccessMessages()).toHaveCount(1);
    await expect(aiChat.getAIMessage(0).getSuccessActionItems()).toHaveCount(1);
    await expect.poll(() => treeList.apiOption('searchPanel.text')).toBe('Bob');
  });

  test('Paging (pageSize) behaves like DataGrid', async ({ page }) => {
    await createTreeListWithAIAssistant(
      page,
      treeListBase({ paging: { enabled: true, pageSize: 10 } }),
      [{ actions: [{ name: 'pageSize', args: { pageSize: 50 } }] }],
    );

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Show 50 rows per page');
    await page.keyboard.press('Enter');

    await expect(aiChat.getSuccessMessages()).toHaveCount(1);
    await expect(aiChat.getAIMessage(0).getSuccessActionItems()).toHaveCount(1);
    await expect.poll(() => treeList.apiOption('paging.pageSize')).toBe(50);
  });

  test('Column visibility behaves like DataGrid', async ({ page }) => {
    await createTreeListWithAIAssistant(
      page,
      treeListBase({ columnChooser: { enabled: true } }),
      [{ actions: [{ name: 'columnsVisibility', args: { dataField: 'value', visible: false } }] }],
    );

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Hide value column');
    await page.keyboard.press('Enter');

    await expect(aiChat.getSuccessMessages()).toHaveCount(1);
    await expect(aiChat.getAIMessage(0).getSuccessActionItems()).toHaveCount(1);
    await expect.poll(() => treeList.apiColumnOption('value', 'visible')).toBe(false);
  });

  test('Column reorder behaves like DataGrid', async ({ page }) => {
    await createTreeListWithAIAssistant(
      page,
      treeListBase({ allowColumnReordering: true }),
      [{ actions: [{ name: 'columnsReorder', args: { dataField: 'value', visibleIndex: 0 } }] }],
    );

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Move the value column to the first position');
    await page.keyboard.press('Enter');

    await expect(aiChat.getSuccessMessages()).toHaveCount(1);
    await expect(aiChat.getAIMessage(0).getSuccessActionItems()).toHaveCount(1);
    await expect.poll(() => treeList.apiColumnOption('value', 'visibleIndex')).toBe(0);
    await expect.poll(() => treeList.apiColumnOption('name', 'visibleIndex')).toBe(1);
  });

  test('Column pinning behaves like DataGrid', async ({ page }) => {
    await createTreeListWithAIAssistant(
      page,
      treeListBase({ columnFixing: { enabled: true } }),
      [{
        actions: [{
          name: 'columnsPinning',
          args: { dataField: 'value', fixed: true, fixedPosition: 'left' },
        }],
      }],
    );

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Pin the value column to the left');
    await page.keyboard.press('Enter');

    await expect(aiChat.getSuccessMessages()).toHaveCount(1);
    await expect(aiChat.getAIMessage(0).getSuccessActionItems()).toHaveCount(1);
    await expect.poll(() => treeList.apiColumnOption('value', 'fixed')).toBe(true);
    await expect.poll(() => treeList.apiColumnOption('value', 'fixedPosition')).toBe('left');
  });

  test('Column resize behaves like DataGrid', async ({ page }) => {
    await createTreeListWithAIAssistant(
      page,
      treeListBase({ allowColumnResizing: true }),
      [{ actions: [{ name: 'columnsResize', args: { dataField: 'value', width: 250 } }] }],
    );

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Set the value column width to 250');
    await page.keyboard.press('Enter');

    await expect(aiChat.getSuccessMessages()).toHaveCount(1);
    await expect(aiChat.getAIMessage(0).getSuccessActionItems()).toHaveCount(1);
    await expect.poll(() => treeList.apiColumnOption('value', 'width')).toBe(250);
  });

  test('Selection (selectByKeys) behaves like DataGrid', async ({ page }) => {
    await createTreeListWithAIAssistant(
      page,
      treeListBase({ selection: { mode: 'multiple', recursive: false } }),
      [{ actions: [{ name: 'selectByKeys', args: { keys: [2], preserve: false } }] }],
    );

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Select Bob');
    await page.keyboard.press('Enter');

    await expect(aiChat.getSuccessMessages()).toHaveCount(1);
    await expect(aiChat.getAIMessage(0).getSuccessActionItems()).toHaveCount(1);
    await expect.poll(() => treeList.apiOption('selectedRowKeys')).toEqual([2]);
  });

  test('Row focusing (focusRowByKey) behaves like DataGrid', async ({ page }) => {
    await createTreeListWithAIAssistant(
      page,
      treeListBase({ focusedRowEnabled: true }),
      [{ actions: [{ name: 'focusRowByKey', args: { key: 2 } }] }],
    );

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Focus Bob');
    await page.keyboard.press('Enter');

    await expect(aiChat.getSuccessMessages()).toHaveCount(1);
    await expect(aiChat.getAIMessage(0).getSuccessActionItems()).toHaveCount(1);
    await expect.poll(() => treeList.apiOption('focusedRowKey')).toBe(2);
  });

  test('Error paths behave like DataGrid (invalid response)', async ({ page }) => {
    await createTreeListWithAIAssistant(page, treeListBase(), [
      { actions: null },
    ]);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Sort by name');
    await page.keyboard.press('Enter');

    await expect(aiChat.getErrorMessages()).toHaveCount(1);
    await expect(aiChat.getSuccessMessages()).toHaveCount(0);
    await expect(aiChat.getAIMessage(0).getActionItems()).toHaveCount(0);
    await expect.poll(() => treeList.apiColumnOption('name', 'sortOrder')).toBeFalsy();
  });

  test('In-flight lock behaves like DataGrid', async ({ page }) => {
    await createTreeListWithAIAssistant(page, treeListBase(), [HANG]);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Sort by name');
    await page.keyboard.press('Enter');

    await expect(aiChat.getPendingMessages()).toHaveCount(1);
    await aiChat.getTextArea().expectDisabled();
    await aiChat.getClearChatButton().expectDisabled();
  });

  test('grouping command is absent from the TreeList response schema', async ({ page }) => {
    await createTreeListWithAIAssistant(page, treeListBase(), [
      { actions: [{ name: 'sorting', args: { dataField: 'name', sortOrder: 'asc' } }] },
    ]);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Sort by name');
    await page.keyboard.press('Enter');

    await expect(aiChat.getSuccessMessages()).toHaveCount(1);

    const commandNames = await getRequestSchemaCommandNames(page, 0);

    expect(commandNames).toContain('sorting');
    expect(commandNames).not.toContain('grouping');
    expect(commandNames).not.toContain('clearGrouping');
  });

  test('summary commands are absent from the TreeList response schema', async ({ page }) => {
    await createTreeListWithAIAssistant(page, treeListBase(), [
      { actions: [{ name: 'sorting', args: { dataField: 'name', sortOrder: 'asc' } }] },
    ]);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Sort by name');
    await page.keyboard.press('Enter');

    await expect(aiChat.getSuccessMessages()).toHaveCount(1);

    const commandNames = await getRequestSchemaCommandNames(page, 0);

    expect(commandNames).toContain('sorting');
    expect(commandNames).not.toContain('summary');
    expect(commandNames).not.toContain('clearSummary');
  });

  test('Filtering applies on hierarchical data', async ({ page }) => {
    await createTreeListWithAIAssistant(page, treeListBase(), [
      {
        actions: [{
          name: 'filterValue',
          args: {
            expression: {
              rootId: 'n1',
              nodes: [{
                id: 'n1',
                expr: {
                  type: 'basic', field: 'value', operator: '>', value: 15,
                },
              }],
            },
          },
        }],
      },
    ]);

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Filter value greater than 15');
    await page.keyboard.press('Enter');

    await expect(aiChat.getSuccessMessages()).toHaveCount(1);
    await expect(aiChat.getAIMessage(0).getSuccessActionItems()).toHaveCount(1);
    await expect.poll(() => treeList.apiOption('filterValue')).toEqual(['value', '>', 15]);
  });

  test('Sorting keeps nested children grouped under their parent', async ({ page }) => {
    await createTreeListWithAIAssistant(
      page,
      treeListBase({
        dataSource: [
          {
            id: 1, parentId: 0, name: 'Alice', value: 5,
          },
          {
            id: 2, parentId: 1, name: 'Bob', value: 100,
          },
          {
            id: 3, parentId: 1, name: 'Charlie', value: 50,
          },
          {
            id: 4, parentId: 0, name: 'Dave', value: 10,
          },
        ],
      }),
      [{ actions: [{ name: 'sorting', args: { dataField: 'value', sortOrder: 'desc' } }] }],
    );

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Sort by value descending');
    await page.keyboard.press('Enter');

    await expect(aiChat.getSuccessMessages()).toHaveCount(1);
    await expect(aiChat.getAIMessage(0).getSuccessActionItems()).toHaveCount(1);
    await expect.poll(() => treeList.apiColumnOption('value', 'sortOrder')).toBe('desc');
    await expect(treeList.getDataCell(0, 1).element).toHaveText('10');
    await expect(treeList.getDataCell(1, 1).element).toHaveText('5');
    await expect(treeList.getDataCell(2, 1).element).toHaveText('100');
    await expect(treeList.getDataCell(3, 1).element).toHaveText('50');
  });

  test('Selecting a parent row applies per TreeList selection rules', async ({ page }) => {
    await createTreeListWithAIAssistant(
      page,
      treeListBase({ selection: { mode: 'multiple', recursive: false } }),
      [{ actions: [{ name: 'selectByKeys', args: { keys: [1], preserve: false } }] }],
    );

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await treeList.getAIAssistantButton().click();

    const aiChat = treeList.getAIAssistantChat();

    await typeText(aiChat.getInput(), 'Select Alice');
    await page.keyboard.press('Enter');

    await expect(aiChat.getSuccessMessages()).toHaveCount(1);
    await expect(aiChat.getAIMessage(0).getSuccessActionItems()).toHaveCount(1);
    await expect.poll(() => treeList.apiOption('selectedRowKeys')).toEqual([1]);
  });
});
