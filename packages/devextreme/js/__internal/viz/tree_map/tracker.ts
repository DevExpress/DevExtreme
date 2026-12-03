/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable func-names */
/* eslint-disable import/no-mutable-exports */
/* eslint-disable @typescript-eslint/naming-convention */

import '@ts/viz/tree_map/api';
import '@ts/viz/tree_map/hover';
import '@ts/viz/tree_map/tooltip';

import { Tracker } from '@ts/viz/components/tracker';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import { expand } from '@ts/viz/core/helpers';
import { parseScalar as _parseScalar } from '@ts/viz/core/utils';
import TreeMapBase from '@ts/viz/tree_map/tree_map.base';

const DATA_KEY_BASE = '__treemap_data_';
let dataKeyModifier = 0;
const proto = TreeMapBase.prototype;
/// #DEBUG
let _TESTS_dataKey;
/// #ENDDEBUG
proto._eventsMap.onClick = { name: 'click' };

const getDataKey = function (): string {
  const dataKey = DATA_KEY_BASE + dataKeyModifier;
  dataKeyModifier += 1;
  return dataKey;
};

expand(proto, '_initCore', function (this: TreeMapBase) {
  const dataKey = getDataKey();
  /// #DEBUG
  _TESTS_dataKey = dataKey;
  /// #ENDDEBUG
  const getProxy = (index: number): ThemeValue => this._nodes[index].proxy;

  this._tracker = new Tracker({
    widget: this,
    root: this._renderer.root,
    getNode: (id: number): ThemeValue => {
      const proxy = getProxy(id);
      const interactWithGroup = _parseScalar(this._getOption('interactWithGroup', true));

      return interactWithGroup && proxy.isLeaf() && proxy.getParent().isActive()
        ? proxy.getParent()
        : proxy;
    },
    getData(e: ThemeValue): ThemeValue {
      const { target } = e;
      return (target.tagName === 'tspan' ? target.parentNode : target)[dataKey];
    },
    click: (e): void => {
      this._eventTrigger('click', e);
    },
  });
  this._handlers.setTrackerData = function (node, element): void {
    element.data(dataKey, node._id);
  };
});

expand(proto, '_disposeCore', function (this: TreeMapBase) {
  this._tracker.dispose();
});

/// #DEBUG
export { _TESTS_dataKey };
/// #ENDDEBUG
