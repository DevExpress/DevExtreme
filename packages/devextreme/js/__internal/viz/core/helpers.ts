/* eslint-disable prefer-rest-params */
/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable prefer-spread */
/* eslint-disable @typescript-eslint/no-unused-expressions */
/* eslint-disable @typescript-eslint/init-declarations */

import { noop } from '@ts/core/utils/common';
import { extend as _extend } from '@ts/core/utils/extend';
import { isFunction } from '@ts/core/utils/type';
import { hasWindow } from '@ts/core/utils/window';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type BaseWidget from '@ts/viz/core/base_widget';
import type { BaseWidgetInstance } from '@ts/viz/core/base_widget';

interface WidgetConstructor {
  prototype: BaseWidgetInstance;
}

export interface Plugin {
  name: string;
  init: (this: ThemeValue) => void;
  dispose: (this: ThemeValue) => void;
  fontFields?: string[];
  members?: Record<string, ThemeValue>;
  extenders?: Record<string, ThemeValue>;
  customize?: ((constructor: ThemeValue) => void) | null;
}

export interface ChangeSettings {
  code: string;
  handler: (this: ThemeValue) => void;
  isThemeDependent?: boolean;
  isOptionChange?: boolean;
  option?: string;
}

type WidgetClass = Pick<typeof BaseWidget, 'prototype' | 'addPlugin'>;

type WidgetPrototype = WidgetClass['prototype'];

type ChainedFunction = (this: unknown, ...args: unknown[]) => unknown;

interface ChainExecutor {
  (this: unknown, ...args: unknown[]): unknown;
  _chain: ChainedFunction[];
  add: (item: ChainedFunction) => void;
  copy: (executor: ChainExecutor) => void;
}

const isServerSide = !hasWindow();

class Flags {
  declare _flags: Record<string, number>;

  constructor() {
    this.reset();
  }

  add(codes: string[]): void {
    let i;
    const ii = codes.length;
    const flags = this._flags;

    for (i = 0; i < ii; i += 1) {
      flags[codes[i]] = 1;
    }
  }

  has(code: string): boolean {
    return this._flags[code] > 0;
  }

  remove(code: string): void {
    this._flags[code] = 0;
  }

  count(): number {
    return Object.keys(this._flags).filter((code) => this.has(code)).length;
  }

  reset(): void {
    this._flags = {};
  }
}

function combineMaps(
  baseMap: Record<string, ThemeValue>,
  thisMap: Record<string, ThemeValue>,
): Record<string, ThemeValue> {
  return baseMap !== thisMap ? _extend({}, baseMap, thisMap) : _extend({}, baseMap);
}

function combineLists<T>(baseList: T[], thisList: T[]): T[] {
  return baseList !== thisList ? baseList.concat(thisList) : baseList.slice();
}

function buildTotalChanges(proto: WidgetPrototype): void {
  proto._totalChangesOrder = proto._optionChangesOrder.concat(
    proto._layoutChangesOrder,
    proto._customChangesOrder,
  );
}

function addChange(this: WidgetConstructor, settings: ChangeSettings): void {
  const proto = this.prototype;
  const { code } = settings;

  proto[`_change_${code}`] = settings.handler;
  if (settings.isThemeDependent) {
    proto._themeDependentChanges.push(code);
  }
  if (settings.option) {
    proto._optionChangesMap[settings.option] = code;
  }
  (settings.isOptionChange ? proto._optionChangesOrder : proto._customChangesOrder).push(code);
  buildTotalChanges(proto);
}

function createChainExecutor(): ChainExecutor {
  const executeChain = function (this: unknown): unknown {
    let i;
    const ii = executeChain._chain.length;
    let result;
    for (i = 0; i < ii; i += 1) {
      result = executeChain._chain[i].apply(this, arguments);
    }

    return result;
  };
  executeChain._chain = [];
  executeChain.add = function (item: ChainedFunction): void { executeChain._chain.push(item); };
  executeChain.copy = function (executor: ChainExecutor): void {
    executeChain._chain = executor._chain.slice();
  };

  return executeChain;
}

export function expand(target: ThemeValue, name: string, expander: ThemeValue): void {
  let current = target[name];
  if (!current) {
    current = expander;
  } else if (!current.add) {
    current = createChainExecutor();
    current.add(target[name]);
    current.add(expander);
  } else {
    if (!Object.prototype.hasOwnProperty.call(target, name)) {
      current = createChainExecutor();
      current.copy(target[name]);
    }
    current.add(expander);
  }
  target[name] = current;
}

function addPlugin(this: ThemeValue, plugin: Plugin): void {
  const proto = this.prototype;
  proto._plugins.push(plugin);
  plugin.fontFields && proto._fontFields.push.apply(proto._fontFields, plugin.fontFields);
  if (plugin.members) {
    _extend(this.prototype, plugin.members);
  }
  if (plugin.customize) {
    plugin.customize(this);
  }

  if (plugin.extenders) {
    Object.keys(plugin.extenders).forEach((key) => {
      const func = (plugin.extenders as Record<string, ThemeValue>)[key];
      expand(proto, key, func);
    }, this);
  }
}

