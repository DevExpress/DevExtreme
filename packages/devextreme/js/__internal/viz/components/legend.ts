/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/no-use-before-define */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import type { Position } from '@js/common';
import type { DeferredObj } from '@js/core/utils/deferred';
import { noop } from '@ts/core/utils/common';
/// #DEBUG
import { debug } from '@ts/core/utils/console';
/// #ENDDEBUG
import { paintedColor } from '@ts/core/utils/css_variables';
import { Deferred } from '@ts/core/utils/deferred';
import { extend } from '@ts/core/utils/extend';
import { isDefined, isFunction } from '@ts/core/utils/type';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { BaseWidgetInstance } from '@ts/viz/core/base_widget';
import type { IncidentOccurred } from '@ts/viz/core/base_widget.utils';
import type { LayoutTargetOptions } from '@ts/viz/core/layout';
import type { AlignedLayoutRect, LayoutAlignment } from '@ts/viz/core/layout_element';
import { LayoutElement, WrapperLayoutElement } from '@ts/viz/core/layout_element';
import type { RendererInstance, SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import { getFuncIri, processHatchingAttrs } from '@ts/viz/core/renderers/renderer';
import type { TitleInstance } from '@ts/viz/core/title';
import { Title } from '@ts/viz/core/title';
import type { BBox, Bounds, Size } from '@ts/viz/core/types';
import { enumParser, normalizeEnum, patchFontOptions } from '@ts/viz/core/utils';

const DEFAULT_MARGIN = 10;
const DEFAULT_MARKER_HATCHING_WIDTH = 2;
const DEFAULT_MARKER_HATCHING_STEP = 5;
const CENTER = 'center';
const RIGHT = 'right';
const LEFT = 'left';
const TOP = 'top';
const BOTTOM = 'bottom';
const HORIZONTAL = 'horizontal';
const VERTICAL = 'vertical';
const INSIDE = 'inside';
const OUTSIDE = 'outside';
const NONE = 'none';
const HEIGHT = 'height';
const WIDTH = 'width';

const parseHorizontalAlignment = enumParser([LEFT, CENTER, RIGHT]);
const parseVerticalAlignment = enumParser([TOP, BOTTOM]);
const parseOrientation = enumParser([VERTICAL, HORIZONTAL]);
const parseItemTextPosition = enumParser([LEFT, RIGHT, TOP, BOTTOM]);
const parsePosition = enumParser([OUTSIDE, INSIDE]);
const parseItemsAlignment = enumParser([LEFT, CENTER, RIGHT]);

type MarkerCreator = (renderer: RendererInstance, size: number) => SvgElementInstance;

interface LegendItemStates {
  normal: ThemeValue;
  hover?: ThemeValue;
  selection?: ThemeValue;
}

export interface LegendDataItem {
  id?: number;
  text?: string;
  item?: ThemeValue;
  visible?: boolean;
  states: LegendItemStates;
  size: number;
  marker: ThemeValue;
  textOpacity?: number;
  argument?: ThemeValue;
  argumentIndex?: number;
  series?: ThemeValue;
  points?: ThemeValue[];
}

interface LegendTrackerData {
  id?: number;
  argument?: ThemeValue;
  argumentIndex?: number;
}

interface LegendItemTracker extends LegendTrackerData, Bounds {}

interface CreatedLegendItem {
  label: SvgElementInstance;
  marker: SvgElementInstance;
  renderer: RendererInstance;
  group: SvgElementInstance;
  tracker: LegendTrackerData;
  states: LegendItemStates;
  itemTextPosition: Position;
  markerOffset: number;
  bBoxes: WrapperLayoutElement[];
  renderMarker: (state: ThemeValue) => void;
}

interface LegendItem extends CreatedLegendItem {
  tracker: LegendItemTracker;
  markerBBox: BBox;
  markerSize: number;
  labelBBox: BBox;
  bBox: Size;
}

interface LegendLineItem {
  width: number;
  height: number;
  element: SvgElementInstance;
  bBox: BBox;
  pos: LayoutAlignment;
  itemIndex: number;
  offset?: number;
  altOffset?: number;
}

type LegendLine = LegendLineItem[];

interface TableLine {
  firstLine: LegendLine;
  secondLine: LegendLine;
}

interface ItemsLayoutOptions {
  itemsAlignment: string | null;
  orientation: string;
  length: number;
  spacing: number;
  direction: 'x' | 'y';
  measure: 'width' | 'height';
  altMeasure: 'width' | 'height';
  altDirection: 'x' | 'y';
  altSpacing: number;
  countItem: number;
  altCountItem: number;
  marginTextLabel: number;
  labelOffset: number;
  markerOffset?: boolean;
  inverseLabelPosition?: boolean;
  itemTextPosition: Position;
}

interface LegendBoundingRect extends AlignedLayoutRect {
  widthWithoutMargins?: number;
}

interface LegendTemplate {
  render: (args: {
    model: LegendDataItem;
    container: ThemeValue;
    onRendered: () => unknown;
  }) => void;
}

interface LegendOptions {
  [key: string]: ThemeValue;
  visible: boolean;
  position: string;
}

interface LegendWidget {
  _getTemplate: (template: ThemeValue) => LegendTemplate;
  _incidentOccurred: IncidentOccurred;
}

interface LegendSettings {
  renderer: RendererInstance;
  group: SvgElementInstance;
  widget: LegendWidget;
  textField: string;
  getFormatObject: (data: LegendDataItem) => ThemeValue;
  backgroundClass?: string | null;
  itemGroupClass?: string;
  titleGroupClass?: string;
  allowInsidePosition?: boolean;
}

function getState(state: ThemeValue, color: ThemeValue, stateName: string): ThemeValue {
  if (!state) {
    return undefined;
  }
  const colorFromAction = state.fill;

  return extend({}, {
    state: stateName,
    fill: colorFromAction === NONE ? color : colorFromAction,
    opacity: state.opacity,
    filter: state.filter,
    hatching: extend({}, state.hatching, {
      step: DEFAULT_MARKER_HATCHING_STEP,
      width: DEFAULT_MARKER_HATCHING_WIDTH,
    }),
  });
}

function statesOf(item: ThemeValue): ThemeValue[] {
  const { normal, hover, selection } = item.states;

  return [normal, hover, selection].filter(isDefined);
}

function painter(element: Element | null | undefined): (fill: string) => string {
  const painted = new Map<string, string>();

  return (fill: string): string => {
    if (!painted.has(fill)) {
      painted.set(fill, paintedColor(fill, element));
    }

    return painted.get(fill) as string;
  };
}

function paintFills(items: ThemeValue[], paint: (fill: string) => string): () => void {
  const handed = items
    .flatMap((item) => statesOf(item).map((state) => ({
      state,
      name: state.fill,
      painted: paint(state.fill),
    })))
    .filter(({ name, painted }) => painted !== name);

  handed.forEach(({ state, painted }) => {
    state.fill = painted;
  });

  return (): void => {
    handed.forEach(({ state, name, painted }) => {
      if (state.fill === painted) {
        state.fill = name;
      }
    });
  };
}

function paintedItem(item: ThemeValue, paint: (fill: string) => string): ThemeValue {
  const withPaintedFill = (
    holder: ThemeValue,
  ): ThemeValue => (holder
    ? { ...holder, fill: paint(holder.fill) }
    : holder);
  const states = Object.fromEntries(
    Object.entries(item.states).map(([name, state]) => [name, withPaintedFill(state)]),
  );

  return { ...item, marker: withPaintedFill(item.marker), states };
}

function getAttributes(item: ThemeValue, state: ThemeValue, size?: number): ThemeValue {
  const attrs = processHatchingAttrs(item, state);

  if (attrs.fill && attrs.fill.indexOf('DevExpress') === 0) {
    attrs.fill = getFuncIri(attrs.fill);
  }

  attrs.opacity = attrs.opacity >= 0 ? attrs.opacity : 1;

  return extend({}, attrs, { size });
}

function parseMargins(options: ThemeValue): void {
  let { margin } = options;
  if (margin >= 0) {
    margin = Number(options.margin);
    margin = {
      top: margin, bottom: margin, left: margin, right: margin,
    };
  } else {
    margin = {
      top: margin.top >= 0 ? Number(margin.top) : DEFAULT_MARGIN,
      bottom: margin.bottom >= 0 ? Number(margin.bottom) : DEFAULT_MARGIN,
      left: margin.left >= 0 ? Number(margin.left) : DEFAULT_MARGIN,
      right: margin.right >= 0 ? Number(margin.right) : DEFAULT_MARGIN,
    };
  }
  options.margin = margin;
}

function getSizeItem(
  options: ThemeValue,
  markerBBox: BBox,
  labelBBox: BBox,
): Size {
  const defaultXMargin = 7;
  const defaultTopMargin = 4;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the switch below
  let width;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the switch below
  let height;

  switch (options.itemTextPosition) {
    case LEFT:
    case RIGHT:
      width = markerBBox.width + defaultXMargin + labelBBox.width;
      height = Math.max(markerBBox.height, labelBBox.height);
      break;
    case TOP:
    case BOTTOM:
      width = Math.max(markerBBox.width, labelBBox.width);
      height = markerBBox.height + defaultTopMargin + labelBBox.height;
      break;
    default:
      break;
  }

  return { width, height };
}

function calculateBBoxLabelAndMarker(markerBBox: BBox, labelBBox: BBox): Bounds {
  const bBox = {} as Bounds;
  bBox.left = Math.min(markerBBox.x, labelBBox.x);
  bBox.top = Math.min(markerBBox.y, labelBBox.y);
  bBox.right = Math.max(markerBBox.x + markerBBox.width, labelBBox.x + labelBBox.width);
  bBox.bottom = Math.max(markerBBox.y + markerBBox.height, labelBBox.y + labelBBox.height);

  return bBox;
}

function applyMarkerState(
  id: number,
  idToIndexMap: Record<number, number>,
  items: LegendItem[],
  stateName: keyof LegendItemStates,
): void {
  const item = idToIndexMap && items[idToIndexMap[id]];
  if (item) {
    item.renderMarker(item.states[stateName]);
  }
}

function parseOptions(
  options: ThemeValue,
  textField: string,
  allowInsidePosition?: boolean,
): ThemeValue {
  if (!options) return null;

  /// #DEBUG
  debug.assertParam(options.visible, 'Visibility was not passed');
  debug.assertParam(options.markerSize, 'markerSize was not passed');
  debug.assertParam(options.font.color, 'fontColor was not passed');
  debug.assertParam(options.font.family, 'fontFamily was not passed');
  debug.assertParam(options.font.size, 'fontSize was not passed');
  debug.assertParam(options.paddingLeftRight, 'paddingLeftRight was not passed');
  debug.assertParam(options.paddingTopBottom, 'paddingTopBottom was not passed');
  debug.assertParam(options.columnItemSpacing, 'columnItemSpacing was not passed');
  debug.assertParam(options.rowItemSpacing, 'rowItemSpacing was not passed');
  /// #ENDDEBUG

  parseMargins(options);
  options.horizontalAlignment = parseHorizontalAlignment(options.horizontalAlignment, RIGHT);
  options.verticalAlignment = parseVerticalAlignment(
    options.verticalAlignment,
    options.horizontalAlignment === CENTER ? BOTTOM : TOP,
  );
  options.orientation = parseOrientation(
    options.orientation,
    options.horizontalAlignment === CENTER ? HORIZONTAL : VERTICAL,
  );
  options.itemTextPosition = parseItemTextPosition(
    options.itemTextPosition,
    options.orientation === HORIZONTAL ? BOTTOM : RIGHT,
  );
  options.position = allowInsidePosition ? parsePosition(options.position, OUTSIDE) : OUTSIDE;
  options.itemsAlignment = parseItemsAlignment(options.itemsAlignment, null);
  options.hoverMode = normalizeEnum(options.hoverMode);
  options.customizeText = isFunction(options.customizeText)
    ? options.customizeText
    : function (this: ThemeValue): ThemeValue {
      return this[textField];
    };
  options.customizeHint = isFunction(options.customizeHint) ? options.customizeHint : noop;
  options._incidentOccurred = options._incidentOccurred || noop;
  return options;
}

function createSquareMarker(renderer: RendererInstance, size: number): SvgElementInstance {
  return renderer.rect(0, 0, size, size);
}

function createCircleMarker(renderer: RendererInstance, size: number): SvgElementInstance {
  return renderer.circle(size / 2, size / 2, size / 2);
}

function isCircle(type: ThemeValue): boolean {
  return normalizeEnum(type) === 'circle';
}

function inRect(rect: Bounds, x: number, y: number): boolean {
  return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}
function checkLinesSize(
  lines: LegendLine[],
  layoutOptions: ItemsLayoutOptions,
  countItems: number,
  margins: Bounds,
): boolean | undefined {
  const position = { x: 0, y: 0 };
  let maxMeasureLength = 0;
  let maxAltMeasureLength = 0;
  let margin = 0;

  if (layoutOptions.direction === 'y') {
    margin = margins.top + margins.bottom;
  } else {
    margin = margins.left + margins.right;
  }

  lines.forEach((line) => {
    const firstItem = line[0];
    const lineLength = line.length;

    line.forEach((item, index) => {
      const offset = item.offset || layoutOptions.spacing;
      position[layoutOptions.direction]
        += item[layoutOptions.measure] + (index !== lineLength - 1 ? offset : 0);
      maxMeasureLength = Math.max(maxMeasureLength, position[layoutOptions.direction]);
    });

    position[layoutOptions.direction] = 0;
    position[layoutOptions.altDirection]
      += firstItem[layoutOptions.altMeasure]
        + Number(firstItem.altOffset) || layoutOptions.altSpacing;
    maxAltMeasureLength = Math.max(maxAltMeasureLength, position[layoutOptions.altDirection]);
  });

  if (maxMeasureLength + margin > layoutOptions.length) {
    layoutOptions.countItem = decreaseItemCount(layoutOptions, countItems);
    return true;
  }

  return undefined;
}

function decreaseItemCount(layoutOptions: ItemsLayoutOptions, countItems: number): number {
  layoutOptions.altCountItem += 1;
  return Math.ceil(countItems / layoutOptions.altCountItem);
}

function getLineLength(line: LegendLine, layoutOptions: ItemsLayoutOptions): number {
  return line.reduce((lineLength, item) => {
    const offset = item.offset || layoutOptions.spacing;
    return lineLength + item[layoutOptions.measure] + offset;
  }, 0);
}

function getMaxLineLength(lines: LegendLine[], layoutOptions: ItemsLayoutOptions): number {
  return lines.reduce(
    (maxLineLength, line) => Math.max(maxLineLength, getLineLength(line, layoutOptions)),
    0,
  );
}

function getInitPositionForDirection(
  line: LegendLine,
  layoutOptions: ItemsLayoutOptions,
  maxLineLength: number,
): number {
  const lineLength = getLineLength(line, layoutOptions);
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the switch below
  let initPosition: number;

  switch (layoutOptions.itemsAlignment) {
    case RIGHT:
      initPosition = maxLineLength - lineLength;
      break;
    case CENTER:
      initPosition = (maxLineLength - lineLength) / 2;
      break;
    default:
      initPosition = 0;
  }

  return initPosition;
}
// eslint-disable-next-line consistent-return -- the switch covers every position
function getPos(layoutOptions: ItemsLayoutOptions): LayoutAlignment {
  switch (layoutOptions.itemTextPosition) {
    case BOTTOM:
      return {
        horizontal: CENTER,
        vertical: TOP,
      };
    case TOP:
      return {
        horizontal: CENTER,
        vertical: BOTTOM,
      };
    case LEFT:
      return {
        horizontal: RIGHT,
        vertical: CENTER,
      };
    case RIGHT:
      return {
        horizontal: LEFT,
        vertical: CENTER,
      };
    // no default
  }
}

function getLines(
  lines: LegendLine[],
  layoutOptions: ItemsLayoutOptions,
  itemIndex: number,
): TableLine {
  const tableLine = {} as TableLine;

  if (itemIndex % layoutOptions.countItem === 0) {
    if (layoutOptions.markerOffset) {
      lines.push([], []);
    } else {
      lines.push([]);
    }
  }

  if (layoutOptions.markerOffset) {
    tableLine.firstLine = lines[lines.length - 1];
    tableLine.secondLine = lines[lines.length - 2];
  } else {
    tableLine.secondLine = lines[lines.length - 1];
    tableLine.firstLine = tableLine.secondLine;
  }

  return tableLine;
}

function setMaxInLine(line: (LegendLineItem | undefined)[], measure: 'width' | 'height'): void {
  const maxLineSize = line.reduce((currentMax, item) => {
    const itemMeasure = item ? item[measure] : currentMax;
    return Math.max(currentMax, itemMeasure);
  }, 0);

  line.forEach((item) => {
    if (item) {
      item[measure] = maxLineSize;
    }
  });
}

function transpose<T>(array: T[][]): (T | undefined)[][] {
  const width = array.length;
  const height = array[0].length;
  const transposeArray: (T | undefined)[][] = [];

  for (let i = 0; i < height; i += 1) {
    transposeArray[i] = [];
    for (let j = 0; j < width; j += 1) {
      transposeArray[i][j] = array[j][i];
    }
  }

  return transposeArray;
}
// eslint-disable-next-line consistent-return -- the switch covers every position
function getAlign(position: Position): string {
  switch (position) {
    case TOP:
    case BOTTOM:
      return CENTER;
    case LEFT:
      return RIGHT;
    case RIGHT:
      return LEFT;
    // no default
  }
}

let getMarkerCreator = function (type: ThemeValue): MarkerCreator {
  return isCircle(type) ? createCircleMarker : createSquareMarker;
};

function getTitleHorizontalAlignment(options: ThemeValue): string {
  if (options.horizontalAlignment === CENTER) {
    return CENTER;
  }
  if (options.itemTextPosition === RIGHT) {
    return LEFT;
  }
  if (options.itemTextPosition === LEFT) {
    return RIGHT;
  }
  return CENTER;
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let Legend = class Legend extends LayoutElement {
  declare _renderer: RendererInstance;

  declare _legendGroup: SvgElementInstance;

  declare _options: LegendOptions;

  declare _backgroundClass?: string | null;

  declare _itemGroupClass?: string;

  declare _textField: string;

  declare _getCustomizeObject: (data: LegendDataItem) => ThemeValue;

  declare _titleGroupClass?: string;

  declare _allowInsidePosition?: boolean;

  declare _widget: LegendWidget;

  declare _updated: boolean;

  declare _data: LegendDataItem[];

  declare _boundingRect: LegendBoundingRect;

  declare _title: TitleInstance;

  declare _insideLegendGroup: SvgElementInstance;

  declare _markersGroup: SvgElementInstance;

  declare _background: SvgElementInstance;

  declare _markersId: Record<number, number>;

  declare _deferredItems: DeferredObj<unknown>[];

  declare _templatesGroups: SvgElementInstance[];

  declare _items: LegendItem[];

  declare _size: Size;

  declare _x1: number;

  declare _y1: number;

  declare _x2: number;

  declare _y2: number;

  constructor(settings: LegendSettings) {
    super();
    this._renderer = settings.renderer;
    this._legendGroup = settings.group;
    this._backgroundClass = settings.backgroundClass;
    this._itemGroupClass = settings.itemGroupClass;
    this._textField = settings.textField;
    this._getCustomizeObject = settings.getFormatObject;
    this._titleGroupClass = settings.titleGroupClass;
    this._allowInsidePosition = settings.allowInsidePosition;
    this._widget = settings.widget;

    this._updated = false;
  }

  getOptions(): ThemeValue {
    return this._options;
  }

  update(
    data: LegendDataItem[] | undefined,
    options: ThemeValue,
    themeManagerTitleOptions: ThemeValue = {},
  ): this {
    let legendData = data;
    legendData ??= [];
    const legendOptions = parseOptions(
      options,
      this._textField,
      this._allowInsidePosition,
    ) || {};
    this._options = legendOptions;
    const initMarkerSize = legendOptions.markerSize;
    this._updated = true;
    this._data = legendData.map((dataItem) => {
      dataItem.size = Number(dataItem.size > 0 ? dataItem.size : initMarkerSize);
      dataItem.marker = getAttributes(dataItem, dataItem.states.normal);
      Object.defineProperty(dataItem.marker, 'size', {
        get(): number {
          return dataItem.size;
        },
        set(value) {
          dataItem.size = value;
        },
      });
      Object.defineProperty(dataItem.marker, 'opacity', {
        get(): ThemeValue {
          return dataItem.states.normal.opacity;
        },
        set(value) {
          dataItem.states.normal.opacity = value;
          dataItem.states.hover.opacity = value;
          dataItem.states.selection.opacity = value;
        },
      });
      Object.defineProperty(dataItem.marker, 'fill', {
        get(): ThemeValue {
          return dataItem.states.normal.fill;
        },
        set(value) {
          dataItem.states.normal.fill = value;
        },
      });

      return dataItem;
    });

    if (legendOptions.customizeItems) {
      const restoreNames = paintFills(legendData, painter(this._renderer.root.element));

      this._data = legendOptions.customizeItems(legendData.slice()) || legendData;
      restoreNames();
    }

    this._boundingRect = {
      width: 0,
      height: 0,
      x: 0,
      y: 0,
    };

    if (this.isVisible()) {
      this._title?.dispose();

      this._title = new Title({
        renderer: this._renderer,
        cssClass: this._titleGroupClass,
        root: this._legendGroup,
        incidentOccurred: this._widget._incidentOccurred,
      });
    }

    if (this._title) {
      const titleOptions = legendOptions.title;
      themeManagerTitleOptions.horizontalAlignment = getTitleHorizontalAlignment(legendOptions);
      this._title.update(themeManagerTitleOptions, titleOptions);
    }

    this.erase();

    return this;
  }

  isVisible(): boolean {
    return this._options && this._options.visible;
  }

  draw(width: number, height: number): this {
    // TODO check multiple groups creation
    const items = this._getItemData();

    this.erase();

    if (!(this.isVisible() && items && items.length)) {
      this._title?.erase();

      return this;
    }

    this._insideLegendGroup = this._renderer.g().enableLinks().append(this._legendGroup);
    this._title.changeLink(this._insideLegendGroup);

    this._createBackground();

    if (this._title.hasText()) {
      const horizontalPadding = this._background ? 2 * this._options.paddingLeftRight : 0;
      this._title.draw(width - horizontalPadding, height);
    }

    // TODO review pass or process states in legend
    this._markersGroup = this._renderer
      .g()
      .attr({ class: this._itemGroupClass })
      .append(this._insideLegendGroup);
    this._createItems(items);

    this._updateElementsPosition(width, height);

    return this;
  }

  _measureElements(): void {
    const options = this._options;
    let maxBBoxHeight = 0;
    this._items.forEach((item) => {
      const labelBBox = item.label.getBBox();
      const markerBBox = item.marker.getBBox();
      item.markerBBox = markerBBox;
      item.markerSize = Math.max(markerBBox.width, markerBBox.height);
      const bBox = getSizeItem(options, markerBBox, labelBBox);
      item.labelBBox = labelBBox;
      item.bBox = bBox;
      maxBBoxHeight = Math.max(maxBBoxHeight, bBox.height);
    });
    if (options.equalRowHeight) {
      this._items.forEach((item) => {
        item.bBox.height = maxBBoxHeight;
      });
    }
  }

  _updateElementsPosition(width: number, height: number): void {
    const options = this._options;
    this._size = { width, height };
    this._measureElements();
    this._locateElements(options);
    this._finalUpdate(options);

    const size = this.getLayoutOptions() as LegendBoundingRect;
    if (size.width > width || size.height > height) {
      this.freeSpace();
    }
  }

  _createItems(items: LegendDataItem[]): void {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
    const that = this;
    const options = that._options;
    const renderer = that._renderer;
    const createMarker = getMarkerCreator(options.markerShape);

    that._markersId = {};

    const templateFunction = !options.markerTemplate
      ? (dataItem: LegendDataItem, group: Element): void => {
        const attrs = dataItem.marker;
        createMarker(renderer, attrs.size)
          .attr({
            fill: attrs.fill,
            opacity: attrs.opacity,
            filter: attrs.filter,
          })
          .append({ element: group });
      }
      : options.markerTemplate;

    const template = that._widget._getTemplate(templateFunction);
    const modelOf = options.markerTemplate
      ? (dataItem: LegendDataItem): ThemeValue => paintedItem(
        dataItem,
        painter(renderer.root.element),
      )
      : (dataItem: LegendDataItem): ThemeValue => dataItem;

    const markersGroup = that._markersGroup;

    markersGroup.css(patchFontOptions(options.font));

    that._deferredItems = [];
    that._templatesGroups = [];

    that._items = (items || []).map((dataItem, i) => {
      const stateOfDataItem = dataItem.states;
      const normalState = stateOfDataItem.normal;
      const normalStateFill = normalState.fill;
      dataItem.size = dataItem.marker.size;

      const states = {
        normal: extend(normalState, { fill: normalStateFill || options.markerColor || options.defaultColor, state: 'normal' }),
        hover: getState(stateOfDataItem.hover, normalStateFill, 'hovered'),
        selection: getState(stateOfDataItem.selection, normalStateFill, 'selected'),
      };
      dataItem.states = states;

      const itemGroup = renderer.g().append(markersGroup);

      const markerGroup = renderer.g().attr({ class: 'dxl-marker' }).append(itemGroup);

      that._deferredItems[i] = Deferred();
      that._templatesGroups.push(markerGroup);

      const item: CreatedLegendItem = {
        label: that._createLabel(dataItem, itemGroup),
        marker: markerGroup,
        renderer,
        group: itemGroup,
        tracker: {
          id: dataItem.id,
          argument: dataItem.argument,
          argumentIndex: dataItem.argumentIndex,
        },
        states,
        itemTextPosition: options.itemTextPosition,
        markerOffset: 0,
        bBoxes: [],
        renderMarker(state) {
          dataItem.marker = getAttributes(item, state, dataItem.size);
          markerGroup.clear();
          template.render({
            model: modelOf(dataItem),
            container: markerGroup.element,
            onRendered: that._deferredItems[i].resolve,
          });
        },
      };

      item.renderMarker(states.normal);

      that._createHint(dataItem, itemGroup);

      if (dataItem.id !== undefined) {
        that._markersId[dataItem.id] = i;
      }

      return item;
    }) as LegendItem[];
  }

  getTemplatesGroups(): SvgElementInstance[] {
    return this._templatesGroups || [];
  }

  getTemplatesDef(): DeferredObj<unknown>[] {
    return this._deferredItems || [];
  }

  _getItemData(): LegendDataItem[] {
    let items = this._data || [];
    const options = this._options || {};
    // For maps in dashboards
    if (options.inverted) {
      items = items.slice().reverse();
    }

    return items.filter((i) => i.visible);
  }

  _finalUpdate(options: ThemeValue): void {
    this._adjustBackgroundSettings(options);
    this._setBoundingRect(options.margin);
  }

  // The name is chosen to be opposite for `draw`
  erase(): this {
    const insideLegendGroup = this._insideLegendGroup;

    if (insideLegendGroup) {
      insideLegendGroup.dispose();
    }
    // @ts-expect-error erase() drops the drawn state
    this._insideLegendGroup = null;
    // @ts-expect-error erase() drops the drawn state
    this._markersGroup = null;
    // @ts-expect-error erase() drops the drawn state
    this._x1 = null;
    // @ts-expect-error erase() drops the drawn state
    this._x2 = null;
    // @ts-expect-error erase() drops the drawn state
    this._y2 = null;
    return this;
  }

  _locateElements(locationOptions: ThemeValue): void {
    this._moveInInitialValues();
    this._locateRowsColumns(locationOptions);
  }

  _moveInInitialValues(): void {
    if (this._title.hasText()) {
      this._title.shift(0, 0);
    }
    if (this._legendGroup) {
      this._legendGroup.move(0, 0);
    }
    if (this._background) {
      this._background.attr({
        x: 0, y: 0, width: 0, height: 0,
      });
    }
  }

  applySelected(id: number): this {
    applyMarkerState(id, this._markersId, this._items, 'selection');
    return this;
  }

  applyHover(id: number): this {
    applyMarkerState(id, this._markersId, this._items, 'hover');
    return this;
  }

  resetItem(id: number): this {
    applyMarkerState(id, this._markersId, this._items, 'normal');
    return this;
  }

  _createLabel(data: LegendDataItem, group: SvgElementInstance): SvgElementInstance {
    const labelFormatObject = this._getCustomizeObject(data);
    const options = this._options;
    const align = getAlign(options.itemTextPosition);
    const text = options.customizeText.call(labelFormatObject, labelFormatObject);
    const fontStyle = isDefined(data.textOpacity)
      ? { color: options.font.color, opacity: data.textOpacity }
      : {};

    return this._renderer.text(text, 0, 0)
      .css(patchFontOptions(fontStyle))
      .attr({ align, class: options.cssClass })
      .append(group);
  }

  _createHint(data: LegendDataItem, group: SvgElementInstance): void {
    const labelFormatObject = this._getCustomizeObject(data);
    const text = this._options.customizeHint.call(labelFormatObject, labelFormatObject);
    if (isDefined(text) && text !== '') {
      group.setTitle(text);
    }
  }

  _createBackground(): void {
    const isInside = this._options.position === INSIDE;
    const color = this._options.backgroundColor;
    const fill = color || (isInside ? this._options.containerBackgroundColor : NONE);

    if (this._options.border.visible || ((isInside || color) && color !== NONE)) {
      this._background = this._renderer.rect(0, 0, 0, 0)
        .attr({ fill, class: this._backgroundClass })
        .append(this._insideLegendGroup);
    }
  }

  _locateRowsColumns(options: ThemeValue): void {
    let iteration = 0;
    const layoutOptions = this._getItemsLayoutOptions();
    const countItems = this._items.length;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
    let lines: LegendLine[];

    do {
      lines = [];
      this._createLines(lines, layoutOptions);
      this._alignLines(lines, layoutOptions);
      iteration += 1;
    } while (
      checkLinesSize(lines, layoutOptions, countItems, options.margin)
      && iteration < countItems
    );

    this._applyItemPosition(lines, layoutOptions);
  }

  _createLines(lines: LegendLine[], layoutOptions: ItemsLayoutOptions): void {
    this._items.forEach((item, i) => {
      const tableLine = getLines(lines, layoutOptions, i);
      const labelBox: LegendLineItem = {
        width: item.labelBBox.width,
        height: item.labelBBox.height,
        element: item.label,
        bBox: item.labelBBox,
        pos: getPos(layoutOptions),
        itemIndex: i,
      };
      const markerBox: LegendLineItem = {
        width: item.markerBBox.width,
        height: item.markerBBox.height,
        element: item.marker,
        pos: {
          horizontal: CENTER,
          vertical: CENTER,
        },
        bBox: {
          width: item.markerBBox.width,
          height: item.markerBBox.height,
          x: item.markerBBox.x,
          y: item.markerBBox.y,
        },
        itemIndex: i,
      };
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let firstItem: LegendLineItem;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let secondItem: LegendLineItem;
      const offsetDirection = layoutOptions.markerOffset ? 'altOffset' : 'offset';

      if (layoutOptions.inverseLabelPosition) {
        firstItem = labelBox;
        secondItem = markerBox;
      } else {
        firstItem = markerBox;
        secondItem = labelBox;
      }

      firstItem[offsetDirection] = layoutOptions.labelOffset;
      tableLine.secondLine.push(firstItem);
      tableLine.firstLine.push(secondItem);
    });
  }

  _alignLines(lines: LegendLine[], layoutOptions: ItemsLayoutOptions): void {
    let measure = layoutOptions.altMeasure;
    lines.forEach((line) => setMaxInLine(line, measure));
    measure = layoutOptions.measure;
    if (layoutOptions.itemsAlignment) {
      if (layoutOptions.markerOffset) {
        for (let i = 0; i < lines.length;) {
          const pair = [lines[i], lines[i + 1]];
          i += 2;
          transpose(pair).forEach(processLine);
        }
      }
    } else {
      transpose(lines).forEach(processLine);
    }

    function processLine(line: (LegendLineItem | undefined)[]): void {
      setMaxInLine(line, measure);
    }
  }

  _applyItemPosition(lines: LegendLine[], layoutOptions: ItemsLayoutOptions): void {
    const position = { x: 0, y: 0 };
    const maxLineLength = getMaxLineLength(lines, layoutOptions);

    lines.forEach((line) => {
      const firstItem = line[0];
      const altOffset = firstItem.altOffset || layoutOptions.altSpacing;
      position[layoutOptions.direction] = getInitPositionForDirection(
        line,
        layoutOptions,
        maxLineLength,
      );

      line.forEach((item) => {
        const offset = item.offset || layoutOptions.spacing;
        const wrap = new WrapperLayoutElement(item.element, item.bBox);
        const itemBBoxOptions = {
          x: position.x,
          y: position.y,
          width: item.width,
          height: item.height,
        };
        const itemBBox = new WrapperLayoutElement(null, itemBBoxOptions);
        const itemLegend = this._items[item.itemIndex];

        wrap.position({
          of: itemBBox,
          my: item.pos,
          at: item.pos,
        });
        itemLegend.bBoxes.push(itemBBox);
        position[layoutOptions.direction] += item[layoutOptions.measure] + offset;
      });
      position[layoutOptions.altDirection] += firstItem[layoutOptions.altMeasure] + altOffset;
    });

    this._items.forEach((item) => {
      const itemBBox = calculateBBoxLabelAndMarker(
        item.bBoxes[0].getLayoutOptions(),
        item.bBoxes[1].getLayoutOptions(),
      );
      const horizontal = this._options.columnItemSpacing / 2;
      const vertical = this._options.rowItemSpacing / 2;
      item.tracker.left = itemBBox.left - horizontal;
      item.tracker.right = itemBBox.right + horizontal;
      item.tracker.top = itemBBox.top - vertical;
      item.tracker.bottom = itemBBox.bottom + vertical;
    });
  }

  _getItemsLayoutOptions(): ItemsLayoutOptions {
    const options = this._options;
    const { orientation } = options;
    const layoutOptions = {
      itemsAlignment: options.itemsAlignment,
      orientation: options.orientation,
    } as ItemsLayoutOptions;
    const width = this._size.width - (this._background ? 2 * options.paddingLeftRight : 0);
    const height = this._size.height - (this._background ? 2 * options.paddingTopBottom : 0);

    if (orientation === HORIZONTAL) {
      layoutOptions.length = width;
      layoutOptions.spacing = options.columnItemSpacing;
      layoutOptions.direction = 'x';
      layoutOptions.measure = WIDTH;
      layoutOptions.altMeasure = HEIGHT;
      layoutOptions.altDirection = 'y';
      layoutOptions.altSpacing = options.rowItemSpacing;
      layoutOptions.countItem = options.columnCount;
      layoutOptions.altCountItem = options.rowCount;
      layoutOptions.marginTextLabel = 4;
      layoutOptions.labelOffset = 7;
      if (options.itemTextPosition === BOTTOM || options.itemTextPosition === TOP) {
        layoutOptions.labelOffset = 4;
        layoutOptions.markerOffset = true;
      }
    } else {
      layoutOptions.length = height;
      layoutOptions.spacing = options.rowItemSpacing;
      layoutOptions.direction = 'y';
      layoutOptions.measure = HEIGHT;
      layoutOptions.altMeasure = WIDTH;
      layoutOptions.altDirection = 'x';
      layoutOptions.altSpacing = options.columnItemSpacing;
      layoutOptions.countItem = options.rowCount;
      layoutOptions.altCountItem = options.columnCount;
      layoutOptions.marginTextLabel = 7;
      layoutOptions.labelOffset = 4;
      if (options.itemTextPosition === RIGHT || options.itemTextPosition === LEFT) {
        layoutOptions.labelOffset = 7;
        layoutOptions.markerOffset = true;
      }
    }
    if (!layoutOptions.countItem) {
      if (layoutOptions.altCountItem) {
        layoutOptions.countItem = Math.ceil(this._items.length / layoutOptions.altCountItem);
      } else {
        layoutOptions.countItem = this._items.length;
      }
    }

    if (options.itemTextPosition === TOP || options.itemTextPosition === LEFT) {
      layoutOptions.inverseLabelPosition = true;
    }
    layoutOptions.itemTextPosition = options.itemTextPosition;
    layoutOptions.altCountItem = layoutOptions.altCountItem
      || Math.ceil(this._items.length / layoutOptions.countItem);

    return layoutOptions;
  }

  _adjustBackgroundSettings(locationOptions: ThemeValue): void {
    if (!this._background) return;
    const { border } = locationOptions;
    const legendBox = this._calculateTotalBox();
    const backgroundSettings: Record<string, ThemeValue> = {
      x: Math.round(legendBox.x - locationOptions.paddingLeftRight),
      y: Math.round(legendBox.y - locationOptions.paddingTopBottom),
      width: Math.round(legendBox.width) + 2 * locationOptions.paddingLeftRight,
      height: Math.round(legendBox.height),
      opacity: locationOptions.backgroundOpacity,
    };

    if (border.visible && border.width && border.color && border.color !== NONE) {
      backgroundSettings['stroke-width'] = border.width;
      backgroundSettings.stroke = border.color;
      backgroundSettings['stroke-opacity'] = border.opacity;
      backgroundSettings.dashStyle = border.dashStyle;
      backgroundSettings.rx = border.cornerRadius || 0;
      backgroundSettings.ry = border.cornerRadius || 0;
    }

    this._background.attr(backgroundSettings);
  }

  _setBoundingRect(margin: Bounds): void {
    if (!this._insideLegendGroup) {
      return;
    }

    const box = this._calculateTotalBox();

    box.height += margin.top + margin.bottom;
    box.widthWithoutMargins = box.width;
    box.width += margin.left + margin.right;
    box.x -= margin.left;
    box.y -= margin.top;

    this._boundingRect = box;
  }

  _calculateTotalBox(): LegendBoundingRect {
    const markerBox = this._markersGroup.getBBox();
    const titleBox = this._title.getCorrectedLayoutOptions();
    const box: LegendBoundingRect = this._insideLegendGroup.getBBox();

    const verticalPadding = this._background ? 2 * this._options.paddingTopBottom : 0;

    box.height = markerBox.height + titleBox.height + verticalPadding;
    if (titleBox.width > box.width) {
      box.width = titleBox.width;
    }

    return box;
  }

  getActionCallback(point: { index?: number }): (act: string) => void {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
    const that = this;
    if (that._options.visible) {
      return function (act) {
        that[act](point.index);
      };
    }
    return noop;
  }

  getLayoutOptions(): LegendBoundingRect | null {
    const options = this._options;
    const boundingRect: LegendBoundingRect = this._insideLegendGroup ? this._boundingRect : {
      width: 0,
      height: 0,
      x: 0,
      y: 0,
    };

    if (options) {
      boundingRect.verticalAlignment = options.verticalAlignment;
      boundingRect.horizontalAlignment = options.horizontalAlignment;
      if (options.orientation === HORIZONTAL) {
        boundingRect.cutLayoutSide = options.verticalAlignment;
        boundingRect.cutSide = 'vertical';
      } else if (options.horizontalAlignment === CENTER) {
        boundingRect.cutLayoutSide = options.verticalAlignment;
        boundingRect.cutSide = 'vertical';
      } else {
        boundingRect.cutLayoutSide = options.horizontalAlignment;
        boundingRect.cutSide = 'horizontal';
      }
      boundingRect.position = {
        horizontal: options.horizontalAlignment,
        vertical: options.verticalAlignment,
      };
      return boundingRect;
    }
    return null;
  }

  shift(x: number, y: number): this {
    let box = {} as BBox;

    if (this._insideLegendGroup) {
      this._insideLegendGroup.attr({
        translateX: x - this._boundingRect.x,
        translateY: y - this._boundingRect.y,
      });
    }

    if (this._title) {
      this._shiftTitle(this._boundingRect.widthWithoutMargins);
    }
    if (this._markersGroup) {
      this._shiftMarkers();
    }

    if (this._insideLegendGroup) box = this._legendGroup.getBBox();
    this._x1 = box.x;
    this._y1 = box.y;
    this._x2 = box.x + box.width;
    this._y2 = box.y + box.height;
    return this;
  }

  _shiftTitle(boxWidth: number | undefined): void {
    const title = this._title;
    const titleBox = title.getCorrectedLayoutOptions();
    if (!titleBox || !title.hasText()) {
      return;
    }

    const width = boxWidth === undefined
      ? titleBox.width
      : boxWidth - (this._background ? 2 * this._options.paddingLeftRight : 0);
    const titleOptions = title.getOptions();
    let titleY = titleBox.y + titleOptions.margin.top;
    let titleX = 0;

    if (titleOptions.verticalAlignment === BOTTOM && this._markersGroup) {
      titleY += this._markersGroup.getBBox().height;
    }

    if (titleOptions.horizontalAlignment === RIGHT) {
      titleX = width - titleBox.width;
    } else if (titleOptions.horizontalAlignment === CENTER) {
      titleX = (width - titleBox.width) / 2;
    }
    title.shift(titleX, titleY);
  }

  _shiftMarkers(): void {
    const titleBox = this._title.getLayoutOptions();
    const markerBox = this._markersGroup.getBBox();
    const titleOptions = this._title.getOptions() || {};
    let center = 0;
    let y = 0;

    if (titleBox.width > markerBox.width && this._options.horizontalAlignment === CENTER) {
      center = titleBox.width / 2 - markerBox.width / 2;
    }

    if (titleOptions.verticalAlignment === TOP) {
      y = titleBox.height;
    }

    if (center !== 0 || y !== 0) {
      this._markersGroup.attr({ translateX: center, translateY: y });

      this._items.forEach((item) => {
        item.tracker.left += center;
        item.tracker.right += center;
        item.tracker.top += y;
        item.tracker.bottom += y;
      });
    }
  }

  getPosition(): string {
    return this._options.position;
  }

  coordsIn(x: number, y: number): boolean {
    return x >= this._x1 && x <= this._x2 && y >= this._y1 && y <= this._y2;
  }

  getItemByCoord(x: number, y: number): LegendItemTracker | null {
    let localX = x;
    let localY = y;
    const items = this._items;
    const legendGroup = this._insideLegendGroup;
    localX -= legendGroup.attr('translateX');
    localY -= legendGroup.attr('translateY');

    for (const item of items) {
      if (inRect(item.tracker, localX, localY)) {
        return item.tracker;
      }
    }
    return null;
  }

  dispose(): this {
    if (this._title) {
      this._title.dispose();
    }
    // @ts-expect-error dispose() drops the references
    this._legendGroup = null;
    // @ts-expect-error dispose() drops the references
    this._insideLegendGroup = null;
    // @ts-expect-error dispose() drops the references
    this._title = null;
    // @ts-expect-error dispose() drops the references
    this._renderer = null;
    // @ts-expect-error dispose() drops the references
    this._options = null;
    // @ts-expect-error dispose() drops the references
    this._data = null;
    // @ts-expect-error dispose() drops the references
    this._items = null;

    return this;
  }

  // BaseWidget_layout_implementation
  layoutOptions(): LayoutTargetOptions | null {
    if (!this.isVisible()) {
      return null;
    }
    const pos = this.getLayoutOptions() as LegendBoundingRect;
    return {
      horizontalAlignment: this._options.horizontalAlignment,
      verticalAlignment: this._options.verticalAlignment,
      side: pos.cutSide,
      priority: 1,
      position: this.getPosition(),
    };
  }

  measure(size: number[]): number[] {
    if (this._updated || !this._insideLegendGroup) {
      this.draw(size[0], size[1]);
      this._updated = false;
    } else {
      this._items.forEach((item) => {
        item.bBoxes = [];
      });
      this._updateElementsPosition(size[0], size[1]);
    }
    const rect = this.getLayoutOptions() as LegendBoundingRect;
    return [rect.width, rect.height];
  }

  move(rect: number[]): void {
    this.shift(rect[0], rect[1]);
  }

  freeSpace(): void {
    this._options._incidentOccurred('W2104');
    this.erase();
  }
  // BaseWidget_layout_implementation
};

type LegendHost = BaseWidgetInstance & {
  _items: ThemeValue[];
  _applyLegendItemStyle: (id: number, state: string) => void;
  _createLegendItems: () => void;
  _getLegendData: () => LegendDataItem[];
};

export const plugin = {
  name: 'legend',
  init(this: LegendHost): void {
    const group = this._renderer.g()
      .attr({
        class: `${this._rootClassPrefix}-legend`,
      })
      .enableLinks()
      .append(this._renderer.root);

    this._legend = new Legend({
      renderer: this._renderer,
      group,
      widget: this,
      itemGroupClass: `${this._rootClassPrefix}-item`,
      titleGroupClass: `${this._rootClassPrefix}-title`,
      textField: 'text',
      getFormatObject(data): { item: ThemeValue; text?: string } {
        return {
          item: data.item,
          text: data.text,
        };
      },
    });

    this._layout.add(this._legend);
  },
  extenders: {
    _applyTilesAppearance(this: LegendHost): void {
      this._items.forEach((item) => {
        this._applyLegendItemStyle(item.id, item.getState());
      });
    },
    _buildNodes(this: LegendHost): void {
      this._createLegendItems();
    },
  },
  members: {
    _applyLegendItemStyle(this: LegendHost, id: number, state: string): void {
      const legend = this._legend;
      switch (state) {
        case 'hover':
          legend.applyHover(id);
          break;
        case 'selection':
          legend.applySelected(id);
          break;
        default:
          legend.resetItem(id);
          break;
      }
    },

    _createLegendItems(this: LegendHost): void {
      if (this._legend.update(this._getLegendData(), this._getOption('legend'), this._themeManager.theme('legend').title)) {
        this._requestChange(['LAYOUT']);
      }
    },
  },
  dispose(this: LegendHost): void {
    this._legend.dispose();
  },
  customize(constructor: ThemeValue): void {
    constructor.prototype._proxyData.push(function (this: LegendHost, x: number, y: number) {
      if (this._legend.coordsIn(x, y)) {
        const item = this._legend.getItemByCoord(x, y);
        if (item) {
          return {
            id: item.id,
            type: 'legend',
          };
        }
      }

      return undefined;
    });

    constructor.addChange({
      code: 'LEGEND',
      handler(this: LegendHost): void {
        this._createLegendItems();
      },
      isThemeDependent: true,
      option: 'legend',
      isOptionChange: true,
    });
  },
};

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function _setLegend(value: typeof Legend): void {
  Legend = value;
}

const originalGetMarkerCreator = getMarkerCreator;
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function _DEBUG_stubMarkerCreator(callback: MarkerCreator): void {
  getMarkerCreator = function (): MarkerCreator {
    return callback;
  };
}
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function _DEBUG_restoreMarkerCreator(): void {
  getMarkerCreator = originalGetMarkerCreator;
}
/// #ENDDEBUG
