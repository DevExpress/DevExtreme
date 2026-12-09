import { Color } from '@ts/color';
import { domAdapter } from '@ts/core/dom_adapter';
import formatHelper from '@ts/core/format_helper';
import {
  applyDataTypePreset,
  getNumberFormatLocale,
  withFormatLocale,
} from '@ts/core/global_format_config';
import { shallowEquals } from '@ts/core/r1/utils/index';
import { renderer as $ } from '@ts/core/renderer';
import type { Renderer as CoreRenderer } from '@ts/core/renderer_base';
import { isCssVariableReference } from '@ts/core/utils/css_variables';
import { replaceWith } from '@ts/core/utils/dom';
import { extend } from '@ts/core/utils/extend';
import { camelize } from '@ts/core/utils/inflector';
import { getHeight, getWidth } from '@ts/core/utils/size';
import { normalizeStyleProp } from '@ts/core/utils/style';
import swatchContainer from '@ts/core/utils/swatch_container';
import { isDefined, isFunction, isPlainObject } from '@ts/core/utils/type';
import { getWindow } from '@ts/core/utils/window';
import type { EngineEvent } from '@ts/events/core/events_engine';
import eventsEngine from '@ts/events/core/events_engine';
import pointer from '@ts/events/pointer';
import { addNamespace, normalizeKeyName } from '@ts/events/utils/index';

import type { ThemeValue } from './base_theme_manager';
import type BaseWidget from './base_widget';
import type { BaseWidgetInstance } from './base_widget';
import type { EventTrigger } from './base_widget.utils';
import { toKeyboardEvent } from './keyboard_navigation';
import type { PlaqueInstance } from './plaque';
import { Plaque } from './plaque';
import type {
  RendererInstance,
  SvgElementInstance,
  TextSvgElementInstance,
} from './renderers/renderer';
import { Renderer } from './renderers/renderer';
import type { BBox, Canvas } from './types';
import { normalizeEnum, patchFontOptions } from './utils';

const { format } = formatHelper;

const mathCeil = Math.ceil;
const mathMax = Math.max;
const mathMin = Math.min;
const window: Window = getWindow();
const DEFAULT_HTML_GROUP_WIDTH = 3000;
const PERCENT = 100;
const DISMISS_KEYDOWN_EVENT = addNamespace('keydown', 'dxVizTooltip');
const DISMISS_END_EVENT = addNamespace(pointer.leave, 'dxVizTooltip');

function foldOpacityIntoFill(styles: Record<string, ThemeValue>): void {
  const { fill, 'fill-opacity': opacity } = styles;

  if (!isDefined(fill) || !isDefined(opacity)) {
    return;
  }

  delete styles['fill-opacity'];

  if (isCssVariableReference(fill)) {
    styles.fill = `color-mix(in srgb, ${fill} ${Number((opacity * PERCENT).toFixed(2))}%, transparent)`;
  } else {
    const { r, g, b } = new Color(fill);

    styles.fill = `rgba(${r},${g},${b},${opacity})`;
  }
}

interface TooltipWidget {
  _getTemplate: (template: ThemeValue) => ThemeValue;
}

interface TooltipParams {
  eventTrigger: EventTrigger;
  cssClass: string;
  widgetRoot: ThemeValue;
  widget: TooltipWidget;
  pathModified?: boolean;
}

interface TooltipCustomization {
  text?: ThemeValue;
  html?: ThemeValue;
  color?: string;
  borderColor?: string;
  fontColor?: string;
}

type CustomizeTooltipCallback = (this: unknown, info: unknown) => TooltipCustomization;

interface TooltipState {
  formatObject: ThemeValue;
  eventData: ThemeValue;
  templateCallback?: (isRendered: boolean) => void;
  text?: string;
  html?: string;
  color?: string;
  borderColor?: string;
  textColor?: string;
}

interface TooltipDrawParams {
  group: SvgElementInstance;
  onRender: () => void;
  eventData: ThemeValue;
  isMoving?: boolean;
  templateCallback?: (isRendered: boolean) => void;
}

function hideElement($element: ThemeValue): void {
  $element.css({ left: '-9999px' }).detach();
}

function getSpecialFormatOptions(options: ThemeValue, specialFormat: string): ThemeValue {
  let result = options;
  switch (specialFormat) {
    case 'argument':
      result = { format: options.argumentFormat };
      break;
    case 'percent':
      result = {
        format: withFormatLocale(
          { type: 'percent', precision: options.format && options.format.percentPrecision },
          getNumberFormatLocale(options.format),
        ),
      };
      break;
    default:
      break;
  }
  return result;
}

