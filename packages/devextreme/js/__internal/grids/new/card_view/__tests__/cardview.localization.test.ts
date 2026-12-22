import {
  afterEach, beforeEach, describe, expect, it,
} from '@jest/globals';
import { formatMessage, loadMessages, locale } from '@js/localization';
import type { Properties as CardViewProperties } from '@js/ui/card_view';

import { HeaderFilterModel } from '../../../grid_core/__tests__/__mock__/model/header_filter';
import {
  afterTest,
  beforeTest,
  createCardView,
  flushAsync,
} from './__mock__/helpers/utils';

const testLocale = 'xx';
const testMessages = {
  [testLocale]: {
    'dxDataGrid-columnChooserTitle': 'xx - Column Chooser',
    'dxDataGrid-columnChooserEmptyText': 'xx - Drag a column here to hide it',
    'dxDataGrid-filterPanelCreateFilter': 'xx - Create Filter',
    'dxDataGrid-filterPanelClearFilter': 'xx - Clear',
    'dxDataGrid-filterPanelFilterEnabledHint': 'xx - Enable the filter',
    'dxFilterBuilder-and': 'xx - And',
    'dxFilterBuilder-or': 'xx - Or',
    'dxFilterBuilder-notAnd': 'xx - Not And',
    'dxFilterBuilder-notOr': 'xx - Not Or',
    'dxFilterBuilder-filterOperationBetween': 'xx - Between',
    'dxFilterBuilder-filterOperationEquals': 'xx - Equals',
    'dxFilterBuilder-filterOperationNotEquals': 'xx - Not Equals',
    'dxFilterBuilder-filterOperationLess': 'xx - Less',
    'dxFilterBuilder-filterOperationLessOrEquals': 'xx - Less Or Equals',
    'dxFilterBuilder-filterOperationGreater': 'xx - Greater',
    'dxFilterBuilder-filterOperationGreaterOrEquals': 'xx - Greater Or Equals',
    'dxFilterBuilder-filterOperationStartsWith': 'xx - Starts With',
    'dxFilterBuilder-filterOperationContains': 'xx - Contains',
    'dxFilterBuilder-filterOperationNotContains': 'xx - Not Contains',
    'dxFilterBuilder-filterOperationEndsWith': 'xx - Ends With',
    'dxFilterBuilder-filterOperationIsBlank': 'xx - Is Blank',
    'dxFilterBuilder-filterOperationIsNotBlank': 'xx - Is Not Blank',
    'dxPagination-ariaLabel': 'xx - Page navigation',
    'dxDataGrid-sortingAscendingText': 'xx - Sort Ascending',
    'dxDataGrid-sortingDescendingText': 'xx - Sort Descending',
    'dxDataGrid-sortingClearText': 'xx - Clear Sorting',
    'dxDataGrid-editingConfirmDeleteMessage': 'xx - Are you sure you want to delete this record?',
    'dxDataGrid-editingDeleteRow': 'xx - Delete',
    'dxDataGrid-editingEditRow': 'xx - Edit',
    'dxDataGrid-editingSaveRowChanges': 'xx - Save',
    'dxCardView-editingAddCard': 'xx - Add a card',
    'dxDataGrid-editingCancelRowChanges': 'xx - Cancel',
    'dxDataGrid-trueText': 'xx - True',
    'dxDataGrid-falseText': 'xx - False',
    'dxDataGrid-noDataText': 'xx - No data',
    'dxDataGrid-headerFilterEmptyValue': 'xx - (Blanks)',
    'dxDataGrid-headerFilterOK': 'xx - OK',
    'dxDataGrid-headerFilterCancel': 'xx - Cancel',
    'dxDataGrid-searchPanelPlaceholder': 'xx - Search',
  },
};

