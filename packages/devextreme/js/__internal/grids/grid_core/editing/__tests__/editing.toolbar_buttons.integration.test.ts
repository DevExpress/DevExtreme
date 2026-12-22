import {
  afterEach, beforeEach, describe, expect, it,
} from '@jest/globals';
import type { Properties as DataGridProperties } from '@js/ui/data_grid';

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
import type { ToolbarButtonModel } from '../../__tests__/__mock__/model/toolbar_button';

const ADD_ROW_BUTTON_NAME = 'addRowButton';
const SAVE_BUTTON_NAME = 'saveButton';
const REVERT_BUTTON_NAME = 'revertButton';

type EditingOptions = DataGridProperties['editing'];

const getData = (): { id: number; name: string }[] => [
  { id: 1, name: 'Alice' },
  { id: 2, name: 'Bob' },
];

const createGrid = (
  options: DataGridProperties = {},
): ReturnType<typeof createDataGrid> => createDataGrid({
  dataSource: getData(),
  columns: ['name'],
  ...options,
});

const getBatchButtons = (component: GridCoreModel): ToolbarButtonModel[] => [
  component.getSaveChangesButton(),
  component.getCancelChangesButton(),
];

describe('Editing toolbar buttons', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  describe('add row button', () => {
    it('should be added to the toolbar when editing.allowAdding is true', async () => {
      const toolbar = trackToolbarPreparing();
      const { component } = await createGrid({
        editing: { allowAdding: true, texts: { addRow: 'New row' } },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });

      const button = component.getAddRowButton();

      expect(button.isShown()).toBe(true);
      expect(button.hasClass('dx-datagrid-toolbar-button')).toBe(true);
      expect(button.hasClass('dx-edit-button')).toBe(true);
      expect(button.hasIcon('edit-button-addrow')).toBe(true);
      expect(button.getHint()).toBe('New row');
      expect(button.getLocation()).toBe('after');
      expect(toolbar.getItem(ADD_ROW_BUTTON_NAME)).toMatchObject({
        location: 'after',
        locateInMenu: 'auto',
        showText: 'inMenu',
        options: { text: 'New row', hint: 'New row', disabled: false },
      });
    });

    it('should not be added when editing.allowAdding is false', async () => {
      const { component } = await createGrid({
        editing: { allowUpdating: true },
      });

      expect(component.getAddRowButton().isShown()).toBe(false);
    });

    it('should add a row on click', async () => {
      const { component, instance } = await createGrid({
        editing: { mode: 'batch', allowAdding: true },
      });

      component.getAddRowButton().click();
      await flushAsync();

      expect(instance.hasEditData()).toBe(true);
      expect(instance.getVisibleRows().some((row) => row.isNewRow)).toBe(true);
    });
  });

  describe('save and cancel buttons', () => {
    it.each<{ title: string; editing: EditingOptions }>([
      { title: 'allowUpdating', editing: { mode: 'batch', allowUpdating: true } },
      { title: 'allowAdding', editing: { mode: 'batch', allowAdding: true } },
      { title: 'allowDeleting', editing: { mode: 'batch', allowDeleting: true } },
      { title: 'allowUpdating as a function', editing: { mode: 'batch', allowUpdating: (): boolean => true } },
      { title: 'allowDeleting as a function', editing: { mode: 'batch', allowDeleting: (): boolean => true } },
    ])('should be added in batch mode with $title', async ({ editing }) => {
      const { component } = await createGrid({ editing });

      expect(getBatchButtons(component).every((button) => button.isShown())).toBe(true);
    });

    it.each<{ title: string; editing: EditingOptions }>([
      { title: 'batch mode without allow options', editing: { mode: 'batch' } },
      { title: 'row mode', editing: { mode: 'row', allowUpdating: true, allowAdding: true } },
      { title: 'cell mode', editing: { mode: 'cell', allowUpdating: true, allowAdding: true } },
      { title: 'form mode', editing: { mode: 'form', allowUpdating: true, allowAdding: true } },
      { title: 'popup mode', editing: { mode: 'popup', allowUpdating: true, allowAdding: true } },
    ])('should not be added in $title', async ({ editing }) => {
      const { component } = await createGrid({ editing });

      expect(getBatchButtons(component).some((button) => button.isShown())).toBe(false);
    });

    it('should have the expected texts, icons and classes', async () => {
      const { component } = await createGrid({
        editing: {
          mode: 'batch',
          allowUpdating: true,
          texts: { saveAllChanges: 'Save all', cancelAllChanges: 'Cancel all' },
        },
      });

      const saveButton = component.getSaveChangesButton();
      const cancelButton = component.getCancelChangesButton();

      expect(saveButton.hasClass('dx-datagrid-toolbar-button')).toBe(true);
      expect(saveButton.hasClass('dx-edit-button')).toBe(true);
      expect(saveButton.hasIcon('edit-button-save')).toBe(true);
      expect(saveButton.getHint()).toBe('Save all');
      expect(cancelButton.hasClass('dx-datagrid-toolbar-button')).toBe(true);
      expect(cancelButton.hasClass('dx-edit-button')).toBe(true);
      expect(cancelButton.hasIcon('edit-button-cancel')).toBe(true);
      expect(cancelButton.getHint()).toBe('Cancel all');
    });

    it('should be placed in the order add row, save, cancel', async () => {
      const toolbar = trackToolbarPreparing();
      await createGrid({
        editing: { mode: 'batch', allowAdding: true },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });

      expect(toolbar.getItemNames()).toEqual([
        ADD_ROW_BUTTON_NAME, SAVE_BUTTON_NAME, REVERT_BUTTON_NAME,
      ]);
    });

    it('should be disabled without changes and get enabled after a batch change', async () => {
      const { component, instance } = await createGrid({
        editing: { mode: 'batch', allowUpdating: true },
      });

      expect(getBatchButtons(component).every((button) => button.isDisabled())).toBe(true);

      instance.cellValue(0, 'name', 'Jack');
      await flushAsync();

      expect(getBatchButtons(component).every((button) => button.isEnabled())).toBe(true);
    });

    it('should save the changes on a save button click', async () => {
      const dataSource = getData();
      const { component, instance } = await createGrid({
        dataSource,
        editing: { mode: 'batch', allowUpdating: true },
      });

      instance.cellValue(0, 'name', 'Jack');
      await flushAsync();

      component.getSaveChangesButton().click();
      await flushAsync();
      await flushAsync();

      expect(dataSource[0].name).toBe('Jack');
      expect(instance.hasEditData()).toBe(false);
      expect(getBatchButtons(component).every((button) => button.isDisabled())).toBe(true);
    });

    it('should cancel the changes on a cancel button click', async () => {
      const { component, instance } = await createGrid({
        editing: { mode: 'batch', allowUpdating: true },
      });

      instance.cellValue(0, 'name', 'Jack');
      await flushAsync();

      component.getCancelChangesButton().click();
      await flushAsync();

      expect(instance.hasEditData()).toBe(false);
      expect(instance.cellValue(0, 'name')).toBe('Alice');
      expect(getBatchButtons(component).every((button) => button.isDisabled())).toBe(true);
    });

    it('should stay enabled when another feature re-renders the toolbar', async () => {
      const { component, instance } = await createGrid({
        editing: { mode: 'batch', allowUpdating: true },
      });

      instance.cellValue(0, 'name', 'Jack');
      await flushAsync();

      instance.option('searchPanel.visible', true);
      await flushAsync();

      expect(getBatchButtons(component).every((button) => button.isEnabled())).toBe(true);
    });
  });

  describe('when editing options change at runtime', () => {
    it('should show and hide the add row button when editing.allowAdding changes', async () => {
      const { component, instance } = await createGrid({
        editing: { allowAdding: false },
      });

      instance.option('editing.allowAdding', true);
      await flushAsync();

      expect(component.getAddRowButton().isShown()).toBe(true);

      instance.option('editing.allowAdding', false);
      await flushAsync();

      expect(component.getAddRowButton().isShown()).toBe(false);
    });

    it('should show and hide the save and cancel buttons when editing.mode changes', async () => {
      const { component, instance } = await createGrid({
        editing: { mode: 'row', allowUpdating: true },
      });

      instance.option('editing.mode', 'batch');
      await flushAsync();

      expect(getBatchButtons(component).every((button) => button.isShown())).toBe(true);

      instance.option('editing.mode', 'row');
      await flushAsync();

      expect(getBatchButtons(component).some((button) => button.isShown())).toBe(false);
    });

    it.each(['allowUpdating', 'allowDeleting'])('should show and hide the save and cancel buttons when editing.%s changes', async (optionName) => {
      const { component, instance } = await createGrid({
        editing: { mode: 'batch' },
      });

      instance.option(`editing.${optionName}`, true);
      await flushAsync();

      expect(getBatchButtons(component).every((button) => button.isShown())).toBe(true);

      instance.option(`editing.${optionName}`, false);
      await flushAsync();

      expect(getBatchButtons(component).some((button) => button.isShown())).toBe(false);
    });

    it('should show and hide the buttons when the editing object is assigned', async () => {
      const { component, instance } = await createGrid({
        editing: { mode: 'row' },
      });

      instance.option('editing', { mode: 'batch', allowAdding: true });
      await flushAsync();

      expect(component.getAddRowButton().isShown()).toBe(true);
      expect(getBatchButtons(component).every((button) => button.isShown())).toBe(true);

      instance.option('editing', { mode: 'row', allowAdding: false });
      await flushAsync();

      expect(component.getAddRowButton().isShown()).toBe(false);
      expect(getBatchButtons(component).some((button) => button.isShown())).toBe(false);
    });

    it.each([null, undefined])('should hide the buttons when the editing object is set to %p', async (value) => {
      const { component, instance } = await createGrid({
        editing: { mode: 'batch', allowAdding: true },
      });

      // @ts-expect-error JS users can set the editing option to null
      instance.option('editing', value);
      await flushAsync();

      expect(component.getAddRowButton().isShown()).toBe(false);
      expect(getBatchButtons(component).some((button) => button.isShown())).toBe(false);
    });

    it.each([null, undefined])('should reset the hint when editing.texts is set to %p', async (value) => {
      const { component, instance } = await createGrid({
        editing: { allowAdding: true, texts: { addRow: 'New row' } },
      });

      instance.option('editing.texts', value);
      await flushAsync();

      expect(component.getAddRowButton().getHint()).not.toBe('New row');
    });

    it('should keep one add row button after a row is edited and the editing is canceled', async () => {
      const toolbar = trackToolbarPreparing();
      const { component, instance } = await createGrid({
        editing: { mode: 'row', allowAdding: true, allowUpdating: true },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });

      instance.editRow(0);
      await flushAsync();
      instance.cancelEditData();
      await flushAsync();

      expect(toolbar.getItemNames()).toEqual([ADD_ROW_BUTTON_NAME]);
      expect(component.getAddRowButton().isShown()).toBe(true);
    });

    it.each([
      {
        optionName: 'addRow',
        buttonName: ADD_ROW_BUTTON_NAME,
        getButton: (component: GridCoreModel): ToolbarButtonModel => component.getAddRowButton(),
      },
      {
        optionName: 'saveAllChanges',
        buttonName: SAVE_BUTTON_NAME,
        getButton: (component: GridCoreModel): ToolbarButtonModel => component
          .getSaveChangesButton(),
      },
      {
        optionName: 'cancelAllChanges',
        buttonName: REVERT_BUTTON_NAME,
        getButton: (component: GridCoreModel): ToolbarButtonModel => component
          .getCancelChangesButton(),
      },
    ])('should update the hint and keep the onToolbarPreparing changes when editing.texts.$optionName changes', async ({ optionName, buttonName, getButton }) => {
      const toolbar = trackToolbarPreparing(moveToolbarItemToBefore(buttonName));
      const { component, instance } = await createGrid({
        editing: { mode: 'batch', allowAdding: true },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });
      toolbar.resetCallCount();

      instance.option(`editing.texts.${optionName}`, 'New text');
      await flushAsync();

      const button = getButton(component);

      expect(toolbar.getCallCount()).toBe(1);
      expect(button.getHint()).toBe('New text');
      expect(button.getLocation()).toBe('before');
    });

    it('should not raise onToolbarPreparing when useLegacyColumnButtonTemplate changes', async () => {
      const toolbar = trackToolbarPreparing();
      const { instance } = await createGrid({
        editing: { mode: 'batch', allowAdding: true },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });
      toolbar.resetCallCount();

      instance.option('useLegacyColumnButtonTemplate', true);
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(0);
    });
  });

  describe('when an editing option does not affect the buttons', () => {
    it.each([
      { title: 'editing.popup.title', optionName: 'editing.popup.title', value: 'Edit' },
      { title: 'editing.form.colCount', optionName: 'editing.form.colCount', value: 1 },
      { title: 'editing.startEditAction', optionName: 'editing.startEditAction', value: 'dblClick' },
      { title: 'editing.useIcons', optionName: 'editing.useIcons', value: true },
      { title: 'editing.texts.editRow', optionName: 'editing.texts.editRow', value: 'Change' },
      { title: 'the editing.texts object without button texts', optionName: 'editing.texts', value: { editRow: 'Change' } },
      { title: 'the editing object without button options', optionName: 'editing', value: { useIcons: true } },
    ])('should not raise onToolbarPreparing when $title changes', async ({ optionName, value }) => {
      const toolbar = trackToolbarPreparing();
      const { component, instance } = await createGrid({
        editing: { mode: 'batch', allowAdding: true },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });
      toolbar.resetCallCount();

      instance.option(optionName, value);
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(0);
      expect(component.getAddRowButton().isShown()).toBe(true);
      expect(getBatchButtons(component).every((button) => button.isShown())).toBe(true);
    });
  });

  describe('when the buttons are hidden', () => {
    it.each(['addRow', 'saveAllChanges', 'cancelAllChanges'])('should not raise onToolbarPreparing when editing.texts.%s changes', async (optionName) => {
      const toolbar = trackToolbarPreparing();
      const { instance } = await createGrid({
        editing: { mode: 'row', allowUpdating: true },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });
      toolbar.resetCallCount();

      instance.option(`editing.texts.${optionName}`, 'New text');
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(0);
    });

    it('should show the hint set while the button was hidden', async () => {
      const { component, instance } = await createGrid({
        editing: { allowAdding: false },
      });

      instance.option('editing.texts.addRow', 'New row');
      await flushAsync();
      instance.option('editing.allowAdding', true);
      await flushAsync();

      expect(component.getAddRowButton().getHint()).toBe('New row');
    });
  });

  describe('when toolbar.items is set', () => {
    it('should show the buttons only while they are needed', async () => {
      const toolbar = trackToolbarPreparing();
      const { component, instance } = await createGrid({
        editing: { mode: 'row' },
        toolbar: { items: [ADD_ROW_BUTTON_NAME, SAVE_BUTTON_NAME, REVERT_BUTTON_NAME] },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });

      expect(toolbar.getItems().map((item) => item.visible)).toEqual([false, false, false]);

      instance.option('editing', { mode: 'batch', allowAdding: true });
      await flushAsync();

      expect(toolbar.getItems().map((item) => item.visible)).toEqual([
        undefined, undefined, undefined,
      ]);
      expect(component.getAddRowButton().isShown()).toBe(true);
      expect(getBatchButtons(component).every((button) => button.isShown())).toBe(true);
    });

    it('should keep disabled set by the user after a batch change', async () => {
      const { component, instance } = await createGrid({
        editing: { mode: 'batch', allowUpdating: true },
        toolbar: {
          items: [{ name: SAVE_BUTTON_NAME, disabled: true }, REVERT_BUTTON_NAME],
        },
      });

      instance.cellValue(0, 'name', 'Jack');
      await flushAsync();

      expect(component.getSaveChangesButton().isDisabled()).toBe(true);
      expect(component.getCancelChangesButton().isEnabled()).toBe(true);
    });
  });
});

describe('TreeList editing toolbar buttons', () => {
  beforeEach(beforeTreeListTest);

  afterEach(afterTreeListTest);

  it('should show the add row, save and cancel buttons in batch mode', async () => {
    const { component, instance } = await createTreeList({
      dataSource: getData(),
      columns: ['name'],
      editing: { mode: 'batch', allowAdding: true, allowUpdating: true },
    });

    expect(component.getAddRowButton().isShown()).toBe(true);
    expect(getBatchButtons(component).every((button) => button.isShown())).toBe(true);
    expect(getBatchButtons(component).every((button) => button.isDisabled())).toBe(true);

    instance.cellValue(0, 'name', 'Jack');
    await flushAsync();

    expect(getBatchButtons(component).every((button) => button.isEnabled())).toBe(true);
  });
});
