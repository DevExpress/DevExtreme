/* eslint-disable func-names */
/* eslint-disable max-classes-per-file -- the legends control and its legend */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import { paintedColor } from '@ts/core/utils/css_variables';
import { extend } from '@ts/core/utils/extend';
import { each } from '@ts/core/utils/iterator';
import type { LegendDataItem } from '@ts/viz/components/legend';
import { Legend as _BaseLegend } from '@ts/viz/components/legend';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { Size } from '@ts/viz/core/types';

const unknownSource = { category: 'UNKNOWN', name: 'UNKNOWN' };

interface LegendLayoutControl {
  addItem: (item: ThemeValue) => void;
  removeItem: (item: ThemeValue) => void;
  suspend: () => void;
  resume: () => void;
}

interface LegendDataExchanger {
  bind: (category: string, name: string, callback: (data: ThemeValue) => void) => void;
  unbind: (category: string, name: string, callback: (data: ThemeValue) => void) => void;
}

interface LegendParameters {
  renderer: ThemeValue;
  container: ThemeValue;
  widget: ThemeValue;
  layoutControl: LegendLayoutControl;
  themeManager: { theme: (name: string) => ThemeValue };
  dataExchanger: LegendDataExchanger;
  notifyDirty: () => void;
  notifyReady: () => void;
}

interface LegendDataSource {
  category: string;
  name: string;
}

function buildData(partition: number[], values: ThemeValue[], field: string): LegendDataItem[] {
  const ii = values.length;
  const list = [];
  // eslint-disable-next-line @typescript-eslint/init-declarations -- gets more fields below
  let item;
  for (let i = 0; i < ii; i += 1) {
    item = {
      start: partition[i],
      end: partition[i + 1],
      index: i,
    };
    // @ts-expect-error the item gets its value, states and visibility right below
    list[i] = item;
    item[field] = values[i];
    item.states = { normal: { fill: item.color } };
    item.visible = true;
  }
  return list;
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
let Legend = class Legend extends _BaseLegend {
  declare _params: LegendParameters;

  declare _root: ThemeValue;

  declare _onDataChanged: (data: ThemeValue) => void;

  declare _dataCategory: string;

  declare _dataName: string;

  declare updateLayout: () => void;

  declare locate: (x: number, y: number) => this;

  constructor(parameters: LegendParameters) {
    const root = parameters.renderer.g().attr({ class: 'dxm-legend' }).linkOn(parameters.container, { name: 'legend', after: 'legend-base' }).enableLinks()
      .linkAppend();
    super({
      renderer: parameters.renderer,
      widget: parameters.widget,
      group: root,
      backgroundClass: null,
      textField: 'text',
      getFormatObject(data: ThemeValue): ThemeValue {
        return data.color === undefined
          ? data
          : { ...data, color: paintedColor(data.color, parameters.renderer.root.element) };
      },
    });
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
    const that = this;
    that._params = parameters;
    that._root = root;
    parameters.layoutControl.addItem(that);
    that._onDataChanged = function (data): void {
      that._updateData(data);
    };
  }

  dispose(): this {
    this._params.layoutControl.removeItem(this);
    this._unbindData();
    this._root.linkRemove().linkOff();
    // @ts-expect-error dispose() drops the references
    this._params = null;
    this._root = null;
    // @ts-expect-error dispose() drops the references
    this._onDataChanged = null;
    return super.dispose();
  }

  // This method is called only by the layout
  resize(size: Size | null): void {
    this._params.notifyDirty();
    if (size === null) {
      this.erase();
    } else {
      this.draw(size.width, size.height);
    }
    this._params.notifyReady();
  }

  _updateData(data: ThemeValue): void {
    this._options.defaultColor = data && data.defaultColor;
    this.update(data ? buildData(data.partition, data.values, this._dataName) : [], this._options, this._params.themeManager.theme('legend').title);
    this.updateLayout();
  }

  _unbindData(): void {
    if (this._dataCategory) {
      this._params.dataExchanger.unbind(this._dataCategory, this._dataName, this._onDataChanged);
    }
  }

  _bindData(arg: LegendDataSource): void {
    this._params.dataExchanger.bind(
      (this._dataCategory = arg.category),
      (this._dataName = arg.name),
      this._onDataChanged,
    );
  }

  // The `_root` should be appended or removed here but there is no way to check if core.Legend is
  // actually enabled or not
  setOptions(options: ThemeValue): this {
    this.update(this._data, options, this._params.themeManager.theme('legend').title);
    this._unbindData();
    const { source } = options;
    this._bindData(source ? { category: source.layer, name: source.grouping } : unknownSource);
    this.updateLayout();
    return this;
  }
};

extend(Legend.prototype, {
  locate: _BaseLegend.prototype.shift,
});

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let LegendsControl = class LegendsControl {
  declare _params: LegendParameters;

  declare _items: InstanceType<typeof Legend>[];

  constructor(parameters: LegendParameters) {
    this._params = parameters;
    this._items = [];
    parameters.container.virtualLink('legend-base');
  }

  dispose(): void {
    each(this._items, (_, item) => {
      item.dispose();
    });
    // @ts-expect-error dispose() drops the references
    this._params = null;
    // @ts-expect-error dispose() drops the references
    this._items = null;
  }

  setOptions(options: ThemeValue[]): void {
    const optionList = options && options.length ? options : [];
    const items = this._items;
    const ii = optionList.length;
    const params = this._params;
    const theme = params.themeManager.theme('legend');

    for (let i = items.length; i < ii; i += 1) {
      items[i] = new Legend(params);
    }
    for (let i = items.length - 1; i >= ii; i -= 1) {
      items[i].dispose();
      items.splice(i, 1);
    }
    params.layoutControl.suspend();
    for (let i = 0; i < ii; i += 1) {
      items[i].setOptions(extend(true, {}, theme, optionList[i]));
    }
    params.layoutControl.resume();
  }
};

/// #DEBUG
const originalLegend = Legend;
export { Legend as _TESTS_Legend };

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function _TESTS_stubLegendType(stub: typeof Legend): void {
  Legend = stub;
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function _TESTS_restoreLegendType(): void {
  Legend = originalLegend;
}
/// #ENDDEBUG

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_LegendsControl(value: typeof LegendsControl): void {
  LegendsControl = value;
}
/// #ENDDEBUG
