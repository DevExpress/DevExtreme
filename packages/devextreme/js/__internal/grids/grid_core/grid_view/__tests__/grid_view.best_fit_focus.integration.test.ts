import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import fx from '@js/common/core/animation/fx';
import config from '@js/core/config';
import $ from '@js/core/renderer';
import DataGrid from '@js/ui/data_grid';

const SEARCH_INPUT_SELECTOR = '.dx-datagrid-search-panel .dx-texteditor-input';

describe('Focused element after the best fit mode', () => {
  const dataGrids: DataGrid[] = [];
  let host = document.createElement('div');

  beforeEach(() => {
    fx.off = true;
    jest.useFakeTimers();
    config({ copyStylesToShadowDom: false });
    host = document.body.appendChild(document.createElement('div'));
  });

  afterEach(() => {
    dataGrids.forEach((instance) => instance.dispose());
    dataGrids.length = 0;
    host.remove();
    config({ copyStylesToShadowDom: true });
    jest.useRealTimers();
    fx.off = false;
  });

  it.each([
    { name: 'the document', useShadowRoot: false },
    { name: 'a shadow root', useShadowRoot: true },
  ])('should keep the text selection of the focused search panel input in $name', ({ useShadowRoot }) => {
    const parent = useShadowRoot ? host.attachShadow({ mode: 'open' }) : host;
    const container = parent.appendChild(document.createElement('div'));
    Object.defineProperty(container, 'offsetWidth', { value: 800 });

    const dataGrid = new DataGrid(container, {
      dataSource: [{ id: 1, name: 'Alpha' }],
      keyExpr: 'id',
      columns: ['name'],
      columnAutoWidth: true,
      searchPanel: { visible: true },
    });
    dataGrids.push(dataGrid);
    jest.runAllTimers();

    const input = $(container).find(SEARCH_INPUT_SELECTOR).get<HTMLInputElement>(0);
    input.value = 'Alpha';
    input.focus();
    input.setSelectionRange(1, 3, 'backward');

    dataGrid.updateDimensions();
    jest.runAllTimers();

    expect(input.selectionDirection).toBe('backward');
  });
});
