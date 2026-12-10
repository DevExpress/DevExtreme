import type { RequestParams } from 'devextreme/artifacts/npm/devextreme/common/ai-integration';
import type { Properties } from 'devextreme/ui/tree_list';
import { expect, test } from '../../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { createWidget } from '../../../../helpers/createWidget';
import TreeList from '../../../../models/treeList';
import { typeText } from '../../../../helpers/typeText';

test.use({ libraries: ['aiIntegration'] });

const EMPTY_CELL_TEXT = ' ';
const DROPDOWNMENU_PROMPT_EDITOR_INDEX = 0;
const DROPDOWNMENU_REGENERATE_INDEX = 1;
const DROPDOWNMENU_CLEAR_DATA_INDEX = 2;

const dataSource = [
  {
    id: 1, parentId: 0, name: 'Name 1', value: 10,
  },
  {
    id: 2, parentId: 1, name: 'Name 2', value: 20,
  },
  {
    id: 3, parentId: 1, name: 'Name 3', value: 30,
  },
];

interface AIColumnConfig {
  caption: string;
  prompt: string;
  mode?: 'manual';
}

interface AIColumnsTreeListConfig {
  data: typeof dataSource;
  aiColumns: AIColumnConfig[];
  responseDelay?: number;
}

// Runs in the page. Each AI column answers every row with "Response <name> for <prompt>".
const aiColumnsTreeList = ({
  data, aiColumns, responseDelay,
}: AIColumnsTreeListConfig): Properties => ({
  dataSource: data,
  keyExpr: 'id',
  parentIdExpr: 'parentId',
  autoExpandAll: true,
  columns: [
    { dataField: 'id', caption: 'ID' },
    { dataField: 'name', caption: 'Name' },
    { dataField: 'value', caption: 'Value' },
    ...aiColumns.map(({ caption, prompt, mode }) => ({
      type: 'ai' as const,
      caption,
      name: caption,
      ai: {
        ...mode && { mode },
        prompt,
        aiIntegration: new (window as any).DevExpress.aiIntegration.AIIntegration({
          sendRequest(request: RequestParams) {
            return {
              promise: new Promise<string>((resolve) => {
                const result: Record<string, string> = {};

                Object.entries(request.data?.data).forEach(([key, value]) => {
                  result[key] = `Response ${(value as any).name} for ${request.data?.text}`;
                });

                const respond = (): void => resolve(JSON.stringify(result));

                if (responseDelay === undefined) {
                  respond();
                } else {
                  // The AI answers late, so the test can stop the request first.
                  // eslint-disable-next-line no-restricted-syntax
                  setTimeout(() => {
                    respond();
                    (window as any).aiResponded = true;
                  }, responseDelay);
                }
              }),
              abort: (): void => {},
            };
          },
        }),
      },
    })),
  ],
});

const FIRST_AI_COLUMN = { caption: 'AI Column', prompt: 'first AI column' };

