import {
  afterEach, beforeEach, describe, expect, it,
} from '@jest/globals';
import type { Properties as DataGridProperties, ToolbarPreparingEvent } from '@js/ui/data_grid';
import { TextBoxModel } from '@ts/ui/__tests__/__mock__/model/textbox';

import {
  afterTest as afterTreeListTest,
  beforeTest as beforeTreeListTest,
  createTreeList,
} from '../../../tree_list/__tests__/__mock__/helpers/utils';
import {
  afterTest,
  beforeTest,
  createDataGrid,
  flushAsync,
} from '../../__tests__/__mock__/helpers/utils';
import type { GridCoreModel } from '../../__tests__/__mock__/model/grid_core';
import type { ToolbarItem } from '../../header_panel/types';

const APPLY_FILTER_BUTTON_NAME = 'applyFilterButton';
const DISABLED_CLASS = 'dx-state-disabled';
const HIDDEN_SELECTOR = '.dx-hidden, .dx-state-invisible';

const DATA = [
  { id: 1, name: 'Alice' },
  { id: 2, name: 'Bob' },
];

const createGrid = (
  options: DataGridProperties = {},
): ReturnType<typeof createDataGrid> => createDataGrid({
  dataSource: DATA,
  columns: ['name'],
  filterRow: { visible: true, applyFilter: 'onClick' },
  ...options,
});

const typeFilterValue = async (component: GridCoreModel, value: string): Promise<void> => {
  component.getFilterRow().getFilterCell(0).getEditor(TextBoxModel).setValue(value);
  await flushAsync();
};

const isApplyFilterButtonShown = (component: GridCoreModel): boolean => {
  const button = component.getApplyFilterButton();

  return button !== null && button.closest(HIDDEN_SELECTOR) === null;
};

const isApplyFilterButtonDisabled = (component: GridCoreModel): boolean => component
  .getApplyFilterButton()
  .classList
  .contains(DISABLED_CLASS);

const findApplyFilterItem = (
  e: ToolbarPreparingEvent,
): ToolbarItem | undefined => (e.toolbarOptions.items as ToolbarItem[])
  .find((item) => item.name === APPLY_FILTER_BUTTON_NAME);