export function formatTooltipValue(
  options: ThemeValue,
  value: ThemeValue,
  specialFormat?: string,
  dataType?: string | null,
): string {
  const formatOptions = specialFormat
    ? getSpecialFormatOptions(options, specialFormat)
    : options;
  return format(value, applyDataTypePreset(formatOptions.format, dataType)) as string;
}

function createTextHtml(): CoreRenderer {
  return $('<div>').css({
    position: 'relative', display: 'inline-block', padding: 0, margin: 0, border: '0px solid transparent',
  });
}

function removeElements(elements: CoreRenderer[]): void {
  elements.forEach((el) => el.remove());
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let Tooltip = class Tooltip {
  declare _eventTrigger: EventTrigger;

  declare _widgetRoot: ThemeValue;

  declare _widget: TooltipWidget;

  declare _textHtmlContainers: ThemeValue[];

  declare _wrapper: ThemeValue;

  declare _renderer: RendererInstance;

  declare _text: TextSvgElementInstance;

  declare _textGroupHtml: ThemeValue;

  declare _textHtml: ThemeValue;

  declare _options: ThemeValue;

  declare _template: ThemeValue;

  declare _textFontStyles: Record<string, ThemeValue>;

  declare _customizeTooltip: ThemeValue;

  declare _state: TooltipState;

  declare _eventData: ThemeValue;

  declare plaque: PlaqueInstance;

  declare _dismissKeyHandler: ((event: EngineEvent) => void) | null;

  declare _dismissedState: TooltipState | null;

  declare _shownEventData: ThemeValue;

  constructor(params: TooltipParams) {
    this._eventTrigger = params.eventTrigger;
    this._widgetRoot = params.widgetRoot;
    this._widget = params.widget;
    this._textHtmlContainers = [];// T1015148

    this._wrapper = $('<div>')
      .css({ position: 'absolute', overflow: 'hidden', pointerEvents: 'none' }) // T265557, T447623
      .addClass(params.cssClass);

    const renderer = new Renderer({
      pathModified: params.pathModified,
      container: this._wrapper[0],
    });
    this._renderer = renderer;
    const { root } = renderer;
    root.attr({ 'pointer-events': 'none' });

    // svg text
    this._text = renderer.text(undefined, 0, 0);

    // html text
    this._textGroupHtml = $('<div>').css({
      position: 'absolute', padding: 0, margin: 0, border: '0px solid transparent',
    }).appendTo(this._wrapper);
    this._textHtml = createTextHtml().appendTo(this._textGroupHtml);
  }

  dispose(): void {
    this._stopListeningForDismissKey();
    this._forgetDismissal();
    this._wrapper.remove();
    this._renderer.dispose();
    this._options = null;
    this._widgetRoot = null;
  }

  _getUserContainer(): Element | undefined {
    const options = this._options;
    let container = $(this._widgetRoot).closest(options.container);
    if (container.length === 0) {
      container = $(options.container);
    }
    return container.get(0);
  }

  _getContainer(): Element {
    const container = this._getUserContainer();
    if (container) {
      return container;
    }

    const scope = swatchContainer.getSwatchContainer(this._widgetRoot);

    return scope?.length ? scope.get(0) : $('body').get(0);
  }

  setTemplate(contentTemplate: ThemeValue): void {
    this._template = contentTemplate ? this._widget._getTemplate(contentTemplate) : null;
  }

  setOptions(options: ThemeValue): this {
    const tooltipOptions = options || {};

    this._options = tooltipOptions;
    this._textFontStyles = patchFontOptions(tooltipOptions.font);
    foldOpacityIntoFill(this._textFontStyles);
    this._textFontStyles.color = this._textFontStyles.fill;
    this._wrapper.css({ zIndex: tooltipOptions.zIndex });

    this._customizeTooltip = tooltipOptions.customizeTooltip;

    const textGroupHtml = this._textGroupHtml;

    if (this.plaque) {
      this.plaque.clear();
    }

    this.setTemplate(tooltipOptions.contentTemplate);

    const pointerEvents = tooltipOptions.interactive ? 'auto' : 'none';
    if (tooltipOptions.interactive) {
      this._renderer.root.css({ 'user-select': 'auto', '-webkit-user-select': 'auto' });
    }

    const drawTooltip = ({
      group, onRender, eventData, isMoving, templateCallback = (): void => {},
    }: TooltipDrawParams): true | undefined => {
      const state = this._state;
      if (!isMoving) {
        const template = this._template;
        const useTemplate = template && !state.formatObject.skipTemplate;
        if (state.html || useTemplate) {
          textGroupHtml.css({
            color: state.textColor,
            width: DEFAULT_HTML_GROUP_WIDTH,
            pointerEvents,
          });
          if (useTemplate) {
            const htmlContainers = this._textHtmlContainers;
            const containerToTemplateRender = createTextHtml().appendTo(this._textGroupHtml);
            htmlContainers.push(containerToTemplateRender);

            template.render({
              model: state.formatObject,
              container: containerToTemplateRender,
              onRendered: () => {
                removeElements(htmlContainers.splice(0, htmlContainers.length - 1));

                // @ts-expect-error the core renderer wraps elements as dxElementWrapper does
                this._textHtml = replaceWith(this._textHtml, containerToTemplateRender);

                state.html = this._textHtml.html();
                if (getWidth(this._textHtml) === 0 && getHeight(this._textHtml) === 0) {
                  this.plaque.clear();
                  templateCallback(false);
                  return;
                }

                onRender();
                this._riseEvents(eventData);
                this._moveWrapper();
                this.plaque.customizeCloud({ fill: state.color, stroke: state.borderColor, 'pointer-events': pointerEvents });
                templateCallback(true);
                this._textHtmlContainers = [];
              },
            });
            return undefined;
          }
          this._text.attr({ text: '' });
          this._textHtml.html(state.html);
        } else {
          this._text
            .css({ fill: state.textColor })
            .attr({ text: state.text, class: tooltipOptions.cssClass, 'pointer-events': pointerEvents })
            .append(group.attr({ align: tooltipOptions.textAlignment }));
        }
        this._riseEvents(eventData);
        this.plaque.customizeCloud({ fill: state.color, stroke: state.borderColor, 'pointer-events': pointerEvents });
      }
      onRender();
      this._moveWrapper();
      return true;
    };

    this.plaque = new Plaque({
      opacity: this._options.opacity,
      color: this._options.color,
      border: this._options.border,
      paddingLeftRight: this._options.paddingLeftRight,
      paddingTopBottom: this._options.paddingTopBottom,
      arrowLength: this._options.arrowLength,
      arrowWidth: 20,
      shadow: this._options.shadow,
      cornerRadius: this._options.cornerRadius,
    }, this, this._renderer.root, drawTooltip, true, (tooltip, g) => {
      const state = tooltip._state;
      if (state.html) {
        let bBox: CSSStyleDeclaration | BBox = window.getComputedStyle(this._textHtml.get(0));
        bBox = {
          x: 0,
          y: 0,
          width: mathCeil(parseFloat(bBox.width)),
          height: mathCeil(parseFloat(bBox.height)),
        };
        return bBox;
      }
      return g.getBBox();
    }, (tooltip, g, x, y) => {
      const state = tooltip._state;
      if (state.html) {
        this._textGroupHtml.css({ left: x, top: y });
      } else {
        g.move(x, y);
      }
    });

    return this;
  }

  _riseEvents(eventData: ThemeValue): void {
    // trigger event
    // The *onTooltipHidden* is triggered outside the *hide* method because of the cases when *show*
    // is called to determine if tooltip will be visible or not (when target is changed) -
    // *hide* can neither be called before that *show* - because if tooltip is determined to hide it
    // requires some timeout before actually hiding
    // nor after that *show* - because it is either too early to hide (because of timeout) or wrong
    // (because tooltip has already been shown for new target)
    // It is only inside the *show* where it is known weather *onTooltipHidden* is required or not
    // This functionality can be simplified when we get rid of timeouts for tooltip
    if (this._eventData) {
      this._eventTrigger('tooltipHidden', this._eventData);
    }
    this._eventData = eventData;
    this._eventTrigger('tooltipShown', this._eventData);
  }

  setRendererOptions(options: ThemeValue): this {
    this._renderer.setOptions(options);
    this._textGroupHtml.css({ direction: options.rtl ? 'rtl' : 'ltr' });
    return this;
  }

  update(options: ThemeValue): this {
    this.setOptions(options);

    // The following is because after update (on widget refresh) tooltip must be hidden
    hideElement(this._wrapper);

    // text area
    const normalizedCSS = {};
    for (const name of Object.keys(this._textFontStyles)) {
      if (name !== 'fill-opacity') {
        const normalizedName = camelize(name);
        normalizedCSS[normalizedName] = normalizeStyleProp(
          normalizedName,
          this._textFontStyles[name],
        );
      }
    }
    this._textGroupHtml.css(normalizedCSS);
    this._text.css(this._textFontStyles);

    this._eventData = null;
    return this;
  }

  _prepare(
    formatObject: ThemeValue,
    state: TooltipState,
    customizeTooltip: CustomizeTooltipCallback | undefined = this._customizeTooltip,
  ): boolean {
    const options = this._options;

    let customize: TooltipCustomization = {};

    if (isFunction(customizeTooltip)) {
      customize = customizeTooltip.call(formatObject, formatObject);
      customize = isPlainObject(customize) ? customize : {};
      if ('text' in customize) {
        state.text = isDefined(customize.text) ? String(customize.text) : '';
      }
      if ('html' in customize) {
        state.html = isDefined(customize.html) ? String(customize.html) : '';
      }
    }
    if (!('text' in state) && !('html' in state)) {
      state.text = formatObject.valueText || formatObject.description || '';
    }
    state.color = customize.color || options.color;
    state.borderColor = customize.borderColor || (options.border || {}).color;
    state.textColor = customize.fontColor || (this._textFontStyles || {}).color;
    return !!state.text || !!state.html || !!this._template;
  }

  show(
    formatObject: ThemeValue,
    params: ThemeValue,
    eventData: ThemeValue,
    customizeTooltip?: ThemeValue,
    templateCallback?: (isRendered: boolean) => void,
  ): boolean {
    if (this._options.forceEvents) { // for Blazor charts
      eventData.x = params.x;
      eventData.y = params.y - params.offset;
      this._riseEvents(eventData);
      return true;
    }
    const state = {
      formatObject,
      eventData,
      templateCallback,
    };

    if (!this._prepare(formatObject, state, customizeTooltip)) {
      return false;
    }

    if (this._isDismissed(state)) {
      return true;
    }
    this._forgetDismissal();

    this._state = state;
    this._shownEventData = { ...eventData };

    this._wrapper.appendTo(this._getContainer());
    this._listenForDismissKey();

    this._clear();

    const parameters = extend({}, this._options, {
      canvas: this._getCanvas(),
    }, state, {
      x: params.x,
      y: params.y,
      offset: params.offset,
    });
    return this.plaque.clear().draw(parameters);
  }

  isCursorOnTooltip(x: number, y: number): boolean {
    if (this._options.interactive) {
      const box = this.plaque.getBBox();
      return x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height;
    }
    return false;
  }

  hide(isPointerOut?: boolean): void {
    this._stopListeningForDismissKey();
    hideElement(this._wrapper);
    // trigger event
    if (this._eventData) {
      this._eventTrigger('tooltipHidden', this._options.forceEvents ? extend({ isPointerOut }, this._eventData) : this._eventData);
      this._clear();
      this._eventData = null;
    }
  }

  _listenForDismissKey(): void {
    if (this._dismissKeyHandler) {
      return;
    }
    this._dismissKeyHandler = (event: EngineEvent): void => {
      if (normalizeKeyName(toKeyboardEvent(event)) === 'escape') {
        const dismissedState = { ...this._state, eventData: this._shownEventData };
        this.hide();
        this._rememberDismissal(dismissedState);
      }
    };
    eventsEngine.on(domAdapter.getDocument(), DISMISS_KEYDOWN_EVENT, this._dismissKeyHandler);
  }

  _stopListeningForDismissKey(): void {
    if (this._dismissKeyHandler) {
      eventsEngine.off(domAdapter.getDocument(), DISMISS_KEYDOWN_EVENT, this._dismissKeyHandler);
      this._dismissKeyHandler = null;
    }
  }

  _rememberDismissal(state: TooltipState): void {
    this._dismissedState = state;
    if (this._widgetRoot) {
      eventsEngine.on(this._widgetRoot, DISMISS_END_EVENT, () => this._forgetDismissal());
    }
  }

  _forgetDismissal(): void {
    if (this._dismissedState) {
      this._dismissedState = null;
      if (this._widgetRoot) {
        eventsEngine.off(this._widgetRoot, DISMISS_END_EVENT);
      }
    }
  }

  _isDismissed(state: TooltipState): boolean {
    const dismissed = this._dismissedState;
    return !!dismissed
      && dismissed.text === state.text
      && dismissed.html === state.html
      && shallowEquals(dismissed.eventData, state.eventData ?? {});
  }

  _clear(): void {
    this._textHtml.empty();
  }

  move(x: number, y: number, offset?: number): void {
    this.plaque.draw({
      x, y, offset, canvas: this._getCanvas(), isMoving: true,
    });
  }

  _moveWrapper(): void {
    const plaqueBBox = this.plaque.getBBox();
    this._renderer.resize(plaqueBBox.width, plaqueBBox.height);

    // move wrapper
    const offset = this._wrapper.css({ left: 0, top: 0 }).offset();
    const left = plaqueBBox.x;
    const top = plaqueBBox.y;

    this._wrapper.css({
      left: left - offset.left,
      top: top - offset.top,
    });

    this.plaque.moveRoot(-left, -top);
    if (this._state.html) {
      this._textHtml.css({
        left: -left, top: -top,
      });
      this._textGroupHtml.css({ width: mathCeil(getWidth(this._textHtml)) });
    }
  }

  formatValue(value: ThemeValue, _specialFormat?: string, dataType?: string | null): string {
    return formatTooltipValue(this._options, value, _specialFormat, dataType);
  }

  getOptions(): ThemeValue {
    return this._options;
  }

  getLocation(): string {
    return normalizeEnum(this._options.location);
  }

  isEnabled(): boolean {
    return !!this._options.enabled
         || !!this._options.forceEvents; // for Blazor charts
  }

  isShared(): boolean {
    return !!this._options.shared;
  }

  _getCanvas(): Canvas {
    const container = this._getUserContainer();
    const html = domAdapter.getDocumentElement();
    const document = domAdapter.getDocument();
    let left = window.pageXOffset || html.scrollLeft || 0;
    let top = window.pageYOffset || html.scrollTop || 0;

    const box = {
      left,
      top,
      width: mathMax(html.clientWidth, document.body.clientWidth) + left,
      height: mathMax(
        document.body.scrollHeight,
        html.scrollHeight,
        document.body.offsetHeight,
        html.offsetHeight,
        document.body.clientHeight,
        html.clientHeight,
      ),

      right: 0,
      bottom: 0,
    };

    if (container && container !== domAdapter.getBody()) {
      const containerBox = container.getBoundingClientRect();
      left = mathMax(box.left, box.left + containerBox.left);
      top = mathMax(box.top, box.top + containerBox.top);

      box.width = mathMin(containerBox.width, box.width) + left + box.left;
      box.height = mathMin(containerBox.height, box.height) + top + box.top;

      box.left = left;
      box.top = top;
    }

    return box;
  }
};

export type TooltipInstance = InstanceType<typeof Tooltip>;

export interface TooltipPluginMembers {
  _tooltip: ThemeValue;
  _disposeTooltip: () => void;
  _initTooltip: () => void;
  _setTooltipOptions: () => void;
  _setTooltipRendererOptions: () => void;
}

type TooltipHost = BaseWidgetInstance & TooltipPluginMembers;

export const plugin = {
  name: 'tooltip',
  init(this: TooltipHost): void {
    this._initTooltip();
  },
  dispose(this: TooltipHost): void {
    this._disposeTooltip();
  },
  members: {
    // The method exists only to be overridden in sparklines.
    _initTooltip(this: TooltipHost): void {
      this._tooltip = new Tooltip({
        cssClass: `${this._rootClassPrefix}-tooltip`,
        eventTrigger: this._eventTrigger,
        pathModified: this.option('pathModified'),
        widgetRoot: this.element(),
        widget: this,
      });
    },
    // The method exists only to be overridden in sparklines.
    _disposeTooltip(this: TooltipHost): void {
      this._tooltip.dispose();
      this._tooltip = null;
    },
    // The method exists only to be overridden in sparklines.
    _setTooltipRendererOptions(this: TooltipHost): void {
      this._tooltip.setRendererOptions(this._getRendererOptions());
    },
    // The method exists only to be overridden in sparklines and gauges.
    _setTooltipOptions(this: TooltipHost): void {
      this._tooltip.update(this._getOption('tooltip'));
    },
  },
  extenders: {
    _stopCurrentHandling(this: TooltipHost): void {
      if (this._tooltip) {
        this._tooltip.hide();
      }
    },
  },
  customize(constructor: typeof BaseWidget): void {
    const proto = constructor.prototype;

    proto._eventsMap.onTooltipShown = { name: 'tooltipShown' };
    proto._eventsMap.onTooltipHidden = { name: 'tooltipHidden' };
    constructor.addChange({
      code: 'TOOLTIP_RENDERER',
      handler(this: TooltipHost) {
        this._setTooltipRendererOptions();
      },
      isThemeDependent: true,
      isOptionChange: true,
    });
    constructor.addChange({
      code: 'TOOLTIP',
      handler(this: TooltipHost) {
        this._setTooltipOptions();
      },
      isThemeDependent: true,
      isOptionChange: true,
      option: 'tooltip',
    });
  },
  fontFields: ['tooltip.font'],
};

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_tooltip(value: typeof Tooltip): void {
  Tooltip = value;
}
/// #ENDDEBUG
