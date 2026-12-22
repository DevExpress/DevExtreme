import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import CustomStore from '@js/data/custom_store';
import type { ExportingEvent, Properties as DataGridProperties } from '@js/ui/data_grid';
import type { DataGridModel } from '@ts/grids/data_grid/__tests__/__mock__/model/data_grid';
import {
  moveToolbarItemToBefore,
  type ToolbarPreparingTracker,
  trackToolbarPreparing,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/toolbar_preparing';
import {
  afterTest,
  beforeTest,
  createDataGrid,
  type DataGridInstance,
  flushAsync,
} from '@ts/grids/grid_core/__tests__/__mock__/helpers/utils';
import { ToolbarButtonModel } from '@ts/grids/grid_core/__tests__/__mock__/model/toolbar_button';

const EXPORT_BUTTON_NAME = 'exportButton';

const DATA = [
  { id: 1, value: 'a' },
  { id: 2, value: 'b' },
];

const TEXTS = {
  exportTo: 'Download',
  exportAll: 'All to {0}',
  exportSelectedRows: 'Selected to {0}',
};

const SELECTORS = {
  buttonText: '.dx-button-text',
  toolbarItem: '.dx-toolbar-item',
  menu: '.dx-datagrid-export-menu',
  menuItem: '.dx-datagrid-export-menu .dx-list-item',
};

const CLASSES = {
  dropDownButton: 'dx-dropdownbutton',
  textInMenuOnly: 'dx-toolbar-text-auto-hide',
  locatedInMenuIfNoRoom: 'dx-toolbar-item-auto-hide',
};

const createGrid = (
  options: DataGridProperties = {},
): ReturnType<typeof createDataGrid> => createDataGrid({
  dataSource: DATA,
  columns: ['value'],
  export: { enabled: true, texts: TEXTS },
  onExporting: jest.fn(),
  ...options,
});

const getButton = (
  component: DataGridModel,
): ToolbarButtonModel => new ToolbarButtonModel(component.getExportButton().getElement());

// At the first render only the toolbar item gets the disabled state, so state checks read the item
const getToolbarItem = (
  component: DataGridModel,
): ToolbarButtonModel => new ToolbarButtonModel(
  component.getExportButton().getElement()?.closest<HTMLElement>(SELECTORS.toolbarItem) ?? null,
);

const isDropDownButton = (
  component: DataGridModel,
): boolean => getButton(component).hasClass(CLASSES.dropDownButton);

const getButtonText = (
  component: DataGridModel,
): string | null | undefined => component.getExportButton().getElement()
  ?.querySelector(SELECTORS.buttonText)
  ?.textContent;

const openMenu = (component: DataGridModel): void => {
  component.getExportButton().getButtonElement()?.click();
  jest.runAllTimers();
};

const getMenuItemTexts = (): (string | null)[] => Array
  .from(document.querySelectorAll(SELECTORS.menuItem), (item) => item.textContent);

const getMenuCount = (): number => document.querySelectorAll(SELECTORS.menu).length;

type ExportCall = Pick<ExportingEvent, 'format' | 'selectedRowsOnly'>;

// The event holds the grid instance, which Jest runs out of memory printing on a failed match
const trackExporting = (): {
  calls: ExportCall[];
  onExporting: (e: ExportingEvent) => void;
} => {
  const calls: ExportCall[] = [];

  return {
    calls,
    onExporting: ({ format, selectedRowsOnly }): void => {
      calls.push({ format, selectedRowsOnly });
    },
  };
};

const trackDisabledOnPreparing = (): {
  onToolbarPreparing: ToolbarPreparingTracker['onToolbarPreparing'];
  getDisabledValues: () => (boolean | undefined)[];
} => {
  const values: (boolean | undefined)[] = [];
  const { onToolbarPreparing } = trackToolbarPreparing((items) => {
    values.push(items.find((item) => item.name === EXPORT_BUTTON_NAME)?.disabled);
  });

  return {
    onToolbarPreparing,
    getDisabledValues: (): (boolean | undefined)[] => values,
  };
};

describe('Export button (T1337649)', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  it('should be named after export.texts.exportTo when several formats are offered', async () => {
    const { component } = await createDataGrid({
      dataSource: DATA,
      export: {
        enabled: true,
        formats: ['xlsx', 'pdf'],
        texts: { exportTo: 'Download the grid' },
      },
    });

    expect(component.getExportButton().getButtonElement()?.getAttribute('aria-label')).toBe('Download the grid');
  });
});