test.describe('Ai Column.Common (TreeList)', () => {
  test('Get result from AI and display it in the AI column', async ({ page }) => {
    await createWidget(page, 'dxTreeList', aiColumnsTreeList, DEFAULT_SELECTOR, {
      arg: { data: dataSource, aiColumns: [FIRST_AI_COLUMN] },
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await expect(treeList.getDataCell(0, 3).element).toHaveText('Response Name 1 for first AI column');
    await expect(treeList.getDataCell(1, 3).element).toHaveText('Response Name 2 for first AI column');
    await expect(treeList.getDataCell(2, 3).element).toHaveText('Response Name 3 for first AI column');
  });

  test('Get result from AI and display it in two AI columns', async ({ page }) => {
    await createWidget(page, 'dxTreeList', aiColumnsTreeList, DEFAULT_SELECTOR, {
      arg: {
        data: dataSource,
        aiColumns: [FIRST_AI_COLUMN, { caption: 'AI Column2', prompt: 'second AI column' }],
      },
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await expect(treeList.getDataCell(0, 3).element).toHaveText('Response Name 1 for first AI column');
    await expect(treeList.getDataCell(1, 3).element).toHaveText('Response Name 2 for first AI column');
    await expect(treeList.getDataCell(2, 3).element).toHaveText('Response Name 3 for first AI column');
    await expect(treeList.getDataCell(0, 4).element).toHaveText('Response Name 1 for second AI column');
    await expect(treeList.getDataCell(1, 4).element).toHaveText('Response Name 2 for second AI column');
    await expect(treeList.getDataCell(2, 4).element).toHaveText('Response Name 3 for second AI column');
  });

  test('Regenerate the AI request from DropDownButton menu', async ({ page }) => {
    await createWidget(page, 'dxTreeList', aiColumnsTreeList, DEFAULT_SELECTOR, {
      arg: { data: dataSource, aiColumns: [{ ...FIRST_AI_COLUMN, mode: 'manual' }] },
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await expect(treeList.getDataCell(0, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);
    await expect(treeList.getDataCell(1, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);
    await expect(treeList.getDataCell(2, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);

    const aiColumnHeaderCell = treeList.getHeaders().getHeaderRow(0).getHeaderCell(3);

    await aiColumnHeaderCell.getAIHeaderButton().element.click();
    const dropDownList = await aiColumnHeaderCell.getAIHeaderButton().getList();
    await dropDownList.getItem(DROPDOWNMENU_REGENERATE_INDEX).element.click();

    await expect(treeList.getDataCell(0, 3).element).toHaveText('Response Name 1 for first AI column');
    await expect(treeList.getDataCell(1, 3).element).toHaveText('Response Name 2 for first AI column');
    await expect(treeList.getDataCell(2, 3).element).toHaveText('Response Name 3 for first AI column');
  });

  test('Regenerate the AI request from Prompt Editor', async ({ page }) => {
    await createWidget(page, 'dxTreeList', aiColumnsTreeList, DEFAULT_SELECTOR, {
      arg: { data: dataSource, aiColumns: [{ ...FIRST_AI_COLUMN, mode: 'manual' }] },
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await expect(treeList.getDataCell(0, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);
    await expect(treeList.getDataCell(1, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);
    await expect(treeList.getDataCell(2, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);

    const aiColumnHeaderCell = treeList.getHeaders().getHeaderRow(0).getHeaderCell(3);

    await aiColumnHeaderCell.getAIHeaderButton().element.click();
    const dropDownList = await aiColumnHeaderCell.getAIHeaderButton().getList();
    await dropDownList.getItem(DROPDOWNMENU_PROMPT_EDITOR_INDEX).element.click();

    const promptEditor = treeList.getAIPromptEditor();

    await promptEditor.getRegenerateButton().element.click();

    await expect(treeList.getDataCell(0, 3).element).toHaveText('Response Name 1 for first AI column');
    await expect(treeList.getDataCell(1, 3).element).toHaveText('Response Name 2 for first AI column');
    await expect(treeList.getDataCell(2, 3).element).toHaveText('Response Name 3 for first AI column');
  });

  test('Clear Data from AI column by DropDownButton menu', async ({ page }) => {
    await createWidget(page, 'dxTreeList', aiColumnsTreeList, DEFAULT_SELECTOR, {
      arg: { data: dataSource, aiColumns: [FIRST_AI_COLUMN] },
    });

    // arrange, act
    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);
    // assert
    await expect(treeList.getDataCell(0, 3).element).toHaveText('Response Name 1 for first AI column');
    await expect(treeList.getDataCell(1, 3).element).toHaveText('Response Name 2 for first AI column');
    await expect(treeList.getDataCell(2, 3).element).toHaveText('Response Name 3 for first AI column');
    const aiColumnHeaderCell = treeList.getHeaders().getHeaderRow(0).getHeaderCell(3);

    await aiColumnHeaderCell.getAIHeaderButton().element.click();
    const dropDownList = await aiColumnHeaderCell.getAIHeaderButton().getList();
    await dropDownList.getItem(DROPDOWNMENU_CLEAR_DATA_INDEX).element.click();

    // assert
    await expect(treeList.getDataCell(0, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);
    await expect(treeList.getDataCell(1, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);
    await expect(treeList.getDataCell(2, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);
  });

  test('Abort the AI request from Prompt Editor', async ({ page }) => {
    await createWidget(page, 'dxTreeList', aiColumnsTreeList, DEFAULT_SELECTOR, {
      arg: {
        data: dataSource,
        aiColumns: [{ ...FIRST_AI_COLUMN, mode: 'manual' }],
        responseDelay: 3000,
      },
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);

    await expect(treeList.getDataCell(0, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);
    await expect(treeList.getDataCell(1, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);
    await expect(treeList.getDataCell(2, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);

    const aiColumnHeaderCell = treeList.getHeaders().getHeaderRow(0).getHeaderCell(3);

    await aiColumnHeaderCell.getAIHeaderButton().element.click();
    const dropDownList = await aiColumnHeaderCell.getAIHeaderButton().getList();
    await dropDownList.getItem(DROPDOWNMENU_PROMPT_EDITOR_INDEX).element.click();

    const promptEditor = treeList.getAIPromptEditor();

    await promptEditor.getRegenerateButton().element.click();
    await promptEditor.getStopButton().element.click();

    // The cells are empty until the answer comes too: wait for it, then check that it is dropped.
    await page.waitForFunction(() => (window as any).aiResponded === true);

    await expect(treeList.getDataCell(0, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);
    await expect(treeList.getDataCell(1, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);
    await expect(treeList.getDataCell(2, 3).element).toHaveJSProperty('innerText', EMPTY_CELL_TEXT);
  });

  test('Change the prompt in the AI Prompt Editor', async ({ page }) => {
    await createWidget(page, 'dxTreeList', aiColumnsTreeList, DEFAULT_SELECTOR, {
      arg: { data: dataSource, aiColumns: [FIRST_AI_COLUMN] },
    });

    const treeList = new TreeList(page, DEFAULT_SELECTOR);

    await expect.poll(() => treeList.isReady()).toBe(true);
    await expect(treeList.getDataCell(0, 3).element).toHaveText('Response Name 1 for first AI column');
    await expect(treeList.getDataCell(1, 3).element).toHaveText('Response Name 2 for first AI column');
    await expect(treeList.getDataCell(2, 3).element).toHaveText('Response Name 3 for first AI column');

    const aiColumnHeaderCell = treeList.getHeaders().getHeaderRow(0).getHeaderCell(3);

    await aiColumnHeaderCell.getAIHeaderButton().element.click();
    const dropDownList = await aiColumnHeaderCell.getAIHeaderButton().getList();
    await dropDownList.getItem(DROPDOWNMENU_PROMPT_EDITOR_INDEX).element.click();

    const promptEditor = treeList.getAIPromptEditor();

    await typeText(promptEditor.getTextArea().input, 'changed prompt', { replace: true });
    await promptEditor.getApplyButton().element.click();

    await expect(treeList.getDataCell(0, 3).element).toHaveText('Response Name 1 for changed prompt');
    await expect(treeList.getDataCell(1, 3).element).toHaveText('Response Name 2 for changed prompt');
    await expect(treeList.getDataCell(2, 3).element).toHaveText('Response Name 3 for changed prompt');
  });
});