describe('CardView', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  describe('Localization', () => {
    afterEach(() => {
      locale('en');
    });

    describe('Default option values', () => {
      it.each([
        ['sorting.ascendingText', 'xx - Sort Ascending'],
        ['sorting.descendingText', 'xx - Sort Descending'],
        ['sorting.clearText', 'xx - Clear Sorting'],
        ['noDataText', 'xx - No data'],
        ['searchPanel.placeholder', 'xx - Search'],
        ['pager.label', 'xx - Page navigation'],
        ['columnChooser.title', 'xx - Column Chooser'],
        ['columnChooser.emptyPanelText', 'xx - Drag a column here to hide it'],
        ['editing.texts.confirmDeleteMessage', 'xx - Are you sure you want to delete this record?'],
        ['editing.texts.deleteCard', 'xx - Delete'],
        ['editing.texts.editCard', 'xx - Edit'],
        ['editing.texts.saveCard', 'xx - Save'],
        ['editing.texts.addCard', 'xx - Add a card'],
        ['editing.texts.cancel', 'xx - Cancel'],
        ['headerFilter.texts.emptyValue', 'xx - (Blanks)'],
        ['headerFilter.texts.ok', 'xx - OK'],
        ['headerFilter.texts.cancel', 'xx - Cancel'],
        ['filterPanel.texts.createFilter', 'xx - Create Filter'],
        ['filterPanel.texts.clearFilter', 'xx - Clear'],
        ['filterPanel.texts.filterEnabledHint', 'xx - Enable the filter'],
        ['filterBuilder.groupOperationDescriptions.and', 'xx - And'],
        ['filterBuilder.groupOperationDescriptions.or', 'xx - Or'],
        ['filterBuilder.groupOperationDescriptions.notAnd', 'xx - Not And'],
        ['filterBuilder.groupOperationDescriptions.notOr', 'xx - Not Or'],
        ['filterBuilder.filterOperationDescriptions.between', 'xx - Between'],
        ['filterBuilder.filterOperationDescriptions.equal', 'xx - Equals'],
        ['filterBuilder.filterOperationDescriptions.notEqual', 'xx - Not Equals'],
        ['filterBuilder.filterOperationDescriptions.lessThan', 'xx - Less'],
        ['filterBuilder.filterOperationDescriptions.lessThanOrEqual', 'xx - Less Or Equals'],
        ['filterBuilder.filterOperationDescriptions.greaterThan', 'xx - Greater'],
        ['filterBuilder.filterOperationDescriptions.greaterThanOrEqual', 'xx - Greater Or Equals'],
        ['filterBuilder.filterOperationDescriptions.startsWith', 'xx - Starts With'],
        ['filterBuilder.filterOperationDescriptions.contains', 'xx - Contains'],
        ['filterBuilder.filterOperationDescriptions.notContains', 'xx - Not Contains'],
        ['filterBuilder.filterOperationDescriptions.endsWith', 'xx - Ends With'],
        ['filterBuilder.filterOperationDescriptions.isBlank', 'xx - Is Blank'],
        ['filterBuilder.filterOperationDescriptions.isNotBlank', 'xx - Is Not Blank'],
      ])('should return localized %s', async (optionName, expectedText) => {
        loadMessages(testMessages);
        locale(testLocale);

        const { instance } = await createCardView({
          dataSource: [],
          columns: ['id'],
        });

        expect(instance.option(optionName)).toBe(expectedText);
      });

      it('should return the text set in options instead of the localized one', async () => {
        loadMessages(testMessages);
        locale(testLocale);

        const { instance } = await createCardView({
          dataSource: [],
          columns: ['id'],
          sorting: {
            ascendingText: 'Custom ascending',
          },
        });

        expect(instance.option('sorting.ascendingText')).toBe('Custom ascending');
        expect(instance.option('sorting.descendingText')).toBe('xx - Sort Descending');
      });

      it('should keep localized texts when a sibling option is changed', async () => {
        loadMessages(testMessages);
        locale(testLocale);

        const { instance } = await createCardView({
          dataSource: [],
          columns: ['id'],
        });

        instance.option('sorting', { mode: 'multiple' });

        expect(instance.option('sorting.mode')).toBe('multiple');
        expect(instance.option('sorting.ascendingText')).toBe('xx - Sort Ascending');
      });

      it('should show an empty column chooser title when it is set to an empty string', async () => {
        loadMessages(testMessages);
        locale(testLocale);

        const { instance, component } = await createCardView({
          dataSource: [
            { id: 1, name: 'Test' },
          ],
          columns: ['id', 'name'],
          columnChooser: {
            enabled: true,
            mode: 'select',
            title: '',
          },
        });

        instance.showColumnChooser();

        await flushAsync();

        expect(component.getColumnChooser().isVisible()).toBe(true);
        expect(component.getColumnChooser().getTitle()).toBe('');
      });

      it('should show an empty no-data text when it is set to null', async () => {
        loadMessages(testMessages);
        locale(testLocale);

        const { component } = await createCardView({
          dataSource: [],
          columns: ['id', 'name'],
          noDataText: null,
        } as unknown as CardViewProperties);

        await flushAsync();

        expect(component.getNoDataElement()?.textContent?.trim()).toBe('');
      });
    });

    describe('Locale change after creation', () => {
      it('should keep no-data text and search placeholder of the creation locale after repaint', async () => {
        loadMessages(testMessages);

        const { instance, component } = await createCardView({
          dataSource: [],
          columns: ['id'],
          searchPanel: {
            visible: true,
          },
        });

        locale(testLocale);
        instance.repaint();

        await flushAsync();

        expect(component.getNoDataElement()?.textContent?.trim()).toBe('No data');
        expect(component.getSearchEditor().getInput().placeholder).toBe('Search...');
      });

      it('should keep pager label and sorting menu texts of the creation locale after repaint', async () => {
        loadMessages(testMessages);
        let menuItems: { text?: string }[] = [];

        const { instance, component } = await createCardView({
          dataSource: Array.from({ length: 50 }, (_, i) => ({ id: i + 1 })),
          columns: ['id'],
          headerPanel: {
            visible: true,
          },
          onContextMenuPreparing: (e) => {
            menuItems = e.items ?? [];
          },
        });

        locale(testLocale);
        instance.repaint();

        await flushAsync();

        component.getHeaderPanel().getHeaderItemByIndex(0).getElement().dispatchEvent(
          new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window }),
        );

        expect(component.getPager().getElement()?.getAttribute('aria-label')).toBe('Page navigation');
        expect(menuItems[0].text).toBe('Sort Ascending');
      });
    });

    it('should use formatMessage for column captions', async () => {
      const dictionary = {
        en: {
          Company: 'Company',
          Address: 'Address',
        },
        xx: {
          Company: 'xx - Company',
          Address: 'xx - Address',
        },
      };

      loadMessages(dictionary);
      locale('xx');

      const { instance } = await createCardView({
        dataSource: [
          { id: 1, company: 'Test Company', address: 'Test Address' },
        ],
        columns: [
          {
            dataField: 'company',
            caption: formatMessage('Company'),
          },
          {
            dataField: 'address',
            caption: formatMessage('Address'),
          },
        ],
      });

      const columns = instance.option('columns') as { caption?: string }[];

      expect(columns[0].caption).toBe('xx - Company');
      expect(columns[1].caption).toBe('xx - Address');
    });

    it('should change column captions when locale changes', async () => {
      const dictionary = {
        en: {
          Company: 'Company',
        },
        de: {
          Company: 'Firma',
        },
        xx: {
          Company: 'xx - Company',
        },
      };

      loadMessages(dictionary);

      const { instance, component } = await createCardView({
        dataSource: [
          { id: 1, company: 'Test Company' },
        ],
        columns: [
          {
            dataField: 'company',
            caption: formatMessage('Company'),
          },
        ],
      });

      let columns = instance.option('columns') as { caption?: string }[];
      expect(columns[0].caption).toBe('Company');

      locale('de');
      component.apiOption('columns', [
        {
          dataField: 'company',
          caption: formatMessage('Company'),
        },
      ]);

      columns = instance.option('columns') as { caption?: string }[];
      expect(columns[0].caption).toBe('Firma');

      locale('xx');
      component.apiOption('columns', [
        {
          dataField: 'company',
          caption: formatMessage('Company'),
        },
      ]);

      columns = instance.option('columns') as { caption?: string }[];
      expect(columns[0].caption).toBe('xx - Company');
    });

    it('should localize columnChooser title', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { instance, component } = await createCardView({
        dataSource: [
          { id: 1, name: 'Test' },
        ],
        columns: ['id', 'name'],
        columnChooser: {
          enabled: true,
          mode: 'select',
        },
      });

      instance.showColumnChooser();

      await flushAsync();

      const columnChooser = component.getColumnChooser();

      expect(columnChooser.isVisible()).toBe(true);
      expect(columnChooser.getTitle()).toBe('xx - Column Chooser');
    });

    it('should localize FilterPanel create filter button', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { component } = await createCardView({
        dataSource: [
          { id: 1, name: 'Test' },
        ],
        columns: ['id', 'name'],
        filterPanel: {
          visible: true,
        },
      });

      await flushAsync();

      const filterPanel = component.getFilterPanel();

      expect(filterPanel.isVisible()).toBe(true);
      expect(filterPanel.getCreateFilterButton().textContent).toBe('xx - Create Filter');
    });

    it('should localize FilterPanel clear filter button', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { instance, component } = await createCardView({
        dataSource: [
          { id: 1, name: 'Test' },
        ],
        columns: ['id', 'name'],
        filterPanel: {
          visible: true,
        },
      });

      instance.option('filterValue', ['id', '=', 1]);

      await flushAsync();

      const filterPanel = component.getFilterPanel();

      expect(filterPanel.isVisible()).toBe(true);
      expect(filterPanel.getClearFilterButton().textContent).toBe('xx - Clear');
    });

    it('should localize FilterPanel checkbox hint', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { component } = await createCardView({
        dataSource: [
          { id: 1, name: 'Test' },
        ],
        columns: ['id', 'name'],
        filterPanel: {
          visible: true,
        },
        filterValue: ['id', '=', 1],
      });

      await flushAsync();

      const filterPanel = component.getFilterPanel();
      const checkbox = filterPanel.getEnableFilterCheckbox();

      expect(filterPanel.isVisible()).toBe(true);
      expect(checkbox.getInstance().$element().attr('title')).toBe('xx - Enable the filter');
    });

    it('should localize FilterBuilder groupOperationDescriptions', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { component } = await createCardView({
        dataSource: [
          { id: 1, name: 'Test' },
        ],
        columns: ['id', 'name'],
        filterPanel: {
          visible: true,
        },
      });

      await flushAsync();

      const filterPanel = component.getFilterPanel();
      const createFilterButton = filterPanel.getCreateFilterButton();
      createFilterButton.click();

      await flushAsync();

      const filterBuilder = component.getFilterBuilder();

      expect(filterBuilder.isVisible()).toBe(true);
      expect(filterBuilder.getGroupOperationButton().textContent?.trim()).toBe('xx - And');

      filterBuilder.getGroupOperationButton().click();

      await flushAsync();

      const treeView = filterBuilder.getTreeView();

      expect(treeView.getNodeByText('xx - And')).not.toBeNull();
      expect(treeView.getNodeByText('xx - Or')).not.toBeNull();
      expect(treeView.getNodeByText('xx - Not And')).not.toBeNull();
      expect(treeView.getNodeByText('xx - Not Or')).not.toBeNull();
    });

    it('should localize FilterBuilder filterOperationDescriptions for string fields', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { component } = await createCardView({
        dataSource: [
          { id: 1, name: 'Test', age: 25 },
        ],
        columns: ['id', 'name', 'age'],
        filterPanel: {
          visible: true,
        },
        filterValue: ['name', 'contains', ''],
      });

      await flushAsync();

      const filterPanel = component.getFilterPanel();
      const createFilterButton = filterPanel.getCreateFilterButton();
      createFilterButton.click();

      await flushAsync();

      const filterBuilder = component.getFilterBuilder();

      expect(filterBuilder.isVisible()).toBe(true);

      const operationButton = filterBuilder.getOperationButton();
      operationButton.click();

      await flushAsync();

      const operationTreeView = filterBuilder.getTreeView();

      expect(operationTreeView.getNodeByText('xx - Equals')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Not Equals')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Contains')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Not Contains')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Starts With')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Ends With')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Is Blank')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Is Not Blank')).not.toBeNull();
    });

    it('should localize FilterBuilder filterOperationDescriptions for number fields', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { component } = await createCardView({
        dataSource: [
          { id: 1, name: 'Test', age: 25 },
        ],
        columns: ['id', 'name', 'age'],
        filterPanel: {
          visible: true,
        },
        filterValue: ['age', '=', 25],
      });

      await flushAsync();

      const filterPanel = component.getFilterPanel();
      const createFilterButton = filterPanel.getCreateFilterButton();
      createFilterButton.click();

      await flushAsync();

      const filterBuilder = component.getFilterBuilder();

      expect(filterBuilder.isVisible()).toBe(true);

      const operationButton = filterBuilder.getOperationButton();
      operationButton.click();

      await flushAsync();

      const operationTreeView = filterBuilder.getTreeView();

      expect(operationTreeView.getNodeByText('xx - Equals')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Not Equals')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Less')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Less Or Equals')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Greater')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Greater Or Equals')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Between')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Is Blank')).not.toBeNull();
      expect(operationTreeView.getNodeByText('xx - Is Not Blank')).not.toBeNull();
    });

    it('should localize Pager aria-label', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { component } = await createCardView({
        dataSource: Array.from({ length: 50 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` })),
        columns: ['id', 'name'],
      });

      await flushAsync();

      const pager = component.getPager();
      const pagerElement = pager.getElement();

      expect(pagerElement).not.toBeNull();
      expect(pagerElement?.getAttribute('aria-label')).toBe('xx - Page navigation');
    });

    it('should localize sorting context menu items', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      let menuItems: { text?: string }[] = [];

      const { component } = await createCardView({
        dataSource: [
          { id: 1, name: 'Test 1' },
          { id: 2, name: 'Test 2' },
        ],
        columns: ['id', 'name'],
        headerPanel: {
          visible: true,
        },
        onContextMenuPreparing: (e) => {
          menuItems = e.items ?? [];
        },
      });

      await flushAsync();

      const headerPanel = component.getHeaderPanel();
      const headerItem = headerPanel.getHeaderItemByIndex(0);

      const mouseEvent = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        view: window,
      });
      headerItem.getElement().dispatchEvent(mouseEvent);

      expect(menuItems).toHaveLength(3);
      expect(menuItems[0].text).toBe('xx - Sort Ascending');
      expect(menuItems[1].text).toBe('xx - Sort Descending');
      expect(menuItems[2].text).toBe('xx - Clear Sorting');
    });

    it('should localize boolean column trueText and falseText', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { component } = await createCardView({
        dataSource: [
          { id: 1, name: 'Test 1', active: true },
          { id: 2, name: 'Test 2', active: false },
        ],
        columns: [
          'id',
          'name',
          { dataField: 'active', dataType: 'boolean' },
        ],
      });

      await flushAsync();

      const firstCard = component.getCard(0);
      const secondCard = component.getCard(1);

      expect(firstCard.getFieldValue(2)).toBe('xx - True');
      expect(secondCard.getFieldValue(2)).toBe('xx - False');
    });

    it('should find cards by the localized boolean column text', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { instance } = await createCardView({
        dataSource: [
          { id: 1, active: true },
          { id: 2, active: false },
        ],
        keyExpr: 'id',
        columns: [
          'id',
          { dataField: 'active', dataType: 'boolean' },
        ],
        searchPanel: {
          text: 'xx - False',
        },
      });

      await flushAsync();

      expect(instance.getVisibleCards().map(({ key }) => key)).toEqual([2]);
    });

    it('should find cards by the boolean column text set in column options', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { instance, component } = await createCardView({
        dataSource: [
          { id: 1, active: true },
          { id: 2, active: false },
        ],
        keyExpr: 'id',
        columns: [
          'id',
          {
            dataField: 'active', dataType: 'boolean', trueText: 'Yes', falseText: 'No',
          },
        ],
        searchPanel: {
          text: 'Yes',
        },
      });

      await flushAsync();

      expect(instance.getVisibleCards().map(({ key }) => key)).toEqual([1]);
      expect(component.getCard(0).getFieldValue(1)).toBe('Yes');
    });

    it('should use the localized boolean column texts when they are set to undefined', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { instance, component } = await createCardView({
        dataSource: [
          { id: 1, active: true },
          { id: 2, active: false },
        ],
        keyExpr: 'id',
        columns: [
          'id',
          {
            dataField: 'active', dataType: 'boolean', trueText: undefined, falseText: undefined,
          },
        ],
        searchPanel: {
          text: 'xx - False',
        },
      });

      await flushAsync();

      expect(instance.getVisibleCards().map(({ key }) => key)).toEqual([2]);
      expect(component.getCard(0).getFieldValue(1)).toBe('xx - False');
    });

    it('should restore the localized boolean column text when it is reset to undefined', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { instance, component } = await createCardView({
        dataSource: [
          { id: 1, active: true },
        ],
        keyExpr: 'id',
        columns: [
          'id',
          { dataField: 'active', dataType: 'boolean', trueText: 'Yes' },
        ],
      });

      // @ts-expect-error columnOption is not declared in the CardView d.ts
      instance.columnOption('active', 'trueText', undefined);

      await flushAsync();

      expect(component.getCard(0).getFieldValue(1)).toBe('xx - True');
    });

    it('should localize noDataText', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { component } = await createCardView({
        dataSource: [],
        columns: ['id', 'name'],
      });

      await flushAsync();

      const noDataElement = component.getNoDataElement();

      expect(noDataElement).not.toBeNull();
      expect(noDataElement?.textContent?.trim()).toBe('xx - No data');
    });

    it('should localize noDataText when it is set to undefined', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { component } = await createCardView({
        dataSource: [],
        columns: ['id', 'name'],
        noDataText: undefined,
      });

      await flushAsync();

      expect(component.getNoDataElement()?.textContent?.trim()).toBe('xx - No data');
    });

    it('should localize header filter texts', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { component } = await createCardView({
        dataSource: [
          { id: 1, name: 'Test 1' },
          { id: 2, name: 'Test 2' },
          { id: 3, name: null },
        ],
        columns: [
          'id',
          'name',
        ],
        headerFilter: {
          visible: true,
        },
      });

      await flushAsync();

      const headerPanel = component.getHeaderPanel();
      headerPanel.getHeaderItemByIndex(1).getIcon().click();

      await flushAsync();

      const headerFilter = new HeaderFilterModel();

      expect(headerFilter.isVisible()).toBe(true);

      expect(headerFilter.getOKButton().textContent).toBe('xx - OK');
      expect(headerFilter.getCancelButton().textContent).toBe('xx - Cancel');
      expect(headerFilter.getListItem(0).textContent).toBe('xx - (Blanks)');
    });

    it('should localize searchPanel placeholder', async () => {
      loadMessages(testMessages);
      locale(testLocale);

      const { component } = await createCardView({
        dataSource: [
          { id: 1, name: 'Test 1' },
          { id: 2, name: 'Test 2' },
        ],
        columns: ['id', 'name'],
        searchPanel: {
          visible: true,
        },
      });

      await flushAsync();

      const searchEditor = component.getSearchEditor();
      const input = searchEditor.getInput();
      expect(input.placeholder).toBe('xx - Search');
    });

    describe('Editing texts', () => {
      it('should localize confirmDeleteMessage', async () => {
        loadMessages(testMessages);
        locale(testLocale);

        const { instance, component } = await createCardView({
          dataSource: [
            { id: 1, name: 'Test 1' },
            { id: 2, name: 'Test 2' },
          ],
          columns: ['id', 'name'],
          keyExpr: 'id',
          editing: {
            allowAdding: true,
            allowDeleting: true,
            allowUpdating: true,
          },
        });

        await flushAsync();

        instance.deleteCard(0);

        await flushAsync();

        const dialog = component.getConfirmationDialog();
        expect(dialog.isVisible()).toBe(true);
        expect(dialog.getMessage()).toBe('xx - Are you sure you want to delete this record?');

        const cancelButton = dialog.getCancelButton();
        cancelButton?.click();

        await flushAsync();
      });

      it('should localize saveCard and cancel', async () => {
        loadMessages(testMessages);
        locale(testLocale);

        const { instance, component } = await createCardView({
          dataSource: [
            { id: 1, name: 'Test 1' },
            { id: 2, name: 'Test 2' },
          ],
          columns: ['id', 'name'],
          keyExpr: 'id',
          editing: {
            allowAdding: true,
            allowDeleting: true,
            allowUpdating: true,
          },
        });

        await flushAsync();

        instance.editCard(0);

        await flushAsync();

        const editForm = component.getEditForm();
        expect(editForm.isVisible()).toBe(true);

        const saveButton = editForm.getSaveButton();
        expect(saveButton).not.toBeNull();
        expect(saveButton?.textContent?.trim()).toBe('xx - Save');

        const cancelButton = editForm.getCancelButton();
        expect(cancelButton).not.toBeNull();
        expect(cancelButton?.textContent?.trim()).toBe('xx - Cancel');
      });

      it('should localize saveCard when it is set to undefined', async () => {
        loadMessages(testMessages);
        locale(testLocale);

        const { instance, component } = await createCardView({
          dataSource: [
            { id: 1, name: 'Test 1' },
          ],
          columns: ['id', 'name'],
          keyExpr: 'id',
          editing: {
            allowUpdating: true,
            texts: {
              saveCard: undefined,
            },
          },
        });

        await flushAsync();

        instance.editCard(0);

        await flushAsync();

        expect(component.getEditForm().getSaveButton()?.textContent?.trim()).toBe('xx - Save');
      });

      it('should localize saveCard when it is set to undefined by its full path', async () => {
        loadMessages(testMessages);
        locale(testLocale);

        const { instance, component } = await createCardView({
          dataSource: [
            { id: 1, name: 'Test 1' },
          ],
          columns: ['id', 'name'],
          keyExpr: 'id',
          editing: {
            allowUpdating: true,
          },
          'editing.texts.saveCard': undefined,
        } as CardViewProperties);

        await flushAsync();

        instance.editCard(0);

        await flushAsync();

        expect(component.getEditForm().getSaveButton()?.textContent?.trim()).toBe('xx - Save');
      });

      it('should use localized editCard and deleteCard as the card button labels', async () => {
        loadMessages(testMessages);
        locale(testLocale);

        const { component } = await createCardView({
          dataSource: [
            { id: 1, name: 'Test 1' },
          ],
          columns: ['id', 'name'],
          keyExpr: 'id',
          editing: {
            allowDeleting: true,
            allowUpdating: true,
          },
        });

        await flushAsync();

        const card = component.getCard(0);
        expect(card.getEditButton().getAriaLabel()).toBe('xx - Edit');
        expect(card.getEditButton().getHint()).toBe('xx - Edit');
        expect(card.getDeleteButton().getAriaLabel()).toBe('xx - Delete');
        expect(card.getDeleteButton().getHint()).toBe('xx - Delete');
      });

      it('should use localized addCard as the add card button label', async () => {
        loadMessages(testMessages);
        locale(testLocale);

        const { component } = await createCardView({
          dataSource: [
            { id: 1, name: 'Test 1' },
          ],
          columns: ['id', 'name'],
          keyExpr: 'id',
          editing: {
            allowAdding: true,
          },
        });

        await flushAsync();

        const addCardButton = component.getAddCardButton();
        expect(addCardButton.getAriaLabel()).toBe('xx - Add a card');
        expect(addCardButton.getHint()).toBe('xx - Add a card');
      });

      it('should use custom editing texts as the button labels', async () => {
        const { component } = await createCardView({
          dataSource: [
            { id: 1, name: 'Test 1' },
          ],
          columns: ['id', 'name'],
          keyExpr: 'id',
          editing: {
            allowAdding: true,
            allowDeleting: true,
            allowUpdating: true,
            texts: {
              editCard: 'Custom edit',
              deleteCard: 'Custom delete',
              addCard: 'Custom add',
            },
          },
        });

        await flushAsync();

        const card = component.getCard(0);
        expect(card.getEditButton().getAriaLabel()).toBe('Custom edit');
        expect(card.getEditButton().getHint()).toBe('Custom edit');
        expect(card.getDeleteButton().getAriaLabel()).toBe('Custom delete');
        expect(card.getDeleteButton().getHint()).toBe('Custom delete');
        expect(component.getAddCardButton().getAriaLabel()).toBe('Custom add');
        expect(component.getAddCardButton().getHint()).toBe('Custom add');
      });

      it('should update the button labels when editing texts change at runtime', async () => {
        const { instance, component } = await createCardView({
          dataSource: [
            { id: 1, name: 'Test 1' },
          ],
          columns: ['id', 'name'],
          keyExpr: 'id',
          editing: {
            allowAdding: true,
            allowDeleting: true,
            allowUpdating: true,
          },
        });

        await flushAsync();

        instance.option('editing.texts.editCard', 'New edit');
        instance.option('editing.texts.deleteCard', 'New delete');
        instance.option('editing.texts.addCard', 'New add');

        await flushAsync();

        const card = component.getCard(0);
        expect(card.getEditButton().getAriaLabel()).toBe('New edit');
        expect(card.getEditButton().getHint()).toBe('New edit');
        expect(card.getDeleteButton().getAriaLabel()).toBe('New delete');
        expect(card.getDeleteButton().getHint()).toBe('New delete');
        expect(component.getAddCardButton().getAriaLabel()).toBe('New add');
        expect(component.getAddCardButton().getHint()).toBe('New add');
      });
    });
  });
});
