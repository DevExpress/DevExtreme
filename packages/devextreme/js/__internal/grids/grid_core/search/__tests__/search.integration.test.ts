import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import $ from '@js/core/renderer';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';

import {
  afterTest,
  beforeTest,
  createDataGrid,
  type DataGridInstance,
} from '../../__tests__/__mock__/helpers/utils';
import type { ToolbarItem } from '../../header_panel/types';
import { SEARCH_PANEL_ITEM_NAME } from '../const';

const SEARCH_PANEL_SELECTOR = '.dx-datagrid-search-panel';

const findSearchItem = (
  items: ToolbarItem[] | undefined,
): ToolbarItem | undefined => items?.find((item) => item.name === SEARCH_PANEL_ITEM_NAME);

const getSearchPanel = (
  instance: DataGridInstance,
): HTMLElement | null => instance.element().querySelector(SEARCH_PANEL_SELECTOR);

describe('SearchPanel', () => {
  beforeEach(() => {
    beforeTest();
  });

  afterEach(afterTest);

  describe('searchPanel options change', () => {
    it('should not invalidate headerPanel when changing option on invisible searchPanel', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1, a: 'test' }],
        searchPanel: {
          visible: false,
        },
      });

      const headerPanel = instance.getView('headerPanel');
      const invalidateSpy = jest.spyOn(headerPanel, '_invalidate');

      instance.option('searchPanel.placeholder', 'Search...');
      jest.runAllTimers();

      expect(invalidateSpy).not.toHaveBeenCalled();
    });

    it('should apply searchPanel option set while it was invisible once it becomes visible', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1, a: 'test' }],
        searchPanel: {
          visible: false,
        },
      });

      instance.option('searchPanel.placeholder', 'updated');
      jest.runAllTimers();

      const $searchPanel = $(instance.element()).find('.dx-datagrid-search-panel');
      expect($searchPanel.length).toBe(0);

      instance.option('searchPanel.visible', true);
      jest.runAllTimers();

      const $input = $(instance.element()).find('.dx-datagrid-search-panel input');
      expect($input.length).toBe(1);
      expect($input.attr('placeholder')).toBe('updated');
    });

    it('should update visible searchPanel option in runtime', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1, a: 'test' }],
        searchPanel: {
          visible: true,
          placeholder: 'initial',
        },
      });

      let $input = $(instance.element()).find('.dx-datagrid-search-panel input');
      expect($input.length).toBe(1);
      expect($input.attr('placeholder')).toBe('initial');

      instance.option('searchPanel.placeholder', 'updated');
      jest.runAllTimers();

      $input = $(instance.element()).find('.dx-datagrid-search-panel input');
      expect($input.attr('placeholder')).toBe('updated');
    });

    it('should keep the onToolbarPreparing changes to the search box when searchPanel.width changes', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        searchPanel: { visible: true, width: 200 },
        onToolbarPreparing: (e) => {
          const searchItem = findSearchItem(e.toolbarOptions.items as ToolbarItem[]);

          if (searchItem) {
            searchItem.location = 'before';
          }
        },
      });

      instance.option('searchPanel.width', 300);
      jest.runAllTimers();

      const searchPanel = getSearchPanel(instance);

      expect(searchPanel?.closest('.dx-toolbar-before')).not.toBeNull();
      expect(searchPanel?.style.width).toBe('300px');
    });

    it('should update the search box text when a searchPanel object with text is assigned', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        searchPanel: { visible: true },
      });

      instance.option('searchPanel', { text: 'abc' });
      jest.runAllTimers();

      expect(instance.getController('searchPanel').getSearchTextEditor()?.option('value')).toBe('abc');
    });

    it('should not re-render the search box when searchPanel.highlightSearchText changes', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        searchPanel: { visible: true },
      });
      const editorBeforeChange = instance.getController('searchPanel').getSearchTextEditor();

      instance.option('searchPanel.highlightSearchText', false);
      jest.runAllTimers();

      expect(instance.getController('searchPanel').getSearchTextEditor()).toBe(editorBeforeChange);
    });
  });

  describe('onToolbarPreparing', () => {
    it('should not pile up the changes made to the search box over header panel re-renders', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1 }],
        searchPanel: { visible: true },
        onToolbarPreparing: (e) => {
          const searchItem = findSearchItem(e.toolbarOptions.items as ToolbarItem[]);

          if (searchItem) {
            const renderSearchPanel = searchItem.template as (...args: unknown[]) => void;

            searchItem.template = (...args: unknown[]): void => {
              $(args[2] as Element).append($('<span>').addClass('caption').text('Find:'));
              renderSearchPanel(...args);
            };
          }
        },
      });

      instance.option('editing.allowAdding', true);
      jest.runAllTimers();
      instance.option('editing.allowAdding', false);
      jest.runAllTimers();

      expect(instance.element().querySelectorAll('.caption')).toHaveLength(1);
    });
  });

  describe('search text highlighting', () => {
    it('should highlight a non-string cell whose text equals the formatted search text', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ id: 1, price: 15 }],
        columns: [{
          dataField: 'price',
          dataType: 'number',
          format: { type: 'fixedPoint', precision: 2 },
        }],
        searchPanel: {
          visible: true,
          text: '15',
        },
      });
      jest.runAllTimers();

      const $highlighted = $(instance.element()).find('.dx-datagrid-search-text');
      expect($highlighted.length).toBe(1);
      expect($highlighted.text()).toBe('15.00');
    });

    it('should highlight the typed text, not the formatted one, in a string column', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ name: 'Mark' }],
        columns: [{
          dataField: 'name',
          dataType: 'string',
          customizeText: ({ valueText }): string => `Name: ${valueText}`,
        }],
        searchPanel: {
          visible: true,
          text: 'ar',
        },
      });
      jest.runAllTimers();

      const $highlighted = $(instance.element()).find('.dx-datagrid-search-text');
      expect($highlighted.length).toBe(1);
      expect($highlighted.text()).toBe('ar');
    });

    it('should highlight every match and keep the text around them', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ name: 'Mark Carter' }],
        searchPanel: {
          visible: true,
          text: 'AR',
        },
      });
      jest.runAllTimers();

      const $cell = $(instance.element()).find('.dx-data-row td').eq(0);
      expect($cell.html()).toBe(
        'M<span class="dx-datagrid-search-text">ar</span>k C<span class="dx-datagrid-search-text">ar</span>ter',
      );
    });

    it('should highlight the search text in the rows of a data row template', async () => {
      const { instance } = await createDataGrid({
        dataSource: [{ name: 'Mark' }],
        dataRowTemplate: (container, { data }): void => {
          $(container).append($('<tr>').append($('<td>').text(data.name)));
        },
        searchPanel: {
          visible: true,
          text: 'ar',
        },
      });
      jest.runAllTimers();

      const $highlighted = $(instance.element()).find('.dx-datagrid-search-text');
      expect($highlighted.length).toBe(1);
      expect($highlighted.text()).toBe('ar');
    });

    describe('when templates render asynchronously', () => {
      it('should highlight the search text in a cell without a template', async () => {
        const { instance } = await createDataGrid({
          dataSource: [{ name: 'Mark' }],
          templatesRenderAsynchronously: true,
          searchPanel: {
            visible: true,
            text: 'ar',
          },
        } as DataGridProperties);
        jest.runAllTimers();

        const $highlighted = $(instance.element()).find('.dx-datagrid-search-text');
        expect($highlighted.length).toBe(1);
        expect($highlighted.text()).toBe('ar');
      });

      it('should highlight the search text once in each cell template', async () => {
        const cellTemplate = (container, { text }): void => {
          $(container).append($('<span>').text(text));
        };
        const { instance } = await createDataGrid({
          dataSource: [{ name: 'Mark', city: 'Paris' }],
          columns: [
            { dataField: 'name', cellTemplate },
            { dataField: 'city', cellTemplate },
          ],
          templatesRenderAsynchronously: true,
          searchPanel: {
            visible: true,
            text: 'ar',
          },
        } as DataGridProperties);
        jest.runAllTimers();

        const $highlighted = $(instance.element()).find('.dx-datagrid-search-text');
        expect($highlighted.length).toBe(2);
        expect($highlighted.eq(0).text()).toBe('ar');
        expect($highlighted.eq(1).text()).toBe('ar');
      });

      it('should highlight the search text in a group row', async () => {
        const { instance } = await createDataGrid({
          dataSource: [{ name: 'Mark', city: 'Rome' }],
          columns: [{ dataField: 'name', groupIndex: 0 }, 'city'],
          templatesRenderAsynchronously: true,
          searchPanel: {
            visible: true,
            text: 'ar',
          },
        } as DataGridProperties);
        jest.runAllTimers();

        const $highlighted = $(instance.element()).find('.dx-group-cell .dx-datagrid-search-text');
        expect($highlighted.length).toBe(1);
        expect($highlighted.text()).toBe('ar');
      });
    });
  });
});
