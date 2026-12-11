/* eslint-disable max-classes-per-file -- the stub component is used only by the widget */

import type { IncidentInfo } from '@js/viz/core/base_widget';
import graphicObject from '@ts/common/charts';
import devices from '@ts/core/devices';
import { domAdapter } from '@ts/core/dom_adapter';
import { renderer as $ } from '@ts/core/renderer';
import type { Renderer as CoreRenderer } from '@ts/core/renderer_base';
import { noop } from '@ts/core/utils/common';
import { when } from '@ts/core/utils/deferred';
import { extend } from '@ts/core/utils/extend';
import { each } from '@ts/core/utils/iterator';
import { getHeight, getWidth } from '@ts/core/utils/size';
import {
  isDefined, isNumeric, isObject as _isObject, type as getType,
} from '@ts/core/utils/type';
import { getWindow, hasWindow } from '@ts/core/utils/window';
import type { ActionConfig } from '@ts/core/widget/component';
import DOMComponent from '@ts/core/widget/dom_component';
import eventsEngine from '@ts/events/core/events_engine';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import { BaseThemeManager } from '@ts/viz/core/base_theme_manager';
import type { EventsMap, EventTrigger, IncidentOccurred } from '@ts/viz/core/base_widget.utils';
import {
  createEventTrigger,
  createIncidentOccurred, createResizeHandler,
} from '@ts/viz/core/base_widget.utils';
import warnings from '@ts/viz/core/errors_warnings';
import type { ChangeSettings, Plugin } from '@ts/viz/core/helpers';
import { changes as createChanges, isDisabledOnServer, replaceInherit } from '@ts/viz/core/helpers';
import type { VizKeyboardNavigation } from '@ts/viz/core/keyboard_navigation';
import _Layout from '@ts/viz/core/layout';
import type { RendererInstance, SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import { Renderer } from '@ts/viz/core/renderers/renderer';
import type { Canvas, RawCanvas, Size } from '@ts/viz/core/types';
import { parseScalar as _parseScalar } from '@ts/viz/core/utils';
import { areCanvasesDifferent, floorCanvasDimensions } from '@ts/viz/utils';

const { log } = warnings;

const OPTION_RTL_ENABLED = 'rtlEnabled';

const SIZED_ELEMENT_CLASS = 'dx-sized-element';

const baseOptionMethod: (...args: ThemeValue[]) => ThemeValue = DOMComponent.prototype.option;

interface TemplatesItems {
  items: ThemeValue[];
  groups: ThemeValue[];
  launchRequest: (() => void)[];
  doneRequest: (() => void)[];
}

function getTrue(): boolean {
  return true;
}

function getFalse(): boolean {
  return false;
}

function defaultOnIncidentOccurred(e: IncidentInfo & { component: BaseWidget }): void {
  if (!e.component._eventsStrategy.hasEvent('incidentOccurred')) {
    const details = e.target.args || [];
    log(e.target.id, ...(Array.isArray(details) ? details : [details]));
  }
}

function pickPositiveValue(values: number[]): number {
  return values.reduce((result, value) => (value > 0 && !result ? value : result), 0);
}

// TODO - Changes handling
// * Provide more validation - something like
//     _changes: [{
//         code: "THEME",
//         options: ["theme"],
//         type: "option",
//         handler: function () {
//             this._setThemeAndRtl();
//         }
//     }, {
//         code: "CONTAINER_SIZE",
//         options: ["size", "option"],
//         type: "layout",
//         handler: function () {
//             this._updateSize();
//         }
//     }]

const getEmptyComponent = function (): ThemeValue {
  class EmptyComponent extends DOMComponent<ThemeValue, ThemeValue> {
    _getDefaultSize!: () => RawCanvas;

    _initTemplates(): void {}

    ctor(element: Element, options: ThemeValue): void {
      super.ctor(element, options);
      const sizedElement = domAdapter.createElement('div');

      const width = options && isNumeric(options.width) ? `${options.width}px` : '100%';
      const height = options && isNumeric(options.height) ? `${options.height}px` : `${this._getDefaultSize().height}px`;

      domAdapter.setStyle(sizedElement, 'width', width);
      domAdapter.setStyle(sizedElement, 'height', height);

      domAdapter.setClass(sizedElement, SIZED_ELEMENT_CLASS, false);
      domAdapter.insertElement(element, sizedElement);
    }
  }

  const originalInherit: (
    config: Record<string, ThemeValue>,
  ) => typeof EmptyComponent = (EmptyComponent as ThemeValue).inherit;

  (EmptyComponent as ThemeValue).inherit = function (
    this: typeof EmptyComponent,
    config: Record<string, ThemeValue>,
  ): typeof EmptyComponent {
    Object.keys(config).forEach((field) => {
      if (isDisabledOnServer(field, config[field])) {
        config[field] = noop;
      }
    });

    return originalInherit.call(this, config);
  };

  return EmptyComponent;
};

function callForEach(functions: (() => void)[]): void {
  functions.forEach((c) => c());
}

const isServerSide = !hasWindow();

function sizeIsValid(value: number | null | undefined): boolean {
  return isDefined(value) && value > 0;
}

/* eslint-disable @typescript-eslint/method-signature-style --
subclasses define these as methods, which property signatures reject (TS2425) */
/* eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging --
widgets override these prototype members as methods */
interface BaseWidget {
  _customChangesOrder: string[];
  _eventsMap: EventsMap;
  _fontFields: string[];
  _initialChanges: string[];
  _layoutChangesOrder: string[];
  _optionChangesMap: Record<string, string>;
  _optionChangesOrder: string[];
  _partialOptionChangesMap: Record<string, string>;
  _partialOptionChangesPath: Record<string, ThemeValue>;
  _plugins: Plugin[];
  _rootClass: string;
  _rootClassPrefix: string;
  _themeDependentChanges: string[];
  _themeSection: string;
  _totalChangesOrder: string[];
  _useLinks: boolean;

  _applySize(rect: number[]): ThemeValue;
  _changesApplied(): void;
  _dataIsReady(): boolean;
  _disposeCore(): void;
  _getAlignmentRect(): number[] | undefined;
  _getAnimationOptions(): ThemeValue;
  _getDefaultSize(): RawCanvas;
  _initCore(): void;
  _notify(): void;
  _onBeginUpdate(): void;
  _recreateSizeDependentObjects(sizeChanged?: boolean): void;
  _stopCurrentHandling(): void;
  isReady(): boolean;
}
/* eslint-enable @typescript-eslint/method-signature-style */

/* eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging --
widgets override these prototype members as methods */
class BaseWidget extends DOMComponent<ThemeValue, ThemeValue> {
  static addChange: (settings: ChangeSettings) => void;

  static addPlugin: (plugin: Plugin) => void;

  _$prevRootParents?: CoreRenderer;

  _applyingChanges?: boolean;

  _asyncFirstDrawing!: boolean;

  _canvas!: Canvas;

  _changes!: ReturnType<typeof createChanges>;

  _changesApplying?: boolean;

  _changesLocker!: number;

  _keyboardNavigation?: VizKeyboardNavigation | null;

  _disposeResizeHandler?: (() => void) | null;

  _eventTrigger!: EventTrigger;

  _graphicObjects!: Record<string, ThemeValue>;

  _incidentOccurred!: IncidentOccurred;

  _initDisabledState?: string | null;

  _layout!: InstanceType<typeof _Layout>;

  _legend?: ThemeValue;

  _optionChangedLocker!: number;

  _optionsQueue?: (() => void)[] | null;

  _proxiedTargetParentsScrollHandler?: () => void;

  _renderer!: RendererInstance;

  _themeManager!: ThemeValue;

  __forceRender?: boolean;

  _getDefaultOptions(): ThemeValue {
    return extend(super._getDefaultOptions(), {
      onIncidentOccurred: defaultOnIncidentOccurred,
      encodeHtml: false,
    });
  }

  _init(): void {
    this._$element.children(`.${SIZED_ELEMENT_CLASS}`).remove();

    this._graphicObjects = {};

    super._init();
    this._changesLocker = 0;
    this._optionChangedLocker = 0;
    this._asyncFirstDrawing = true;
    this._changes = createChanges();
    this._suspendChanges();
    this._themeManager = this._createThemeManager();
    this._themeManager.setCallback(() => {
      this._requestChange(this._themeDependentChanges);
    });
    this._renderElementAttributes();
    this._initRenderer();
    // Shouldn't "_useLinks" be passed to the renderer instead of doing 3 checks here?
    const useLinks = this._useLinks;
    // There is an implicit relation between `_useLinks` and `loading indicator` - it uses links
    // Though this relation is not ensured in code
    // we will immediately know when it is broken - `loading indicator` will break on construction
    if (useLinks) {
      this._renderer.root.enableLinks().virtualLink('core').virtualLink('peripheral');
    }
    this._renderVisibilityChange();
    this._attachVisibilityChangeHandlers();
    this._toggleParentsScrollSubscription(this._isVisible());
    this._initEventTrigger();
    this._incidentOccurred = createIncidentOccurred(this.NAME, this._eventTrigger);
    this._layout = new _Layout();
    // Such solution is used only to avoid writing lots of "after"
    // for all core elements in all widgets
    // May be later a proper solution would be found
    if (useLinks) {
      this._renderer.root.linkAfter('core');
    }
    this._initPlugins();
    this._initCore();
    this._keyboardNavigation = this._createKeyboardNavigation();
    if (useLinks) {
      this._renderer.root.linkAfter();
    }

    this._change(this._initialChanges);
  }

  _createThemeManager(): ThemeValue {
    return new BaseThemeManager(this._getThemeManagerOptions());
  }

  _getThemeManagerOptions(): ThemeValue {
    return {
      themeSection: this._themeSection,
      fontFields: this._fontFields,
    };
  }

  _initPlugins(): void {
    each(this._plugins, (_, plugin) => {
      plugin.init.call(this);
    });
  }

  _disposePlugins(): void {
    each(this._plugins.slice().reverse(), (_, plugin) => {
      plugin.dispose.call(this);
    });
  }

  _change(codes: string[]): void {
    this._changes.add(codes);
  }

  _suspendChanges(): void {
    this._changesLocker += 1;
  }

  _resumeChanges(): void {
    this._changesLocker -= 1;
    if (this._changesLocker === 0 && this._changes.count() > 0 && !this._applyingChanges) {
      this._renderer.lock();
      this._applyingChanges = true;
      this._applyChanges();
      this._changes.reset();
      this._applyingChanges = false;
      this._changesApplied();
      this._renderer.unlock();
      if (this._optionsQueue) {
        this._applyQueuedOptions();
      }
      this.resolveItemsDeferred(this._legend ? [this._legend] : []);
      this._optionChangedLocker += 1;
      this._notify();
      this._optionChangedLocker -= 1;
    }
  }

  resolveItemsDeferred(items: ThemeValue[]): void {
    this._resolveDeferred(this._getTemplatesItems(items));
  }

  _collectTemplatesFromItems(items: ThemeValue[]): ThemeValue {
    return items.reduce((prev, i) => ({
      items: prev.items.concat(i.getTemplatesDef()),
      groups: prev.groups.concat(i.getTemplatesGroups()),
    }), { items: [], groups: [] });
  }

  _getTemplatesItems(items: ThemeValue[]): TemplatesItems {
    const elements = this._collectTemplatesFromItems(items);
    const extraItems = this._getExtraTemplatesItems();
    return {
      items: extraItems.items.concat(elements.items),
      groups: extraItems.groups.concat(elements.groups),
      launchRequest: [extraItems.launchRequest],
      doneRequest: [extraItems.doneRequest],
    };
  }

  _getExtraTemplatesItems(): ThemeValue {
    return {
      items: [],
      groups: [],
      launchRequest: (): void => {},
      doneRequest: (): void => {},
    };
  }

  _resolveDeferred({
    items, launchRequest, doneRequest, groups,
  }: TemplatesItems): void {
    this._setGroupsVisibility(groups, 'hidden');

    if (this._changesApplying) {
      this._changesApplying = false;
      callForEach(doneRequest);
      return;
    }

    let syncRendering = true;
    when.apply(this, items).done(() => {
      const isGroupInDom = !groups[0]?.element || !!$(groups[0].element.closest('svg')).length;
      if (!isGroupInDom) {
        return;
      }

      if (syncRendering) {
        this._setGroupsVisibility(groups, 'visible');
        return;
      }
      callForEach(launchRequest);
      this._changesApplying = true;
      const changes = ['LAYOUT', 'FULL_RENDER'];
      if (this._asyncFirstDrawing) {
        changes.push('FORCE_FIRST_DRAWING');
        this._asyncFirstDrawing = false;
      } else {
        changes.push('FORCE_DRAWING');
      }
      this._requestChange(changes);
      this._setGroupsVisibility(groups, 'visible');
    });
    syncRendering = false;
  }

  _setGroupsVisibility(groups: SvgElementInstance[], visibility: string): void {
    groups.forEach((g) => g.attr({ visibility }));
  }

  _applyQueuedOptions(): void {
    const queue = this._optionsQueue;

    this._optionsQueue = null;
    this.beginUpdate();
    each(queue, (_, action) => {
      action();
    });
    this.endUpdate();
  }

  _requestChange(codes: string[]): void {
    this._suspendChanges();
    this._change(codes);
    this._resumeChanges();
  }

  _applyChanges(): void {
    const changes = this._changes;
    const order = this._totalChangesOrder;
    const changesOrderLength = order.length;

    for (let i = 0; i < changesOrderLength; i += 1) {
      if (changes.has(order[i])) {
        this[`_change_${order[i]}`]();
      }
    }
  }

  _change_EVENTS(): void {
    this._eventTrigger.applyChanges();
  }

  _change_THEME(): void {
    this._setThemeAndRtl();
  }

  _change_RENDERER(): void {
    this._setRendererOptions();
  }

  _change_RESIZE_HANDLER(): void {
    this._setupResizeHandler();
  }

  _change_ELEMENT_ATTR(): void {
    this._renderElementAttributes();
    this._change(['CONTAINER_SIZE']);
  }

  _change_CONTAINER_SIZE(): void {
    this._updateSize();
  }

  _change_LAYOUT(): void {
    this._setContentSize();
  }

  _createKeyboardNavigation(): VizKeyboardNavigation | null {
    return null;
  }

  _change_ACCESSIBILITY(): void {
    this._keyboardNavigation?.refresh();
  }

  _change_DISABLED(): void {
    this._change(['ACCESSIBILITY']);
    const renderer = this._renderer;
    const { root } = renderer;

    if (this.option('disabled')) {
      this._initDisabledState = root.attr('pointer-events');
      root.attr({
        'pointer-events': 'none',
        filter: renderer.getGrayScaleFilter().id,
      });
    } else if (root.attr('pointer-events') === 'none') {
      root.attr({
        'pointer-events': isDefined(this._initDisabledState) ? this._initDisabledState : null,
        filter: null,
      });
    }
  }

  _initRenderer(): void {
    // Canvas is calculated before the renderer is created in order to capture actual
    // size of the container
    const rawCanvas = this._calculateRawCanvas();
    this._canvas = floorCanvasDimensions(rawCanvas) as Canvas;
    this._renderer = new Renderer({ cssClass: `${this._rootClassPrefix} ${this._rootClass}`, pathModified: this.option('pathModified'), container: this._$element[0] });
    this._renderer.resize(this._canvas.width, this._canvas.height);
  }

  _disposeRenderer(): void {
    /// #DEBUG
    // NOTE: This is temporary - until links mechanism is stabilized
    if (this._useLinks) {
      this._renderer.root.checkLinks();
    }
    /// #ENDDEBUG
    this._renderer.dispose();
  }

  _disposeGraphicObjects(): void {
    Object.keys(this._graphicObjects).forEach((id) => {
      this._graphicObjects[id].dispose();
    });
    Object.assign(this, { _graphicObjects: null });
  }

  render(): void {
    this._requestChange(['CONTAINER_SIZE']);

    const visible = this._isVisible();
    this._toggleParentsScrollSubscription(visible);
    if (!visible) {
      this._stopCurrentHandling();
    }
  }

  _toggleParentsScrollSubscription(subscribe: boolean): void {
    let $parents = $(this._renderer.root.element).parents();
    const scrollEvents = 'scroll.viz_widgets';

    if (devices.real().platform === 'generic') {
      $parents = $parents.add(getWindow());
    }

    this._proxiedTargetParentsScrollHandler = this._proxiedTargetParentsScrollHandler
            || function (this: BaseWidget): void { this._stopCurrentHandling(); }.bind(this);

    eventsEngine.off($('').add(this._$prevRootParents), scrollEvents, this._proxiedTargetParentsScrollHandler);

    if (subscribe) {
      eventsEngine.on($parents, scrollEvents, this._proxiedTargetParentsScrollHandler);
      this._$prevRootParents = $parents;
    }
  }

  _dispose(): void {
    if (this._disposed) {
      return;
    }

    super._dispose();
    this._toggleParentsScrollSubscription(false);
    this._removeResizeHandler();
    this._layout.dispose();
    this._eventTrigger.dispose();
    this._keyboardNavigation?.dispose();
    this._keyboardNavigation = null;
    this._disposeCore();
    this._disposePlugins();
    this._disposeGraphicObjects();
    this._disposeRenderer();
    this._themeManager.dispose();
    Object.assign(this, {
      _themeManager: null,
      _renderer: null,
      _eventTrigger: null,
    });
  }

  _initEventTrigger(): void {
    const callback = (name: string, actionSettings?: ActionConfig): ThemeValue => this
      ._createActionByOption(name, actionSettings);
    this._eventTrigger = createEventTrigger(this._eventsMap, callback);
  }

  _calculateRawCanvas(): RawCanvas {
    const size = this.option('size') || {};
    const margin = this.option('margin') || {};
    const defaultCanvas = this._getDefaultSize() || {};
    const getSizeOfSide = (
      sizeOption: Partial<Size>,
      side: keyof Size,
      getter: (element: BaseWidget['_$element']) => number | undefined,
    ): number => {
      if (sizeIsValid(sizeOption[side]) || !hasWindow()) {
        return 0;
      }
      const elementSize = getter(this._$element) as number;
      return elementSize <= 1 ? 0 : elementSize;
    };
    const elementWidth = getSizeOfSide(size, 'width', (x) => getWidth(x));
    const elementHeight = getSizeOfSide(size, 'height', (x) => getHeight(x));
    const canvas = {
      width: size.width <= 0
        ? 0
        : pickPositiveValue([size.width, elementWidth, defaultCanvas.width]),
      height: size.height <= 0
        ? 0
        : pickPositiveValue([size.height, elementHeight, defaultCanvas.height]),
      left: pickPositiveValue([margin.left, defaultCanvas.left]),
      top: pickPositiveValue([margin.top, defaultCanvas.top]),
      right: pickPositiveValue([margin.right, defaultCanvas.right]),
      bottom: pickPositiveValue([margin.bottom, defaultCanvas.bottom]),
    };
    // This for backward compatibility - widget was not rendered when canvas is empty.
    // Now it will be rendered but because of "width" and "height"
    // of the root both set to 0 it will not be visible.
    if (canvas.width - canvas.left - canvas.right <= 0
      || canvas.height - canvas.top - canvas.bottom <= 0
    ) {
      return { width: 0, height: 0 };
    }
    return canvas;
  }

  _updateSize(): void {
    const rawCanvas = this._calculateRawCanvas();

    if (areCanvasesDifferent(this._canvas, rawCanvas) || this.__forceRender /* for charts */) {
      this._canvas = floorCanvasDimensions(rawCanvas) as Canvas;
      this._recreateSizeDependentObjects(true);
      this._renderer.resize(this._canvas.width, this._canvas.height);
      this._change(['LAYOUT']);
    }
  }

  _getMinSize(): number[] {
    return [0, 0];
  }

  _setContentSize(): void {
    const canvas = this._canvas;
    const layout = this._layout;
    let rect = canvas.width > 0 && canvas.height > 0
      ? [canvas.left, canvas.top, canvas.width - canvas.right, canvas.height - canvas.bottom]
      : [0, 0, 0, 0];

    rect = layout.forward(rect, this._getMinSize());
    const nextRect = this._applySize(rect) || rect;
    layout.backward(nextRect, this._getAlignmentRect() || nextRect);
  }

  /// #DEBUG
  DEBUG_getCanvas(): Canvas {
    return this._canvas;
  }

  DEBUG_getEventTrigger(): EventTrigger {
    return this._eventTrigger;
  }
  /// #ENDDEBUG

  _getOption(name: string, isScalar?: boolean): ThemeValue {
    const theme = this._themeManager.theme(name);
    const option = this.option(name);
    if (isScalar) {
      return option !== undefined ? option : theme;
    }
    return extend(true, {}, theme, option);
  }

  _setupResizeHandler(): void {
    const redrawOnResize = _parseScalar(this._getOption('redrawOnResize', true), true);

    if (this._disposeResizeHandler) {
      this._removeResizeHandler();
    }

    this._disposeResizeHandler = createResizeHandler(this._$element[0], redrawOnResize, () => this._requestChange(['CONTAINER_SIZE']));
  }

  _removeResizeHandler(): void {
    if (this._disposeResizeHandler) {
      this._disposeResizeHandler();
      this._disposeResizeHandler = null;
    }
  }

  beginUpdate(): this {
    // The "_initialized" flag is checked because
    // first time "beginUpdate" is called in the constructor.
    if (this._initialized && this._isUpdateAllowed()) {
      this._onBeginUpdate();
      this._suspendChanges();
    }
    super.beginUpdate();
    return this;
  }

  endUpdate(): this {
    super.endUpdate();
    if (this._isUpdateAllowed()) {
      this._resumeChanges();
    }

    return this;
  }

  option(...args: ThemeValue[]): ThemeValue {
    // NOTE: `undefined` has to be returned because base option setter returns `undefined`.
    // `argument.length` and `isObject` checks are copypaste from Component.
    if (this._initialized && this._applyingChanges
      && (args.length > 1 || _isObject(args[0]))) {
      this._optionsQueue = this._optionsQueue || [];
      this._optionsQueue.push(this._getActionForUpdating(args));
    } else {
      return baseOptionMethod.apply(this, args);
    }
    return undefined;
  }

  _getActionForUpdating(args: ThemeValue[]): () => void {
    return () => {
      baseOptionMethod.apply(this, args);
    };
  }

  _optionChanged(arg: Record<string, ThemeValue>): void {
    if (this._optionChangedLocker) {
      return;
    }

    const partialChanges = this.getPartialChangeOptionsName(arg);
    let changes: string[] = [];

    if (partialChanges.length > 0) {
      partialChanges.forEach((pc) => changes.push(this._partialOptionChangesMap[pc]));
    } else {
      changes.push(this._optionChangesMap[arg.name]);
    }

    changes = changes.filter((c) => !!c);

    if (this._eventTrigger.change(arg.name)) {
      this._change(['EVENTS']);
    } else if (changes.length > 0) {
      this._change(changes);
    } else {
      super._optionChanged(arg);
    }
  }

  getPartialChangeOptionsName(changedOption: Record<string, ThemeValue>): string[] {
    const { fullName } = changedOption;
    const sections = fullName.split(/[.]/);
    const { name } = changedOption;
    const { value } = changedOption;
    const options = this._partialOptionChangesPath[name];
    const partialChangeOptionsName: string[] = [];

    if (options === true) {
      partialChangeOptionsName.push(name);
    } else if (options) {
      options.forEach((op: string) => {
        if (fullName.indexOf(op) >= 0) {
          partialChangeOptionsName.push(op);
        }
      });
      if (sections.length === 1) {
        if (getType(value) === 'object') {
          this._addOptionsNameForPartialUpdate(value, options, partialChangeOptionsName);
        } else if (
          getType(value) === 'array'
          && value.length > 0
          && value.every((item: object) => this._checkOptionsForPartialUpdate(item, options))
        ) {
          value.forEach((item: object) => {
            this._addOptionsNameForPartialUpdate(item, options, partialChangeOptionsName);
          });
        }
      }
    }

    return partialChangeOptionsName.filter(
      (optionName, index, self) => self.indexOf(optionName) === index,
    );
  }

  _checkOptionsForPartialUpdate(optionObject: object, options: string[]): boolean {
    return !Object.keys(optionObject).some((key) => !options.includes(key));
  }

  _addOptionsNameForPartialUpdate(
    optionObject: object,
    options: string[],
    partialChangeOptionsName: string[],
  ): void {
    const optionKeys = Object.keys(optionObject);

    if (this._checkOptionsForPartialUpdate(optionObject, options)) {
      optionKeys.forEach((key) => options.includes(key) && partialChangeOptionsName.push(key));
    }
  }

  _visibilityChanged(): void {
    this.render();
  }

  _setThemeAndRtl(): void {
    this._themeManager.setTheme(this.option('theme'), this.option(OPTION_RTL_ENABLED));
  }

  _getRendererOptions(): ThemeValue {
    return {
      rtl: this.option(OPTION_RTL_ENABLED),
      encodeHtml: this.option('encodeHtml'),
      animation: this._getAnimationOptions(),
    };
  }

  _setRendererOptions(): void {
    this._renderer.setOptions(this._getRendererOptions());
  }

  svg(): string {
    return this._renderer.svg();
  }

  getSize(): Size {
    const canvas = this._canvas || {};
    return { width: canvas.width, height: canvas.height };
  }

  _resetIsReady(): void {
    this.isReady = getFalse;
  }

  _renderGraphicObjects(): void {
    const renderer = this._renderer;
    const graphics = graphicObject.getGraphicObjects();

    Object.keys(graphics).forEach((id) => {
      if (!this._graphicObjects[id]) {
        const {
          type, colors, rotationAngle, template, width, height,
        } = graphics[id];

        switch (type) {
          case 'linear':
            this._graphicObjects[id] = renderer.linearGradient(colors, id, rotationAngle);
            break;
          case 'radial':
            this._graphicObjects[id] = renderer.radialGradient(colors, id);
            break;
          case 'pattern':
            this._graphicObjects[id] = renderer.customPattern(
              id,
              this._getTemplate(template),
              width,
              height,
            );
            break;
          default:
            break;
        }
      }
    });
  }

  _drawn(): void {
    this.isReady = getFalse;
    if (this._dataIsReady()) {
      this._renderer.onEndAnimation(() => {
        this.isReady = getTrue;
        this._keyboardNavigation?.handleAnimationEnd();
      });
    }
    this._eventTrigger('drawn', {});
    this._keyboardNavigation?.refresh();
  }
}

Object.assign(BaseWidget.prototype, {
  _eventsMap: {
    onIncidentOccurred: { name: 'incidentOccurred', actionSettings: { excludeValidators: ['disabled'] } },
    onDrawn: { name: 'drawn', actionSettings: { excludeValidators: ['disabled'] } },
  },

  _useLinks: true,

  _initialChanges: ['LAYOUT', 'RESIZE_HANDLER', 'THEME', 'DISABLED'],

  _optionChangesOrder: ['EVENTS', 'THEME', 'RENDERER', 'RESIZE_HANDLER'],

  _layoutChangesOrder: ['ELEMENT_ATTR', 'CONTAINER_SIZE', 'LAYOUT'],

  _customChangesOrder: ['DISABLED', 'ACCESSIBILITY'],

  _themeDependentChanges: ['RENDERER'],

  _optionChangesMap: {
    size: 'CONTAINER_SIZE',
    margin: 'CONTAINER_SIZE',
    redrawOnResize: 'RESIZE_HANDLER',
    theme: 'THEME',
    rtlEnabled: 'THEME',
    encodeHtml: 'THEME',
    elementAttr: 'ELEMENT_ATTR',
    disabled: 'DISABLED',
    accessibility: 'ACCESSIBILITY',
    keyboardNavigation: 'ACCESSIBILITY',
  },

  _partialOptionChangesMap: { },

  _partialOptionChangesPath: { },

  _getAnimationOptions: noop,

  _stopCurrentHandling: noop,

  _recreateSizeDependentObjects: noop,

  _getAlignmentRect: noop,

  // This is actually added only to make loading indicator pluggable.
  // This is bad but much better than entire loading indicator in BaseWidget.
  _onBeginUpdate: noop,

  // For quite a long time the following method were abstract
  // (from the Component perspective).
  // Now they are not but that basic functionality is not required here.
  _clean: noop,
  _render: noop,

  _notify: noop,

  _changesApplied: noop,

  isReady: getFalse,

  _dataIsReady: getTrue,
});

export type BaseWidgetInstance = BaseWidget;

const baseWidget: typeof BaseWidget = isServerSide ? getEmptyComponent() : BaseWidget;

export default baseWidget;

replaceInherit(baseWidget);