describe('Export toolbar button', () => {
  beforeEach(beforeTest);

  afterEach(afterTest);

  describe('rendering', () => {
    it('should render a single format as a button with its icon, the hint and the text shown only in the overflow menu', async () => {
      const { component } = await createGrid({
        export: { enabled: true, formats: ['xlsx'], texts: TEXTS },
      });

      const button = getButton(component);
      const toolbarItem = getToolbarItem(component);

      expect(isDropDownButton(component)).toBe(false);
      expect(button.hasIcon('xlsxfile')).toBe(true);
      expect(button.getHint()).toBe('All to Excel');
      expect(button.getLocation()).toBe('after');
      expect(getButtonText(component)).toBe('All to Excel');
      expect(toolbarItem.hasClass(CLASSES.textInMenuOnly)).toBe(true);
      expect(toolbarItem.hasClass(CLASSES.locatedInMenuIfNoRoom)).toBe(true);
    });

    it('should render several formats as a drop-down button with the exportTo hint and an export menu item per format', async () => {
      const { component } = await createGrid({
        export: { enabled: true, formats: ['xlsx', 'pdf'], texts: TEXTS },
      });

      const button = getButton(component);

      expect(isDropDownButton(component)).toBe(true);
      expect(button.hasIcon('export')).toBe(true);
      expect(button.getHint()).toBe('Download');
      expect(button.getLocation()).toBe('after');
      expect(getToolbarItem(component).hasClass(CLASSES.locatedInMenuIfNoRoom)).toBe(true);

      openMenu(component);

      expect(getMenuItemTexts()).toEqual(['All to Excel', 'All to PDF']);
    });
  });

  describe('click', () => {
    it('should raise onExporting with the format when the button is clicked', async () => {
      const exporting = trackExporting();
      const { component } = await createGrid({
        export: { enabled: true, formats: ['pdf'] },
        onExporting: exporting.onExporting,
      });

      getButton(component).click();

      expect(exporting.calls).toEqual([{ format: 'pdf', selectedRowsOnly: false }]);
    });
  });

  describe('disabled state', () => {
    it('should disable the button at the first render when no data column is visible', async () => {
      const disabledOnPreparing = trackDisabledOnPreparing();
      const { component } = await createGrid({
        columns: [{ dataField: 'value', visible: false }],
        onToolbarPreparing: disabledOnPreparing.onToolbarPreparing,
      });

      expect(disabledOnPreparing.getDisabledValues()[0]).toBe(true);
      expect(getToolbarItem(component).isDisabled()).toBe(true);
    });

    it('should disable the button until async data generates the columns, and keep it enabled after another feature re-renders the toolbar', async () => {
      let resolveLoad: (data: typeof DATA) => void = () => {};
      const store = new CustomStore({
        key: 'id',
        load: (): Promise<typeof DATA> => new Promise((resolve) => {
          resolveLoad = resolve;
        }),
      });
      const toolbar = trackToolbarPreparing();
      const { instance, component } = await createGrid({
        dataSource: store,
        keyExpr: undefined,
        columns: undefined,
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });

      expect(getToolbarItem(component).isDisabled()).toBe(true);

      resolveLoad(DATA);
      await flushAsync();

      expect(getToolbarItem(component).isEnabled()).toBe(true);

      toolbar.resetCallCount();
      instance.option('searchPanel.visible', true);
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(1);
      expect(getToolbarItem(component).isEnabled()).toBe(true);
    });

    it('should disable the button when no data column stays visible, by hiding or by grouping, and enable it when one is back', async () => {
      const { instance, component } = await createGrid({ groupPanel: { visible: true } });

      instance.columnOption('value', 'visible', false);
      await flushAsync();

      expect(getToolbarItem(component).isDisabled()).toBe(true);

      instance.columnOption('value', 'visible', true);
      await flushAsync();

      expect(getToolbarItem(component).isEnabled()).toBe(true);

      instance.columnOption('value', 'groupIndex', 0);
      await flushAsync();

      expect(getToolbarItem(component).isDisabled()).toBe(true);

      instance.columnOption('value', 'groupIndex', undefined);
      await flushAsync();

      expect(getToolbarItem(component).isEnabled()).toBe(true);
    });

    it('should keep the button disabled while batch changes are pending when another feature re-renders the toolbar', async () => {
      const toolbar = trackToolbarPreparing();
      const { instance, component } = await createGrid({
        editing: { mode: 'batch', allowUpdating: true },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });

      instance.cellValue(0, 'value', 'c');
      await flushAsync();
      toolbar.resetCallCount();
      instance.option('searchPanel.visible', true);
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(1);
      expect(getToolbarItem(component).isDisabled()).toBe(true);
    });
  });

  describe('when export options change at runtime', () => {
    it('should hide the button when export.formats becomes empty and show it when formats are set again', async () => {
      const { instance, component } = await createGrid();

      expect(getButton(component).isShown()).toBe(true);

      instance.option('export.formats', []);
      await flushAsync();

      expect(getButton(component).isShown()).toBe(false);

      instance.option('export.formats', ['pdf']);
      await flushAsync();

      expect(getButton(component).isShown()).toBe(true);
      expect(getButton(component).hasIcon('pdffile')).toBe(true);
    });

    it('should switch between the button and the drop-down when export.formats changes, keeping the onToolbarPreparing changes', async () => {
      const toolbar = trackToolbarPreparing(moveToolbarItemToBefore(EXPORT_BUTTON_NAME));
      const { instance, component } = await createGrid({
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });
      toolbar.resetCallCount();

      instance.option('export.formats', ['xlsx', 'pdf']);
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(1);
      expect(isDropDownButton(component)).toBe(true);
      expect(getButton(component).getLocation()).toBe('before');

      instance.option('export.formats', ['xlsx']);
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(2);
      expect(isDropDownButton(component)).toBe(false);
      expect(getButton(component).getLocation()).toBe('before');
    });

    it('should switch between the drop-down and the button when export.allowExportSelectedData changes, keeping the onToolbarPreparing changes and leaving no export menu behind', async () => {
      const toolbar = trackToolbarPreparing(moveToolbarItemToBefore(EXPORT_BUTTON_NAME));
      const { instance, component } = await createGrid({
        export: { enabled: true, allowExportSelectedData: true },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });
      toolbar.resetCallCount();

      openMenu(component);

      expect(getMenuCount()).toBe(1);

      instance.option('export.allowExportSelectedData', false);
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(1);
      expect(isDropDownButton(component)).toBe(false);
      expect(getButton(component).getLocation()).toBe('before');
      expect(getMenuCount()).toBe(0);

      instance.option('export.allowExportSelectedData', true);
      await flushAsync();
      openMenu(component);

      expect(toolbar.getCallCount()).toBe(2);
      expect(isDropDownButton(component)).toBe(true);
      expect(getButton(component).getLocation()).toBe('before');
      expect(getMenuCount()).toBe(1);
    });

    it('should apply the formats and texts set while the button is hidden once export is enabled', async () => {
      const { instance, component } = await createGrid({ export: { enabled: false } });

      expect(getButton(component).isShown()).toBe(false);

      instance.option('export.formats', ['xlsx', 'pdf']);
      instance.option('export.texts.exportTo', 'Save as');
      await flushAsync();
      instance.option('export.enabled', true);
      await flushAsync();

      expect(isDropDownButton(component)).toBe(true);
      expect(getButton(component).getHint()).toBe('Save as');
    });

    it('should update the drop-down hint and the menu item texts when export.texts change, raising onToolbarPreparing again', async () => {
      const toolbar = trackToolbarPreparing();
      const { instance, component } = await createGrid({
        export: {
          enabled: true, formats: ['xlsx', 'pdf'], allowExportSelectedData: true, texts: TEXTS,
        },
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });
      toolbar.resetCallCount();

      instance.option('export.texts.exportTo', 'Save as');
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(1);
      expect(getButton(component).getHint()).toBe('Save as');

      instance.option('export.texts.exportAll', 'Everything to {0}');
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(2);

      instance.option('export.texts.exportSelectedRows', 'Mine to {0}');
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(3);

      openMenu(component);

      expect(getMenuItemTexts()).toEqual([
        'Everything to Excel',
        'Mine to Excel',
        'Everything to PDF',
        'Mine to PDF',
      ]);
    });

    it('should hide the button when an export object with enabled: false is assigned', async () => {
      const { instance, component } = await createGrid();

      expect(getButton(component).isShown()).toBe(true);

      instance.option('export', { enabled: false });
      await flushAsync();

      expect(getButton(component).isShown()).toBe(false);
    });

    it('should update the hint when an export object with texts is assigned', async () => {
      const { instance, component } = await createGrid({
        export: { enabled: true, formats: ['xlsx', 'pdf'], texts: TEXTS },
      });

      instance.option('export', { texts: { exportTo: 'Save as' } });
      await flushAsync();

      expect(getButton(component).getHint()).toBe('Save as');
    });
  });

  describe('header panel re-render', () => {
    const createTrackedGrid = async (
      exportOptions: DataGridProperties['export'],
    ): Promise<{ instance: DataGridInstance; toolbar: ToolbarPreparingTracker }> => {
      const toolbar = trackToolbarPreparing();
      const { instance } = await createGrid({
        export: exportOptions,
        onToolbarPreparing: toolbar.onToolbarPreparing,
      });
      toolbar.resetCallCount();

      return { instance, toolbar };
    };

    it.each<{ optionName: string; value: unknown }>([
      { optionName: 'export.formats', value: ['xlsx', 'pdf'] },
      { optionName: 'export.allowExportSelectedData', value: true },
      { optionName: 'export.texts.exportTo', value: 'Save as' },
    ])('should not re-render the header panel when $optionName changes while export is disabled', async ({ optionName, value }) => {
      const { instance, toolbar } = await createTrackedGrid({ enabled: false });

      instance.option(optionName, value);
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(0);
    });

    it.each<{ optionName: string; value: unknown }>([
      { optionName: 'export.allowExportSelectedData', value: true },
      { optionName: 'export.texts.exportTo', value: 'Save as' },
    ])('should not re-render the header panel when $optionName changes while export.formats is empty', async ({ optionName, value }) => {
      const { instance, toolbar } = await createTrackedGrid({ enabled: true, formats: [] });

      instance.option(optionName, value);
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(0);
    });

    it('should not re-render the header panel when an export object with formats is assigned while export is disabled', async () => {
      const { instance, toolbar } = await createTrackedGrid({ enabled: false });

      instance.option('export', { formats: ['xlsx', 'pdf'] });
      await flushAsync();

      expect(toolbar.getCallCount()).toBe(0);
    });

    it('should update the button when an export.formats item is replaced by index', async () => {
      const { instance, component } = await createGrid({ export: { enabled: true, formats: ['xlsx'] } });

      instance.option('export.formats[0]', 'pdf');
      await flushAsync();

      expect(getButton(component).hasIcon('pdffile')).toBe(true);
    });

    it('should switch to the drop-down when an export.formats item is added by index', async () => {
      const { instance, component } = await createGrid({ export: { enabled: true, formats: ['xlsx'] } });

      instance.option('export.formats[1]', 'pdf');
      await flushAsync();

      expect(isDropDownButton(component)).toBe(true);
    });
  });
});