export const replaceInherit = isServerSide
  ? function (widget: ThemeValue): void {
    const _inherit = widget.inherit;
    widget.inherit = function (this: ThemeValue): typeof BaseWidget {
      const result: typeof BaseWidget = _inherit.apply(this, arguments);
      const proto: ThemeValue = result.prototype;
      [
        '_plugins',
        '_eventsMap',
        '_initialChanges',
        '_themeDependentChanges',
        '_optionChangesMap',
        '_optionChangesOrder',
        '_layoutChangesOrder',
        '_customChangesOrder',
        '_totalChangesOrder',
      ].forEach((key) => {
        proto[key] = {};
      });

      result.addPlugin = noop;

      return result;
    };
    widget.addChange = noop;
    widget.addPlugin = noop;
  }
  : function (widget: ThemeValue): void {
    const _inherit = widget.inherit;
    widget.inherit = function (this: ThemeValue): typeof BaseWidget {
      let proto = this.prototype;
      const plugins = proto._plugins;
      const fontFields = proto._fontFields;
      const eventsMap = proto._eventsMap;
      const initialChanges = proto._initialChanges;
      const themeDependentChanges = proto._themeDependentChanges;
      const optionChangesMap = proto._optionChangesMap;
      const partialOptionChangesMap = proto._partialOptionChangesMap;
      const partialOptionChangesPath = proto._partialOptionChangesPath;
      const optionChangesOrder = proto._optionChangesOrder;
      const layoutChangesOrder = proto._layoutChangesOrder;
      const customChangesOrder = proto._customChangesOrder;
      const result: typeof BaseWidget = _inherit.apply(this, arguments);

      proto = result.prototype;
      proto._plugins = combineLists(plugins, proto._plugins);
      proto._fontFields = combineLists(fontFields, proto._fontFields);
      proto._eventsMap = combineMaps(eventsMap, proto._eventsMap);
      proto._initialChanges = combineLists(initialChanges, proto._initialChanges);
      proto._themeDependentChanges = combineLists(
        themeDependentChanges,
        proto._themeDependentChanges,
      );
      proto._optionChangesMap = combineMaps(optionChangesMap, proto._optionChangesMap);
      proto._partialOptionChangesMap = combineMaps(
        partialOptionChangesMap,
        proto._partialOptionChangesMap,
      );
      proto._partialOptionChangesPath = combineMaps(
        partialOptionChangesPath,
        proto._partialOptionChangesPath,
      );
      proto._optionChangesOrder = combineLists(optionChangesOrder, proto._optionChangesOrder);
      proto._layoutChangesOrder = combineLists(layoutChangesOrder, proto._layoutChangesOrder);
      proto._customChangesOrder = combineLists(customChangesOrder, proto._customChangesOrder);
      buildTotalChanges(proto);
      result.addPlugin = addPlugin;
      return result;
    };
    widget.prototype._plugins = [];
    widget.prototype._fontFields = [];
    widget.addChange = addChange;
    widget.addPlugin = addPlugin;
  };

export function changes(): Flags {
  return new Flags();
}

export function isDisabledOnServer(name: string, value: unknown): boolean {
  return (isFunction(value) && name.substr(0, 1) !== '_' && name !== 'option')
    || name === '_dispose'
    || name === '_optionChanged';
}

const INHERITED_LISTS = [
  '_plugins',
  '_eventsMap',
  '_initialChanges',
  '_themeDependentChanges',
  '_optionChangesMap',
  '_optionChangesOrder',
  '_layoutChangesOrder',
  '_customChangesOrder',
  '_totalChangesOrder',
];

export const setupWidgetPrototype = isServerSide
  ? function (Widget: WidgetClass, members?: Record<string, ThemeValue>): void {
    const proto: ThemeValue = Widget.prototype;
    if (members) {
      Object.assign(proto, members);
    }
    Object.getOwnPropertyNames(proto).forEach((name) => {
      const descriptor = Object.getOwnPropertyDescriptor(proto, name);
      if (name !== 'constructor' && descriptor && 'value' in descriptor
        && isDisabledOnServer(name, descriptor.value)) {
        proto[name] = noop;
      }
    });
    INHERITED_LISTS.forEach((key) => {
      proto[key] = {};
    });
    Widget.addPlugin = noop;
  }
  : function (Widget: WidgetClass, members?: Record<string, ThemeValue>): void {
    const proto = Widget.prototype;
    const baseProto = Object.getPrototypeOf(proto);
    if (members) {
      Object.assign(proto, members);
    }
    proto._plugins = combineLists(baseProto._plugins, proto._plugins);
    proto._fontFields = combineLists(baseProto._fontFields, proto._fontFields);
    proto._eventsMap = combineMaps(baseProto._eventsMap, proto._eventsMap);
    proto._initialChanges = combineLists(baseProto._initialChanges, proto._initialChanges);
    proto._themeDependentChanges = combineLists(
      baseProto._themeDependentChanges,
      proto._themeDependentChanges,
    );
    proto._optionChangesMap = combineMaps(baseProto._optionChangesMap, proto._optionChangesMap);
    proto._partialOptionChangesMap = combineMaps(
      baseProto._partialOptionChangesMap,
      proto._partialOptionChangesMap,
    );
    proto._partialOptionChangesPath = combineMaps(
      baseProto._partialOptionChangesPath,
      proto._partialOptionChangesPath,
    );
    proto._optionChangesOrder = combineLists(
      baseProto._optionChangesOrder,
      proto._optionChangesOrder,
    );
    proto._layoutChangesOrder = combineLists(
      baseProto._layoutChangesOrder,
      proto._layoutChangesOrder,
    );
    proto._customChangesOrder = combineLists(
      baseProto._customChangesOrder,
      proto._customChangesOrder,
    );
    buildTotalChanges(proto);
    Widget.addPlugin = addPlugin;
  };