describe('FilterRow apply filter button', () => {
  beforeEach(beforeTest);
  afterEach(afterTest);

  describe('when filterRow.applyFilter is onClick', () => {
    it('should add the button to the toolbar', async () => {
      const preparedItems: (ToolbarItem | undefined)[] = [];
      const { component } = await createGrid({
        filterRow: { visible: true, applyFilter: 'onClick', applyFilterText: 'Apply now' },
        onToolbarPreparing: (e) => {
          preparedItems.push(findApplyFilterItem(e));
        },
      });

      const button = component.getApplyFilterButton();

      expect(button).not.toBeNull();
      expect(button.classList.contains('dx-datagrid-toolbar-button')).toBe(true);
      expect(button.querySelector('.dx-icon-apply-filter')).not.toBeNull();
      expect(button.getAttribute('title')).toBe('Apply now');
      expect(button.closest('.dx-toolbar-after')).not.toBeNull();
      expect(preparedItems.at(-1)).toMatchObject({
        location: 'after',
        locateInMenu: 'auto',
        showText: 'inMenu',
        options: { text: 'Apply now', hint: 'Apply now' },
      });
    });

    it('should apply the entered filter value on click', async () => {
      const { component, instance } = await createGrid();

      await typeFilterValue(component, 'Bob');

      expect(instance.columnOption('name', 'filterValue')).toBeUndefined();

      component.getApplyFilterButton().click();
      await flushAsync();

      expect(instance.columnOption('name', 'filterValue')).toBe('Bob');
      expect(component.getDataRows()).toHaveLength(1);
      expect(component.getFilterRow().getElement()?.querySelector('.dx-highlight-outline')).toBeNull();
      expect(isApplyFilterButtonDisabled(component)).toBe(true);
    });

    it('should be disabled while there is no entered value and get enabled on input', async () => {
      const { component } = await createGrid();

      expect(isApplyFilterButtonDisabled(component)).toBe(true);

      await typeFilterValue(component, 'Bob');

      expect(isApplyFilterButtonDisabled(component)).toBe(false);
    });

    it('should stay enabled when another feature re-renders the toolbar', async () => {
      const { component, instance } = await createGrid();

      await typeFilterValue(component, 'Bob');

      instance.option('searchPanel.visible', true);
      await flushAsync();

      expect(isApplyFilterButtonDisabled(component)).toBe(false);
    });
  });

  describe('when the button is not needed', () => {
    it.each<DataGridProperties['filterRow']>([
      { visible: false, applyFilter: 'onClick' },
      { visible: true, applyFilter: 'auto' },
    ])('should not add the button for filterRow %o', async (filterRow) => {
      const { component } = await createGrid({ filterRow });

      expect(isApplyFilterButtonShown(component)).toBe(false);
    });
  });

  describe('when filterRow options change at runtime', () => {
    it('should show and hide the button when filterRow.applyFilter changes', async () => {
      const { component, instance } = await createGrid({
        filterRow: { visible: true, applyFilter: 'auto' },
      });

      instance.option('filterRow.applyFilter', 'onClick');
      await flushAsync();

      expect(isApplyFilterButtonShown(component)).toBe(true);

      instance.option('filterRow.applyFilter', 'auto');
      await flushAsync();

      expect(isApplyFilterButtonShown(component)).toBe(false);
    });

    it('should show and hide the button when filterRow.visible changes', async () => {
      const { component, instance } = await createGrid({
        filterRow: { visible: false, applyFilter: 'onClick' },
      });

      instance.option('filterRow.visible', true);
      await flushAsync();

      expect(isApplyFilterButtonShown(component)).toBe(true);

      instance.option('filterRow.visible', false);
      await flushAsync();

      expect(isApplyFilterButtonShown(component)).toBe(false);
    });

    it('should show and hide the button when the filterRow object is assigned', async () => {
      const { component, instance } = await createGrid({
        filterRow: { visible: false },
      });

      instance.option('filterRow', { visible: true, applyFilter: 'onClick' });
      await flushAsync();

      expect(isApplyFilterButtonShown(component)).toBe(true);

      instance.option('filterRow', { visible: true, applyFilter: 'auto' });
      await flushAsync();

      expect(isApplyFilterButtonShown(component)).toBe(false);
    });

    it('should update the hint and keep the onToolbarPreparing changes when filterRow.applyFilterText changes', async () => {
      let toolbarPreparingCount = 0;
      const { component, instance } = await createGrid({
        onToolbarPreparing: (e) => {
          toolbarPreparingCount += 1;
          const applyFilterItem = findApplyFilterItem(e);

          if (applyFilterItem) {
            applyFilterItem.location = 'before';
          }
        },
      });
      const countBeforeChange = toolbarPreparingCount;

      instance.option('filterRow.applyFilterText', 'Apply now');
      await flushAsync();

      const button = component.getApplyFilterButton();

      expect(toolbarPreparingCount).toBe(countBeforeChange + 1);
      expect(button.getAttribute('title')).toBe('Apply now');
      expect(button.closest('.dx-toolbar-before')).not.toBeNull();
    });
  });

  describe('when a filterRow option does not affect the button', () => {
    it.each([
      { title: 'filterRow.showOperationChooser', optionName: 'filterRow.showOperationChooser', value: false },
      { title: 'filterRow.operationDescriptions.equal', optionName: 'filterRow.operationDescriptions.equal', value: 'Is' },
      { title: 'filterRow.betweenStartText', optionName: 'filterRow.betweenStartText', value: 'From' },
      { title: 'filterRow.resetOperationText', optionName: 'filterRow.resetOperationText', value: 'Clear' },
      { title: 'filterRow.showAllText', optionName: 'filterRow.showAllText', value: 'Everything' },
      { title: 'the filterRow object without button options', optionName: 'filterRow', value: { showAllText: 'Everything' } },
    ])('should not raise onToolbarPreparing when $title changes', async ({ optionName, value }) => {
      let toolbarPreparingCount = 0;
      const { component, instance } = await createGrid({
        onToolbarPreparing: () => {
          toolbarPreparingCount += 1;
        },
      });
      const countBeforeChange = toolbarPreparingCount;

      instance.option(optionName, value);
      await flushAsync();

      expect(toolbarPreparingCount).toBe(countBeforeChange);
      expect(isApplyFilterButtonShown(component)).toBe(true);
    });
  });

  describe('when the button is hidden', () => {
    it('should not raise onToolbarPreparing when filterRow.applyFilterText changes', async () => {
      let toolbarPreparingCount = 0;
      const { instance } = await createGrid({
        filterRow: { visible: true, applyFilter: 'auto' },
        onToolbarPreparing: () => {
          toolbarPreparingCount += 1;
        },
      });
      const countBeforeChange = toolbarPreparingCount;

      instance.option('filterRow.applyFilterText', 'Apply now');
      await flushAsync();

      expect(toolbarPreparingCount).toBe(countBeforeChange);
    });

    it('should show the hint set while the button was hidden', async () => {
      const { component, instance } = await createGrid({
        filterRow: { visible: true, applyFilter: 'auto' },
      });

      instance.option('filterRow.applyFilterText', 'Apply now');
      await flushAsync();
      instance.option('filterRow.applyFilter', 'onClick');
      await flushAsync();

      expect(component.getApplyFilterButton().getAttribute('title')).toBe('Apply now');
    });
  });

  describe('when toolbar.items is set', () => {
    it('should show the button only while it is needed', async () => {
      const preparedItems: (ToolbarItem | undefined)[] = [];
      const { component, instance } = await createGrid({
        filterRow: { visible: true, applyFilter: 'auto' },
        toolbar: { items: [APPLY_FILTER_BUTTON_NAME] },
        onToolbarPreparing: (e) => {
          preparedItems.push(findApplyFilterItem(e));
        },
      });

      expect(preparedItems.at(-1)?.visible).toBe(false);
      expect(isApplyFilterButtonShown(component)).toBe(false);

      instance.option('filterRow.applyFilter', 'onClick');
      await flushAsync();

      expect(preparedItems.at(-1)?.visible).toBeUndefined();
      expect(isApplyFilterButtonShown(component)).toBe(true);
    });

    it('should keep disabled set by the user when a value is entered', async () => {
      const { component } = await createGrid({
        toolbar: { items: [{ name: APPLY_FILTER_BUTTON_NAME, disabled: true }] },
      });

      await typeFilterValue(component, 'Bob');

      expect(isApplyFilterButtonDisabled(component)).toBe(true);
    });
  });
});

describe('TreeList filter row apply filter button', () => {
  beforeEach(beforeTreeListTest);
  afterEach(afterTreeListTest);

  it('should apply the entered filter value on click', async () => {
    const { component, instance } = await createTreeList({
      dataSource: DATA,
      columns: ['name'],
      filterRow: { visible: true, applyFilter: 'onClick' },
    });

    await typeFilterValue(component, 'Bob');

    component.getApplyFilterButton().click();
    await flushAsync();

    expect(instance.columnOption('name', 'filterValue')).toBe('Bob');
    expect(component.getDataRows()).toHaveLength(1);
  });
});
