import {
  afterEach, beforeEach, describe, expect, it,
} from '@jest/globals';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';
import { TextBoxModel } from '@ts/ui/__tests__/__mock__/model/textbox';

import {
  afterTest as afterTreeListTest,
  beforeTest as beforeTreeListTest,
  createTreeList,
} from '../../../tree_list/__tests__/__mock__/helpers/utils';
import { moveToolbarItemToBefore, trackToolbarPreparing } from '../../__tests__/__mock__/helpers/toolbar_preparing';
import {
  afterTest,
  beforeTest,
  createDataGrid,
  flushAsync,
} from '../../__tests__/__mock__/helpers/utils';
import type { GridCoreModel } from '../../__tests__/__mock__/model/grid_core';

const APPLY_FILTER_BUTTON_NAME = 'applyFilterButton';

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

describe('FilterRow apply filter button', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  describe('when filterRow.applyFilter is onClick', () => {
    it('should add the button to the toolbar', async () => {
      const toolbar = trackToolbarPreparing();
      const { component } = await createGrid({
        filterRow: { visible: true, applyFilter: 'onClick', applyFilterText: 'Apply now' },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });

      const button = component.getApplyFilterButton();

      expect(button.isShown()).toBe(true);
      expect(button.hasClass('dx-datagrid-toolbar-button')).toBe(true);
      expect(button.hasIcon('apply-filter')).toBe(true);
      expect(button.getHint()).toBe('Apply now');
      expect(button.getLocation()).toBe('after');
      expect(toolbar.getItem(APPLY_FILTER_BUTTON_NAME)).toMatchObject({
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
      expect(component.getApplyFilterButton().isDisabled()).toBe(true);
    });

    it('should be disabled while there is no entered value and get enabled on input', async () => {
      const { component } = await createGrid();

      expect(component.getApplyFilterButton().isDisabled()).toBe(true);

      await typeFilterValue(component, 'Bob');

      expect(component.getApplyFilterButton().isEnabled()).toBe(true);
    });

    it('should stay enabled when another feature re-renders the toolbar', async () => {
      const { component, instance } = await createGrid();

      await typeFilterValue(component, 'Bob');

      instance.option('searchPanel.visible', true);
      await flushAsync();

      expect(component.getApplyFilterButton().isEnabled()).toBe(true);
    });
  });

  describe('when the button is not needed', () => {
    it.each<{ title: string; filterRow: DataGridProperties['filterRow'] }>([
      { title: 'the filter row is hidden', filterRow: { visible: false, applyFilter: 'onClick' } },
      { title: 'applyFilter is auto', filterRow: { visible: true, applyFilter: 'auto' } },
    ])('should not add the button when $title', async ({ filterRow }) => {
      const { component } = await createGrid({ filterRow });

      expect(component.getApplyFilterButton().isShown()).toBe(false);
    });
  });

  describe('when filterRow options change at runtime', () => {
    it('should show and hide the button when filterRow.applyFilter changes', async () => {
      const { component, instance } = await createGrid({
        filterRow: { visible: true, applyFilter: 'auto' },
      });

      instance.option('filterRow.applyFilter', 'onClick');
      await flushAsync();

      expect(component.getApplyFilterButton().isShown()).toBe(true);

      instance.option('filterRow.applyFilter', 'auto');
      await flushAsync();

      expect(component.getApplyFilterButton().isShown()).toBe(false);
    });

    it('should show and hide the button when filterRow.visible changes', async () => {
      const { component, instance } = await createGrid({
        filterRow: { visible: false, applyFilter: 'onClick' },
      });

      instance.option('filterRow.visible', true);
      await flushAsync();

      expect(component.getApplyFilterButton().isShown()).toBe(true);

      instance.option('filterRow.visible', false);
      await flushAsync();

      expect(component.getApplyFilterButton().isShown()).toBe(false);
    });

    it('should show and hide the button when the filterRow object is assigned', async () => {
      const { component, instance } = await createGrid({
        filterRow: { visible: false },
      });

      instance.option('filterRow', { visible: true, applyFilter: 'onClick' });
      await flushAsync();

      expect(component.getApplyFilterButton().isShown()).toBe(true);

      instance.option('filterRow', { visible: true, applyFilter: 'auto' });
      await flushAsync();

      expect(component.getApplyFilterButton().isShown()).toBe(false);
    });

    it.each([null, undefined])('should hide the button when the filterRow object is set to %p', async (value) => {
      const { component, instance } = await createGrid();

      // @ts-expect-error JS users can set the filterRow option to null
      instance.option('filterRow', value);
      await flushAsync();

      expect(component.getApplyFilterButton().isShown()).toBe(false);
    });

    it('should update the hint and keep the onToolbarPreparing changes when filterRow.applyFilterText changes', async () => {
      const toolbar = trackToolbarPreparing(moveToolbarItemToBefore(APPLY_FILTER_BUTTON_NAME));
      const { component, instance } = await createGrid({
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });
      toolbar.resetCallCount();

      instance.option('filterRow.applyFilterText', 'Apply now');
      await flushAsync();

      const button = component.getApplyFilterButton();

      expect(toolbar.getCallCount()).toBe(1);
      expect(button.getHint()).toBe('Apply now');
      expect(button.getLocation()).toBe('before');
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
      const toolbar = trackToolbarPreparing();
      const { component, instance } = await createGrid({
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });
      toolbar.resetCallCount();

      instance.option(optionName, value);
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(0);
      expect(component.getApplyFilterButton().isShown()).toBe(true);
    });
  });

  describe('when the button is hidden', () => {
    it('should not raise onToolbarPreparing when filterRow.applyFilterText changes', async () => {
      const toolbar = trackToolbarPreparing();
      const { instance } = await createGrid({
        filterRow: { visible: true, applyFilter: 'auto' },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });
      toolbar.resetCallCount();

      instance.option('filterRow.applyFilterText', 'Apply now');
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(0);
    });

    it('should show the hint set while the button was hidden', async () => {
      const { component, instance } = await createGrid({
        filterRow: { visible: true, applyFilter: 'auto' },
      });

      instance.option('filterRow.applyFilterText', 'Apply now');
      await flushAsync();
      instance.option('filterRow.applyFilter', 'onClick');
      await flushAsync();

      expect(component.getApplyFilterButton().getHint()).toBe('Apply now');
    });
  });

  describe('when toolbar.items is set', () => {
    it('should show the button only while it is needed', async () => {
      const toolbar = trackToolbarPreparing();
      const { component, instance } = await createGrid({
        filterRow: { visible: true, applyFilter: 'auto' },
        toolbar: { items: [APPLY_FILTER_BUTTON_NAME] },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });

      expect(toolbar.getItem(APPLY_FILTER_BUTTON_NAME)?.visible).toBe(false);
      expect(component.getApplyFilterButton().isShown()).toBe(false);

      instance.option('filterRow.applyFilter', 'onClick');
      await flushAsync();

      expect(toolbar.getItem(APPLY_FILTER_BUTTON_NAME)?.visible).toBeUndefined();
      expect(component.getApplyFilterButton().isShown()).toBe(true);
    });

    it('should keep disabled set by the user when a value is entered', async () => {
      const { component } = await createGrid({
        toolbar: { items: [{ name: APPLY_FILTER_BUTTON_NAME, disabled: true }] },
      });

      await typeFilterValue(component, 'Bob');

      expect(component.getApplyFilterButton().isDisabled()).toBe(true);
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
