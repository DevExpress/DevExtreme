/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import type { SeriesLabel, SeriesPoint as SeriesPointOptions } from '@js/common/charts';
import type {
  chartPointAggregationInfoObject,
  dxChartSeriesTypesCommonSeries,
  dxChartSeriesTypesCommonSeriesAggregation,
  Properties as ChartProperties,
} from '@js/viz/chart';
import { applyDataTypePreset } from '@ts/core/global_format_config';
import { noop as _noop } from '@ts/core/utils/common';
import { paintedColor } from '@ts/core/utils/css_variables';
import { extend as _extend } from '@ts/core/utils/extend';
import { each as _each } from '@ts/core/utils/iterator';
import { isDefined as _isDefined, isEmptyObject as _isEmptyObject, isFunction } from '@ts/core/utils/type';
import type { AxisInstance } from '@ts/viz/axes/base_axis';
import type { PolarAxis } from '@ts/viz/axes/polar_axes';
import consts from '@ts/viz/components/consts';
import type { SeriesDataTypes } from '@ts/viz/components/data_validator';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { EventTrigger, IncidentOccurred } from '@ts/viz/core/base_widget.utils';
import type {
  RendererInstance, SvgAttributes, SvgElementInstance,
} from '@ts/viz/core/renderers/renderer';
import type { Canvas, Coords } from '@ts/viz/core/types';
import type { MarginOptions } from '@ts/viz/core/utils';
import { normalizeEnum as _normalizeEnum } from '@ts/viz/core/utils';
import type { SparklineAxis } from '@ts/viz/sparklines/base_sparkline';
import type { RangeData, RangeInstance } from '@ts/viz/translators/range';
import type { Translator1DInstance } from '@ts/viz/translators/translator1d';

import * as areaSeries from './area_series';
import * as barSeries from './bar_series';
import { chart as bubbleSeriesChart } from './bubble_series';
import * as financialSeries from './financial_series';
import type { SeriesRangeData, ValuesInViewport } from './helpers/range_data_calculator';
import rangeCalculator from './helpers/range_data_calculator';
import * as lineSeries from './line_series';
import * as pieSeries from './pie_series';
import type {
  FinancialPointOptions,
  FinancialPointStyles,
  MarkersGroup,
  PieCorrection,
  PiePoint,
  PieRadii,
  PointData,
  PointGroups,
  PointInstance,
  PointOptions,
  PointStyle,
  PointStyleName,
  PointStyles,
} from './points/base_point';
import { Point } from './points/base_point';
import { chart as rangeSeriesChart } from './range_series';
import * as scatterSeries from './scatter_series';
import * as stackedSeries from './stacked_series';

type SeriesPoint = PointInstance;

export type SeriesInstance = InstanceType<typeof Series>;

type AxisGetters = 'getArgumentAxis' | 'getValueAxis';

type Override<T, U> = Omit<T, keyof U> & U;

type SeriesAxis = AxisInstance | SparklineAxis;

type AxisAggregationInfo = ReturnType<AxisInstance['getAggregationInfo']>;

export type ChartSeries = Omit<SeriesInstance, AxisGetters> & {
  getArgumentAxis: () => AxisInstance;
  getValueAxis: () => AxisInstance;
};

export type PolarSeries = Omit<SeriesInstance, AxisGetters> & {
  getArgumentAxis: () => PolarAxis;
  getValueAxis: () => PolarAxis;
};

export type FinancialSeries = Override<ChartSeries, {
  _createPointStyles: (pointOptions: SeriesPointOptions) => FinancialPointStyles;
  _getPointOptions: () => FinancialPointOptions;
  _predefinedPointOptions?: FinancialPointOptions;
  _getDefaultStyle: (options: ThemeValue) => PointStyles;
  _getReductionStyle: (options: ThemeValue) => PointStyles;
}>;

export type PieRangeData = Pick<SeriesRangeData, 'val'>;

export type PieSeries = Override<SeriesInstance, {
  getArgumentAxis: () => null;
  getValueAxis: () => PieValueAxis;
  _points: PiePoint[];
  getPointsByArg: (arg: ThemeValue, skipPointsCreation?: boolean) => PiePoint[];
  _rangeData: PieRangeData;
  _pointsCount: number;
  labelSpace: number;
  innerRadius: number;
  _getArrangeMinShownValue: (points: PiePoint[], total: number) => number;
  _applyArrangeCorrection: (
    points: PiePoint[],
    minShownValue: number | undefined,
    total: number,
  ) => void;
  _removePoint: (point: PiePoint) => void;
  setVisibleArea: (canvas: Canvas) => void;
  adjustLabels: (moveLabelsFromCenter?: boolean) => boolean | undefined;
  getPoints: () => PiePoint[];
  getPointsByKeys: (arg: ThemeValue, argumentIndex?: number) => PiePoint[];
  getVisiblePoints: () => PiePoint[];
  arrangePoints: () => void;
  correctRadius: (correction: PieRadii) => void;
  drawLabelsWOPoints: () => boolean;
  getPointsCount: () => number;
  setMaxPointsCount: (count: number) => void;
}>;

export type WidgetSeries = SeriesInstance | PieSeries;

export interface PieValueAxis {
  name?: undefined;
  getTranslator: () => Translator1DInstance;
  setBusinessRange: (range: RangeInstance) => void;
}

export interface SeriesHoles {
  left: Record<string, number>;
  right: Record<string, number>;
}

export interface VisibleArea {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export type LegendCallback = (item?: ThemeValue) => void;

type ValueChecker = (value?: ThemeValue) => boolean;

export interface SeriesOptions {
  [key: string]: ThemeValue;
  type: string;
  widgetType: string;
  name: string;
  visible: boolean;
  rotated?: boolean;
  closed?: boolean;
  tagField?: string;
  aggregation?: SeriesAggregationOptions;
  label: SeriesLabel;
  point: SeriesPointOptions;
  valueErrorBar: NonNullable<dxChartSeriesTypesCommonSeries['valueErrorBar']>;
  argumentField?: string;
  valueField?: string;
  border: NonNullable<dxChartSeriesTypesCommonSeries['border']>;
  rangeValue1Field?: string;
  sizeField?: string;
  openValueField?: string;
  highValueField?: string;
  lowValueField?: string;
  closeValueField?: string;
  axis?: string;
  reduction: NonNullable<dxChartSeriesTypesCommonSeries['reduction']>;
  rangeValue2Field?: string;
  hoverStyle: ThemeStyleOptions<dxChartSeriesTypesCommonSeries['hoverStyle']>;
  selectionStyle: ThemeStyleOptions<dxChartSeriesTypesCommonSeries['selectionStyle']>;
  spiderWidget?: boolean;
  opacity?: number;
  barOverlapGroup?: string;
}

export type SeriesModes = Pick<ChartProperties, 'seriesSelectionMode' | 'pointSelectionMode'>;

type ThemeStyleOptions<T extends { border?: unknown } | undefined> = NonNullable<T> & {
  border: NonNullable<NonNullable<T>['border']>;
};

type SeriesAggregationOptions = Omit<dxChartSeriesTypesCommonSeriesAggregation, 'calculate'> & {
  calculate?: AggregationMethod;
};

type AggregatingSeries = Override<ChartSeries, {
  getOptions: () => SeriesOptions & { aggregation: SeriesAggregationOptions };
}>;

export interface SeriesEventTarget {
  argument?: ThemeValue;
  argumentIndex?: number;
  fullState?: number;
  series?: SeriesInstance | null;
  getOptions: () => { [key: string]: ThemeValue; hoverMode?: string; selectionMode?: string };
}

export interface PolarPairParams {
  argument?: ThemeValue;
  angle?: number;
  radius?: number;
}

export interface SeriesEvent {
  action: string;
  target: SeriesEventTarget;
  notifyLegend?: boolean;
}

export interface SeriesSettings {
  renderer: RendererInstance;
  seriesGroup?: SvgElementInstance;
  labelsGroup?: SvgElementInstance;
  eventTrigger?: EventTrigger;
  eventPipe?: (data: SeriesEvent) => void;
  incidentOccurred: IncidentOccurred;
  commonSeriesModes?: SeriesModes;
  valueAxis?: SeriesAxis | PieValueAxis;
  argumentAxis?: SeriesAxis | null;
}

interface SeriesLegendStyles {
  normal: SvgAttributes;
  hover: SvgAttributes;
  selection: SvgAttributes;
}

export interface SeriesStyles {
  labelColor: string;
  normal: SvgAttributes;
  hover: SvgAttributes;
  selection: SvgAttributes;
  legendStyles: SeriesLegendStyles;
}

export interface SeriesElement {
  line?: SvgElementInstance | null;
  area?: SvgElementInstance;
  bottomLine?: SvgElementInstance | null;
}

export interface LineElement extends SeriesElement {
  line: SvgElementInstance;
}

export interface AreaElement extends SeriesElement {
  area: SvgElementInstance;
}

export type AreaPoint = Coords & { defaultCoords?: boolean };

export type BezierPoint = Coords & { angle?: number };

export interface SeriesSegment<TPoint extends Coords = SeriesPoint> {
  line: TPoint[];
  area?: AreaPoint[];
  bottomLine?: Coords[];
  singlePointSegment?: boolean;
}

export interface AreaSegment<TPoint extends Coords = SeriesPoint> extends SeriesSegment<TPoint> {
  area: AreaPoint[];
}

export type AggregationInfo = chartPointAggregationInfoObject
& Required<Pick<chartPointAggregationInfoObject, 'data'>>;

export type AggregationMethod = (
  aggregationInfo: AggregationInfo,
  series: ChartSeries,
) => ThemeValue;

export type AnimatePointsFunction = (drawnPoints: SeriesPoint[], complete: () => void) => void;

export interface DrawPointOptions {
  point: SeriesPoint;
  groups: PointGroups;
  hasAnimation?: boolean;
  firstDrawing?: boolean;
}

const seriesNS: Record<string, ThemeValue> = {};
const { states } = consts;

const DISCRETE = 'discrete';
const SELECTED_STATE = states.selectedMark;
const HOVER_STATE = states.hoverMark;
const HOVER = states.hover;
const NORMAL = states.normal;
const SELECTION = states.selection;
const APPLY_SELECTED = states.applySelected;
const APPLY_HOVER = states.applyHover;
const RESET_ITEM = states.resetItem;
const NONE_MODE = 'none';
const INCLUDE_POINTS = 'includepoints';
const NEAREST_POINT = 'nearestpoint';
const SERIES_SELECTION_CHANGED = 'seriesSelectionChanged';
const POINT_SELECTION_CHANGED = 'pointSelectionChanged';
const SERIES_HOVER_CHANGED = 'seriesHoverChanged';
const POINT_HOVER_CHANGED = 'pointHoverChanged';
const ALL_SERIES_POINTS = 'allseriespoints';
const ALL_ARGUMENT_POINTS = 'allargumentpoints';
const POINT_HOVER = 'pointHover';
const CLEAR_POINT_HOVER = 'clearPointHover';
const SERIES_SELECT = 'seriesSelect';
const POINT_SELECT = 'pointSelect';
const POINT_DESELECT = 'pointDeselect';
const getEmptyBusinessRange = function (): SeriesRangeData {
  return { arg: {}, val: {} };
};

function triggerEvent(
  element: SvgElementInstance | undefined,
  event: string,
  point?: SeriesPoint,
): void {
  if (element) {
    element.trigger(event, point);
  }
}
seriesNS.mixins = {
  chart: {},
  pie: {},
  polar: {},
};
seriesNS.mixins.chart.scatter = scatterSeries.chart;
seriesNS.mixins.polar.scatter = scatterSeries.polar;
_extend(seriesNS.mixins.pie, pieSeries);
_extend(
  seriesNS.mixins.chart,
  lineSeries.chart,
  areaSeries.chart,
  barSeries.chart,
  rangeSeriesChart,
  bubbleSeriesChart,
  financialSeries,
  stackedSeries.chart,
);
_extend(
  seriesNS.mixins.polar,
  lineSeries.polar,
  areaSeries.polar,
  barSeries.polar,
  stackedSeries.polar,
);

function includePointsMode(mode: unknown): boolean {
  const normalizedMode = _normalizeEnum(mode);

  return normalizedMode === INCLUDE_POINTS || normalizedMode === ALL_SERIES_POINTS;
}

function getLabelOptions(labelOptions: ThemeValue, defaultColor: string | undefined): ThemeValue {
  const opt = labelOptions || {};
  const labelFont = _extend({}, opt.font) || {};
  const labelBorder = opt.border || {};
  const labelConnector = opt.connector || {};
  const backgroundAttr = {
    fill: opt.backgroundColor || defaultColor,
    'stroke-width': labelBorder.visible ? labelBorder.width || 0 : 0,
    stroke: labelBorder.visible && labelBorder.width ? labelBorder.color : 'none',
    dashStyle: labelBorder.dashStyle,
  };
  const connectorAttr = {
    stroke: labelConnector.visible && labelConnector.width ? labelConnector.color || defaultColor : 'none',
    'stroke-width': labelConnector.visible ? labelConnector.width || 0 : 0,
  };

  labelFont.color = opt.backgroundColor === 'none' && _normalizeEnum(labelFont.color) === '#ffffff' && opt.position !== 'inside' ? defaultColor : labelFont.color;

  return {
    alignment: opt.alignment,
    format: opt.format,
    argumentFormat: opt.argumentFormat,
    customizeText: isFunction(opt.customizeText) ? opt.customizeText : undefined,
    attributes: { font: labelFont },
    visible: labelFont.size !== 0 ? opt.visible : false,
    showForZeroValues: opt.showForZeroValues,
    horizontalOffset: opt.horizontalOffset,
    verticalOffset: opt.verticalOffset,
    radialOffset: opt.radialOffset,
    background: backgroundAttr,
    position: opt.position,
    connector: connectorAttr,
    rotationAngle: opt.rotationAngle,
    wordWrap: opt.wordWrap,
    textOverflow: opt.textOverflow,
    cssClass: opt.cssClass,
    displayFormat: opt.displayFormat,
  };
}

function setPointHoverState(point: SeriesPoint, legendCallback: LegendCallback): void {
  // eslint-disable-next-line no-bitwise -- the value is a bit mask
  point.fullState |= HOVER_STATE;
  point.applyView(legendCallback);
}

function releasePointHoverState(point: SeriesPoint, legendCallback: LegendCallback): void {
  // eslint-disable-next-line no-bitwise -- the value is a bit mask
  point.fullState &= ~HOVER_STATE;
  point.applyView(legendCallback);
  point.releaseHoverState();
}

function setPointSelectedState(point: SeriesPoint, legendCallback: LegendCallback): void {
  // eslint-disable-next-line no-bitwise -- the value is a bit mask
  point.fullState |= SELECTED_STATE;
  point.applyView(legendCallback);
}

function releasePointSelectedState(point: SeriesPoint, legendCallback: LegendCallback): void {
  // eslint-disable-next-line no-bitwise -- the value is a bit mask
  point.fullState &= ~SELECTED_STATE;
  point.applyView(legendCallback);
}

function mergePointOptionsCore(
  base: SeriesPointOptions | undefined,
  extra: SeriesPointOptions | undefined,
): SeriesPointOptions {
  const options = _extend({}, base, extra);
  options.border = _extend({}, base && base.border, extra && extra.border);
  return options;
}

function mergePointOptions(
  base: SeriesPointOptions,
  extra: SeriesPointOptions,
): SeriesPointOptions {
  const options = mergePointOptionsCore(base, extra);
  options.image = _extend(true, {}, base.image, extra.image);
  options.selectionStyle = mergePointOptionsCore(base.selectionStyle, extra.selectionStyle);
  options.hoverStyle = mergePointOptionsCore(base.hoverStyle, extra.hoverStyle);
  return options;
}

function getData(pointData: PointData): ThemeValue {
  return pointData.data;
}

function getValueChecker(
  axisType: SeriesDataTypes['valueAxisType'],
  axis: SeriesAxis | PieValueAxis | null,
): ValueChecker {
  if (
    !axis
    || axisType !== 'logarithmic'
    || (axis as AxisInstance).getOptions().allowNegatives !== false
  ) {
    return () => true;
  }
  return (value) => value > 0;
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let Series = class Series {
  declare fullState: number;

  declare index: number;

  declare _extGroups: SeriesSettings;

  declare _renderer: RendererInstance;

  declare _group: SvgElementInstance;

  declare _eventTrigger: EventTrigger;

  declare _eventPipe: (data: SeriesEvent) => void;

  declare _incidentOccurred: IncidentOccurred;

  declare _legendCallback: LegendCallback;

  declare type: string;

  declare isUpdated: boolean;

  declare _firstDrawing: boolean;

  declare _options: SeriesOptions;

  declare _pointOptions: PointOptions | null;

  declare _predefinedPointOptions?: PointOptions;

  declare name: string;

  declare pane: string;

  declare tag: ThemeValue;

  declare _seriesModes: SeriesModes;

  declare _valueAxis: SeriesAxis | PieValueAxis;

  declare axis: string | undefined;

  declare _argumentAxis: SeriesAxis | null;

  declare _stackName: string | null;

  declare level?: string;

  declare _visible: boolean;

  declare stack?: string;

  declare barOverlapGroup?: string;

  declare _processEmptyValue: (value: ThemeValue) => ThemeValue;

  declare argumentType: SeriesDataTypes['argumentType'];

  declare valueType: SeriesDataTypes['valueType'];

  declare argumentAxisType: SeriesDataTypes['argumentAxisType'];

  declare valueAxisType: SeriesDataTypes['valueAxisType'];

  declare showZero: SeriesDataTypes['showZero'];

  declare _canRenderCompleteHandle?: boolean;

  declare _data: PointData[];

  declare _useAllAggregatedPoints: boolean | undefined;

  declare pointsByArgument: Record<string, SeriesPoint[]>;

  declare _points: SeriesPoint[];

  declare _drawnPoints: SeriesPoint[];

  declare _segments: SeriesSegment[];

  declare _graphics: SeriesElement[];

  declare _trackers?: SvgElementInstance[] | null;

  declare _markersGroup: MarkersGroup;

  declare _errorBarGroup?: SvgElementInstance;

  declare _labelsGroup: SvgElementInstance;

  declare _elementsGroup: SvgElementInstance;

  declare _bordersGroup?: SvgElementInstance | null;

  declare _trackersGroup?: SvgElementInstance | null;

  declare _isAllPointsTranslated: boolean;

  declare _resetApplyingAnimation: boolean;

  declare lastSelectionMode: string;

  declare lastHoverMode: string;

  declare _nearestPoint: SeriesPoint | null;

  declare _paneClipRectID: string | null | undefined;

  declare _widePaneClipRectID: string | null | undefined;

  declare _forceClipping: boolean;

  declare _clipLabels: boolean;

  declare _styles: SeriesStyles;

  declare _rangeData: SeriesRangeData;

  declare _prevSeries?: SeriesInstance;

  declare holes: SeriesHoles;

  declare _segmentByArg?: Record<string, (Coords & { argument: ThemeValue })[]>;

  declare _visibleArea: VisibleArea;

  declare autoHidePointMarkers?: boolean;

  declare _aggregators: Record<string, AggregationMethod>;

  declare _defaultAggregator: string;

  declare _defaultDuration: number;

  declare _defaultTrackerWidth: number;

  declare _parseStyle: (
    options: ThemeValue,
    defaultColor: string,
    defaultBorderColor?: string,
  ) => SvgAttributes;

  declare _parsePointStyle: (
    style: ThemeValue,
    defaultColor: string,
    defaultBorderColor: string,
    defaultSize?: number,
  ) => PointStyle;

  declare _getCreatingPointOptions: (data?: PointData, dataIndex?: number) => PointOptions;

  declare _getPointOptions: (data?: PointData, dataIndex?: number) => PointOptions;

  declare _updateOptions: (options: SeriesOptions) => void;

  declare _createGroups: () => void;

  declare _createGroup: (
    groupName: string,
    parent: object,
    target?: SvgElementInstance,
    settings?: SvgAttributes,
  ) => void;

  declare _getPointDataSelector: () => (data: ThemeValue, options?: SeriesOptions) => PointData;

  declare _endUpdateData: () => void;

  declare _calculateErrorBars: (data: PointData[]) => void;

  declare _checkData: (
    data: PointData,
    skippedFields?: Record<string, number>,
    fieldsToCheck?: Record<string, string>,
  ) => boolean;

  declare _removeElement: (element: SeriesElement) => void;

  declare _drawPoint: (options: DrawPointOptions) => void;

  declare _drawSegment: (
    points: SeriesPoint[],
    animationEnabled: boolean,
    segmentCount: number,
    lastSegment: boolean | undefined,
  ) => void;

  declare _animate: (firstDrawing?: boolean) => void;

  declare _animateComplete: () => void;

  declare _appendInGroup: () => void;

  declare _setGroupsSettings: (animationEnabled: boolean, firstDrawing: boolean) => void;

  declare _setMarkerGroupSettings: () => void;

  declare _createErrorBarGroup: (animationEnabled: boolean) => void;

  declare _applyStyle: (style: SvgAttributes) => void;

  declare _applyVisibleArea: () => void;

  declare _applyElementsClipRect: (settings: SvgAttributes) => void;

  declare _applyMarkerClipRect: (settings: SvgAttributes) => void;

  declare _applyClearingSettings: (settings: SvgAttributes) => void;

  declare _getRangeData: () => SeriesRangeData;

  declare _getOptionsForPoint: () => SeriesPointOptions;

  declare _createPointStyles: (
    pointOptions: SeriesPointOptions,
    data?: PointData,
    point?: SeriesPoint,
  ) => PointStyles;

  declare _patchMarginOptions: (options: MarginOptions) => MarginOptions;

  declare getVisibleArea: () => VisibleArea;

  declare _createLegendState: (styleOptions: ThemeValue, defaultColor: string) => SvgAttributes;

  declare getValueFields: () => string[];

  declare getSizeField: () => string;

  declare getArgumentField: () => string;

  declare autoHidePointMarkersEnabled: () => boolean;

  declare usePointsToDefineAutoHiding: () => boolean;

  declare _updatePointsVisibility: () => void;

  declare correctPosition: (correction: PieCorrection, canvas: Canvas) => void;

  declare drawTrackers: () => void;

  declare getNeighborPoint: (x: number, y: number) => SeriesPoint | null | undefined;

  declare areErrorBarsVisible: () => boolean | undefined;

  declare _errorBarsEnabled: () => boolean;

  declare _getColorId: (options: SeriesOptions) => string | undefined;

  declare _getIntervalCenter: (intervalStart: ThemeValue, intervalEnd: ThemeValue) => ThemeValue;

  declare getArgumentRangeInitialValue: () => { min: ThemeValue; max: ThemeValue } | undefined;

  declare getValueRangeInitialValue: () => ThemeValue;

  declare getSeriesPairCoord: (
    coord: number | PolarPairParams,
    isArgument: boolean,
  ) => number | Coords | null | undefined;

  declare getPointCenterByArg: (arg: ThemeValue) => Coords | undefined;

  declare checkSeriesViewportCoord: (axis: AxisInstance, coord: number) => number | boolean;

  declare _trackersTranslator?: (SeriesPoint | SeriesPoint[])[];

  declare _getNearestPoints: (
    point: SeriesPoint,
    nextPoint: SeriesPoint,
    bezierPoints?: SeriesPoint[],
  ) => SeriesPoint[];

  declare _getBezierPoints: () => SeriesPoint[];

  declare _getNearestPointsByCoord: (coord: number, isArgument: boolean) => SeriesPoint[][];

  declare _checkAxisVisibleAreaCoord: (isArgument: boolean, coord: ThemeValue) => boolean;

  declare groupPointsByCoords: (rotated: boolean | undefined) => (SeriesPoint | SeriesPoint[])[];

  declare _drawTrackerElement: (segment: SeriesSegment) => SvgElementInstance;

  declare _applyGroupSettings: (
    style: SvgAttributes,
    settings: SvgAttributes,
    group: SvgElementInstance,
  ) => void;

  declare _areBordersVisible: () => boolean | undefined;

  declare _getAffineCoordOptions: () => SvgAttributes;

  declare _animatePoints: (
    firstDrawing: boolean | undefined,
    complete: () => void,
    animateFunc: AnimatePointsFunction,
  ) => void;

  declare _getMainColor: (data?: PointData, point?: SeriesPoint) => ThemeValue;

  declare _parseLineOptions: (options: ThemeValue, defaultColor: string) => SvgAttributes;

  declare _createMainElement: (points: Coords[], settings?: SvgAttributes) => SvgElementInstance;

  declare _processSinglePointsAreaSegment: (
    points: SeriesPoint[],
    rotated?: boolean,
  ) => SeriesPoint[];

  declare _areaPointsToSplineAreaPoints: (areaPoints: AreaPoint[]) => void;

  declare _createBorderElement: (points: Coords[], settings: SvgAttributes) => SvgElementInstance;

  declare _drawElement: (
    segment: SeriesSegment<Coords>,
    group: SvgElementInstance,
  ) => SeriesElement;

  declare _updateElement: (
    element: SeriesElement,
    segment: SeriesSegment<Coords>,
    animate?: boolean,
    animationComplete?: () => void,
  ) => void;

  declare _prepareSegment: (
    points: SeriesPoint[],
    rotated?: boolean,
    lastSegment?: boolean,
  ) => SeriesSegment;

  declare _getDefaultSegment: (segment: SeriesSegment) => SeriesSegment<Coords>;

  declare _sortPoints: (points: SeriesPoint[], rotated?: boolean) => SeriesPoint[];

  declare _getTrackerSettings: (segment?: SeriesSegment) => SvgAttributes;

  declare _getMainPointsFromSegment: (segment: SeriesSegment) => Coords[];

  declare _calculateStepLinePoints: (points: SeriesPoint[]) => SeriesPoint[];

  declare _calculateBezierPoints: <TPoint extends BezierPoint>(
    src: TPoint[],
    rotated?: boolean,
  ) => TPoint[];

  declare _closeSegment: (points: SeriesPoint[]) => void;

  declare _modifyReflectedPoint: (
    point: SeriesPoint,
    lastPoint: SeriesPoint,
  ) => SeriesPoint | undefined;

  declare _getTangentPoints: (
    point: SeriesPoint,
    prevPoint: SeriesPoint,
    centerPoint: Coords,
    isLastSegment: boolean,
  ) => SeriesPoint[];

  declare _getRemainingAngle: (angle: number) => number;

  declare getNeighborPoints: (
    param: number | undefined,
    paramName: 'angle' | 'radius',
  ) => SeriesPoint[];

  declare _updateTrackerElement: (segment: SeriesSegment, element: SvgElementInstance) => void;

  constructor(settings: SeriesSettings, options: ThemeValue) {
    this.fullState = 0;
    this._extGroups = settings;
    this._renderer = settings.renderer;
    this._group = settings.renderer.g().attr({ class: 'dxc-series' });
    // @ts-expect-error the range selector series get no events and are never interactive
    this._eventTrigger = settings.eventTrigger;
    // @ts-expect-error the range selector series get no events and are never interactive
    this._eventPipe = settings.eventPipe;
    this._incidentOccurred = settings.incidentOccurred;

    this._legendCallback = _noop;
    this.updateOptions(options, settings);
  }

  getLegendStyles(): SeriesLegendStyles {
    return this._styles.legendStyles;
  }

  _createStyles(options: SeriesOptions): void {
    const { mainSeriesColor } = options;
    const colorId = this._getColorId(options);
    const hoverStyle = options.hoverStyle || {};
    const selectionStyle = options.selectionStyle || {};

    if (colorId) {
      this._turnOffHatching(hoverStyle, selectionStyle);
    }

    this._styles = {
      labelColor: mainSeriesColor,
      normal: this._parseStyle(options, mainSeriesColor, mainSeriesColor),
      hover: this._parseStyle(hoverStyle, colorId || mainSeriesColor, mainSeriesColor),
      selection: this._parseStyle(selectionStyle, colorId || mainSeriesColor, mainSeriesColor),
      legendStyles: {
        normal: this._createLegendState(options, colorId || mainSeriesColor),
        hover: this._createLegendState(hoverStyle, colorId || mainSeriesColor),
        selection: this._createLegendState(selectionStyle, colorId || mainSeriesColor),
      },
    };
  }

  setClippingParams(
    baseId: string | null | undefined,
    wideId: string | null | undefined,
    forceClipping: boolean,
    clipLabels = true,
  ): void {
    this._paneClipRectID = baseId;
    this._widePaneClipRectID = wideId;
    this._forceClipping = forceClipping;
    this._clipLabels = clipLabels;
  }

  applyClip(): void {
    this._group.attr({ 'clip-path': this._paneClipRectID });
  }

  resetClip(): void {
    this._group.attr({ 'clip-path': null });
  }

  getTagField(): string { return this._options.tagField || 'tag'; }

  getPoints(): SeriesPoint[] {
    return this._points;
  }

  getPointsInViewPort(this: ChartSeries): ValuesInViewport {
    return rangeCalculator.getPointsInViewPort(this);
  }

  _createPoint(data: PointData, index: number, oldPoint?: SeriesPoint): SeriesPoint {
    data.index = index;
    const { pointsByArgument } = this;
    const options = this._getCreatingPointOptions(data);
    const arg = data.argument.valueOf();
    let point = oldPoint;

    if (point) {
      point.update(data, options);
    } else {
      point = new Point(this, data, options);
      if (this.isSelected() && includePointsMode(this.lastSelectionMode)) {
        point.setView(SELECTION);
      }
    }

    const pointByArgument = pointsByArgument[arg];
    if (pointByArgument) {
      pointByArgument.push(point);
    } else {
      pointsByArgument[arg] = [point];
    }

    if (point.hasValue()) {
      this.customizePoint(point, data);
    }
    return point;
  }

  getRangeData(): SeriesRangeData {
    return this._visible ? this._getRangeData() : getEmptyBusinessRange();
  }

  getArgumentRange(this: ChartSeries): RangeData {
    return this._visible ? rangeCalculator.getArgumentRange(this) : getEmptyBusinessRange();
  }

  getViewport(this: ChartSeries): RangeData {
    return rangeCalculator.getViewport(this);
  }

  _deleteGroup(groupName: string): void {
    const group = this[groupName];
    if (group) {
      group.dispose();
      this[groupName] = null;
    }
  }

  updateOptions(
    newOptions: SeriesOptions,
    settings?: Pick<SeriesSettings, 'commonSeriesModes' | 'valueAxis' | 'argumentAxis'>,
  ): void {
    const { widgetType } = newOptions;
    const oldType = this.type;
    const newType = newOptions.type;

    this.type = newType && _normalizeEnum(newType.toString());

    if (!this._checkType(widgetType) || this._checkPolarBarType(widgetType, newOptions)) {
      this.dispose();
      this.isUpdated = false;
      return;
    }

    if (oldType !== this.type) {
      this._firstDrawing = true;
      this._resetType(oldType, widgetType);
      this._setType(this.type, widgetType);
    } else {
      this._defineDrawingState();
    }

    this._options = newOptions;
    this._pointOptions = null;

    this.name = newOptions.name;
    this.pane = newOptions.pane;

    this.tag = newOptions.tag;

    if (settings) {
      this._seriesModes = settings.commonSeriesModes || this._seriesModes;
      this._valueAxis = settings.valueAxis || this._valueAxis;
      this.axis = this._valueAxis && this._valueAxis.name;
      this._argumentAxis = settings.argumentAxis || this._argumentAxis;
    }

    this._createStyles(newOptions);

    this._stackName = null;

    this._updateOptions(newOptions);

    this._visible = newOptions.visible;
    this.isUpdated = true;

    this.stack = newOptions.stack;
    this.barOverlapGroup = newOptions.barOverlapGroup;

    this._createGroups();

    this._processEmptyValue = newOptions.ignoreEmptyPoints
      ? (x): ThemeValue => (x === null ? undefined : x)
      : (x): ThemeValue => x;
  }

  _defineDrawingState(): void {
    this._firstDrawing = true;
  }

  _disposePoints(points: SeriesPoint[] | null | undefined): void {
    _each(points || [], (_, p) => {
      p.dispose();
    });
  }

  updateDataType(settings: SeriesDataTypes): this {
    this.argumentType = settings.argumentType;
    this.valueType = settings.valueType;
    this.argumentAxisType = settings.argumentAxisType;
    this.valueAxisType = settings.valueAxisType;
    this.showZero = settings.showZero;
    this._argumentChecker = getValueChecker(settings.argumentAxisType, this.getArgumentAxis());
    this._valueChecker = getValueChecker(settings.valueAxisType, this.getValueAxis());

    return this;
  }

  _argumentChecker(value?: ThemeValue): boolean;

  _argumentChecker(): boolean {
    return true;
  }

  _valueChecker(value?: ThemeValue): boolean;

  _valueChecker(): boolean {
    return true;
  }

  getOptions(): SeriesOptions {
    return this._options;
  }

  _getOldPoint(
    data: ThemeValue,
    oldPointsByArgument: Record<string, SeriesPoint[]>,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- used by overrides
    index: number,
  ): SeriesPoint | undefined {
    const arg = data.argument && data.argument.valueOf();
    const point = (oldPointsByArgument[arg] || [])[0];

    if (point) {
      oldPointsByArgument[arg].splice(0, 1);
    }

    return point;
  }

  updateData(data: ThemeValue[] | null | undefined): void {
    const options = this._options;
    const { nameField } = options;

    const seriesData = data || [];

    if (seriesData.length) {
      this._canRenderCompleteHandle = true;
    }

    const dataSelector = this._getPointDataSelector();
    let itemsWithoutArgument = 0;

    this._data = seriesData.reduce<PointData[]>((pointsData, dataItem, index) => {
      const pointDataItem = dataSelector(dataItem);
      if (_isDefined(pointDataItem.argument)) {
        if (!nameField || dataItem[nameField] === options.nameFieldValue) {
          pointDataItem.index = index;
          pointsData.push(pointDataItem);
        }
      } else {
        itemsWithoutArgument += 1;
      }
      return pointsData;
    }, []);

    if (itemsWithoutArgument && itemsWithoutArgument === seriesData.length) {
      this._incidentOccurred('W2002', [this.name, this.getArgumentField()]);
    }
    this._endUpdateData();
  }

  _getData(): PointData[] {
    let data = this._data || [];

    if (this.useAggregation()) {
      const aggregatingSeries = this as AggregatingSeries;
      const aggregateByCategory = this.argumentAxisType === DISCRETE;

      const argumentRange = aggregateByCategory ? {} : aggregatingSeries.getArgumentRange();
      const aggregationInfo = aggregateByCategory
        ? {}
        : aggregatingSeries.getArgumentAxis()
          .getAggregationInfo(this._useAllAggregatedPoints, argumentRange);

      data = aggregatingSeries._resample(aggregationInfo, data);
    }

    return data;
  }

  useAggregation(): boolean | undefined {
    const { aggregation } = this.getOptions();

    return aggregation && aggregation.enabled;
  }

  createPoints(useAllAggregatedPoints?: boolean): void {
    this._normalizeUsingAllAggregatedPoints(useAllAggregatedPoints);
    this._createPoints();
  }

  _normalizeUsingAllAggregatedPoints(useAllAggregatedPoints?: boolean): void {
    this._useAllAggregatedPoints = this.useAggregation()
      && (this.argumentAxisType === DISCRETE
        || ((this._data || []).length > 1 && !!useAllAggregatedPoints));
  }

  _createPoints(): void {
    const oldPointsByArgument = this.pointsByArgument || {};
    const data = this._getData();

    this.pointsByArgument = {};

    this._calculateErrorBars(data);

    const skippedFields = {};
    const points = data.reduce<SeriesPoint[]>((createdPoints, pointDataItem) => {
      if (this._checkData(pointDataItem, skippedFields)) {
        const pointIndex = createdPoints.length;
        const oldPoint = this._getOldPoint(pointDataItem, oldPointsByArgument, pointIndex);
        const point = this._createPoint(pointDataItem, pointIndex, oldPoint);

        createdPoints.push(point);
      }
      return createdPoints;
    }, []);

    for (const field of Object.keys(skippedFields)) {
      if (skippedFields[field] === data.length) {
        this._incidentOccurred('W2002', [this.name, field]);
      }
    }
    Object.keys(oldPointsByArgument).forEach(
      (key) => this._disposePoints(oldPointsByArgument[key]),
    );

    this._points = points;
  }

  _removeOldSegments(): void {
    const startIndex = this._segments.length;

    _each(this._graphics.splice(startIndex, this._graphics.length) || [], (_, elem) => {
      this._removeElement(elem);
    });
    if (this._trackers) {
      _each(this._trackers.splice(startIndex, this._trackers.length) || [], (_, elem) => {
        elem.remove();
      });
    }
  }

  _prepareSegmentsPosition(): void {
    const points = this._points || [];
    const isCloseSegment = points[0] && points[0].hasValue() && this._options.closed;
    const segments = points.reduce<SeriesPoint[][]>((segmentsAcc, p) => {
      const segment = segmentsAcc[segmentsAcc.length - 1];

      if (!p.translated) {
        p.setDefaultCoords();
      }

      if (p.hasValue() && p.hasCoords()) {
        segment.push(p);
      } else if (!p.hasValue() && segment.length) {
        segmentsAcc.push([]);
      }

      return segmentsAcc;
    }, [[]]);

    this._drawSegments(segments, isCloseSegment, false);
  }

  _drawElements(animationEnabled: boolean, firstDrawing: boolean): void {
    const points = this._points || [];
    const isCloseSegment = points[0] && points[0].hasValue() && this._options.closed;
    const groupForPoint = {
      markers: this._markersGroup,
      errorBars: this._errorBarGroup,
    };

    this._drawnPoints = [];
    this._graphics = this._graphics || [];
    this._segments = [];

    const segments = points.reduce<SeriesPoint[][]>((segmentsAcc, p) => {
      const segment = segmentsAcc[segmentsAcc.length - 1];

      if (p.hasValue() && p.hasCoords()) {
        this._drawPoint({
          point: p, groups: groupForPoint, hasAnimation: animationEnabled, firstDrawing,
        });
        segment.push(p);
      } else if (!p.hasValue()) {
        if (segment.length) {
          segmentsAcc.push([]);
        }
      } else {
        p.setInvisibility();
      }

      return segmentsAcc;
    }, [[]]);

    this._drawSegments(segments, isCloseSegment, animationEnabled);
    this._firstDrawing = !points.length;
    this._removeOldSegments();
    if (animationEnabled) {
      this._animate(firstDrawing);
    }
  }

  _drawSegments(
    segments: SeriesPoint[][],
    closeSegment: boolean | undefined,
    animationEnabled: boolean,
  ): void {
    segments.forEach((segment, index) => {
      if (segment.length) {
        const lastSegment = closeSegment && index === segments.length - 1;

        this._drawSegment(segment, animationEnabled, index, lastSegment);
      }
    });
  }

  draw(
    animationEnabled: boolean,
    hideLayoutLabels?: boolean,
    legendCallback?: LegendCallback,
  ): void {
    const firstDrawing = this._firstDrawing;

    this._legendCallback = legendCallback || this._legendCallback;

    if (!this._visible) {
      this._group.remove();
      return;
    }

    this._appendInGroup();

    if (!this._isAllPointsTranslated) {
      this.prepareCoordinatesForPoints();
    }

    this._setGroupsSettings(animationEnabled, firstDrawing);
    if (!firstDrawing && !this._resetApplyingAnimation) {
      this._prepareSegmentsPosition();
    }
    this._drawElements(animationEnabled, firstDrawing);
    if (hideLayoutLabels) {
      this.hideLabels();
    }

    if (this.isSelected()) {
      this._changeStyle(this.lastSelectionMode, undefined, true);
    } else if (this.isHovered()) {
      this._changeStyle(this.lastHoverMode, undefined, true);
    } else {
      this._applyStyle(this._styles.normal);
    }
    this._isAllPointsTranslated = false;
    this._resetApplyingAnimation = false;
  }

  _translatePoints(): void {
    const points = this._points ?? [];

    points.forEach((p) => {
      p.translate();
    });
  }

  prepareCoordinatesForPoints(): void {
    this._applyVisibleArea();
    this._translatePoints();
    this._isAllPointsTranslated = true;
  }

  _setLabelGroupSettings(animationEnabled: boolean): void {
    const settings: Record<string, ThemeValue> = { class: 'dxc-labels', 'pointer-events': 'none' };
    if (this._clipLabels) {
      this._applyElementsClipRect(settings);
    }
    this._applyClearingSettings(settings);
    if (animationEnabled) {
      settings.opacity = 0.001;
    }
    this._labelsGroup.attr(settings).append(this._extGroups.labelsGroup);
  }

  _checkType(widgetType: string): boolean {
    return !!seriesNS.mixins[widgetType][this.type];
  }

  _checkPolarBarType(widgetType: string, options: SeriesOptions): boolean | undefined {
    // eslint-disable-next-line @typescript-eslint/prefer-includes
    return widgetType === 'polar' && options.spiderWidget && this.type.indexOf('bar') !== -1;
  }

  _resetType(seriesType: string | undefined, widgetType: string): void {
    if (seriesType) {
      const methods = seriesNS.mixins[widgetType][seriesType];
      for (const methodName of Object.keys(methods ?? {})) {
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- drops the mixin methods
        delete this[methodName];
      }
    }
  }

  _setType(seriesType: string, widgetType: string): void {
    Object.assign(this, seriesNS.mixins[widgetType][seriesType]);
  }

  _setPointsView(view: PointStyleName, target?: SeriesEventTarget): void {
    this.getPoints().forEach((point) => {
      if (target !== point) {
        point.setView(view);
      }
    });
  }

  _resetPointsView(view: PointStyleName, target?: SeriesEventTarget): void {
    this.getPoints().forEach((point) => {
      if (target !== point) {
        point.resetView(view);
      }
    });
  }

  _resetNearestPoint(): void {
    if (this._nearestPoint && this._nearestPoint.series !== null) {
      this._nearestPoint.resetView(HOVER);
    }
    this._nearestPoint = null;
  }

  _setSelectedState(mode?: string): void {
    this.lastSelectionMode = _normalizeEnum(mode || this._options.selectionMode);

    // eslint-disable-next-line no-bitwise -- the value is a bit mask
    this.fullState |= SELECTED_STATE;

    this._resetNearestPoint();
    this._changeStyle(this.lastSelectionMode);

    if (
      this.lastSelectionMode !== NONE_MODE
      && this.isHovered()
      && includePointsMode(this.lastHoverMode)
    ) {
      this._resetPointsView(HOVER);
    }
  }

  _releaseSelectedState(): void {
    // eslint-disable-next-line no-bitwise -- the value is a bit mask
    this.fullState &= ~SELECTED_STATE;

    this._changeStyle(this.lastSelectionMode, SELECTION);

    if (
      this.lastSelectionMode !== NONE_MODE
      && this.isHovered()
      && includePointsMode(this.lastHoverMode)
    ) {
      this._setPointsView(HOVER);
    }
  }

  isFullStackedSeries(): boolean {
    // eslint-disable-next-line @typescript-eslint/prefer-string-starts-ends-with
    return this.type.indexOf('fullstacked') === 0;
  }

  isStackedSeries(): boolean {
    // eslint-disable-next-line @typescript-eslint/prefer-string-starts-ends-with
    return this.type.indexOf('stacked') === 0;
  }

  resetApplyingAnimation(isFirstDrawing?: boolean): void {
    this._resetApplyingAnimation = true;
    if (isFirstDrawing) {
      this._firstDrawing = true;
    }
  }

  isFinancialSeries(): boolean {
    return this.type === 'stock' || this.type === 'candlestick';
  }

  _canChangeView(): boolean {
    return !this.isSelected() && _normalizeEnum(this._options.hoverMode) !== NONE_MODE;
  }

  _changeStyle(mode: string, resetView?: PointStyleName, skipPoints?: boolean): void {
    let state = this.fullState;
    const styles = [NORMAL, HOVER, SELECTION, SELECTION];

    if (this.lastHoverMode === 'none') {
      // eslint-disable-next-line no-bitwise -- the value is a bit mask
      state &= ~HOVER_STATE;
    }

    if (this.lastSelectionMode === 'none') {
      // eslint-disable-next-line no-bitwise -- the value is a bit mask
      state &= ~SELECTED_STATE;
    }

    if (includePointsMode(mode) && !skipPoints) {
      if (!resetView) {
        this._setPointsView(styles[state]);
      } else {
        this._resetPointsView(resetView);
      }
    }

    this._legendCallback([RESET_ITEM, APPLY_HOVER, APPLY_SELECTED, APPLY_SELECTED][state]);
    this._applyStyle(this._styles[styles[state]]);
  }

  updateHover(x: number, y: number): void {
    const currentNearestPoint = this._nearestPoint;
    const point = this.isHovered()
      && this.lastHoverMode === NEAREST_POINT
      && this.getNeighborPoint(x, y);

    if (
      point !== currentNearestPoint
      && !(this.isSelected() && this.lastSelectionMode !== NONE_MODE)
    ) {
      this._resetNearestPoint();
      if (point) {
        point.setView(HOVER);
        this._nearestPoint = point;
      }
    }
  }

  _getMainAxisName(): string {
    return this._options.rotated ? 'X' : 'Y';
  }

  areLabelsVisible(): boolean {
    return (
      !_isDefined(this._options.maxLabelCount) || this._points.length <= this._options.maxLabelCount
    );
  }

  getLabelVisibility(): boolean | undefined {
    return this.areLabelsVisible() && this._options.label && this._options.label.visible;
  }

  customizePoint(point: SeriesPoint, pointData: PointData): void {
    const options = this._options;
    const { customizePoint } = options;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let customizeObject;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let customLabelOptions;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let customOptions;
    const { customizeLabel } = options;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let useLabelCustomOptions;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let usePointCustomOptions;

    if (customizeLabel && customizeLabel.call) {
      customizeObject = _extend({ seriesName: this.name }, pointData);
      customizeObject.series = this;
      customLabelOptions = customizeLabel.call(customizeObject, customizeObject);
      useLabelCustomOptions = customLabelOptions && !_isEmptyObject(customLabelOptions);
      customLabelOptions = useLabelCustomOptions
        ? _extend(true, {}, options.label, customLabelOptions)
        : null;
    }

    if (customizePoint && customizePoint.call) {
      customizeObject = customizeObject || _extend({ seriesName: this.name }, pointData);
      customizeObject.series = this;
      customOptions = customizePoint.call(customizeObject, customizeObject);
      usePointCustomOptions = customOptions && !_isEmptyObject(customOptions);
    }

    if (useLabelCustomOptions || usePointCustomOptions) {
      const pointOptions = this._parsePointOptions(
        this._preparePointOptions(customOptions),
        customLabelOptions || options.label,
        pointData,
        point,
      );
      pointOptions.styles.useLabelCustomOptions = useLabelCustomOptions;
      pointOptions.styles.usePointCustomOptions = usePointCustomOptions;

      point.updateOptions(pointOptions);
    }
  }

  show(): void {
    if (!this._visible) {
      this._changeVisibility(true);
    }
  }

  hide(): void {
    if (this._visible) {
      this._changeVisibility(false);
    }
  }

  _changeVisibility(visibility: boolean): void {
    this._visible = visibility;
    this._options.visible = visibility;
    this._updatePointsVisibility();
    this.hidePointTooltip();
    this._options.visibilityChanged(this);
  }

  hideLabels(): void {
    _each(this._points, (_, point) => {
      point._label.draw(false);
    });
  }

  _turnOffHatching(
    hoverStyle: SeriesOptions['hoverStyle'],
    selectionStyle: SeriesOptions['selectionStyle'],
  ): void {
    if (hoverStyle.hatching) {
      hoverStyle.hatching.direction = 'none';
    }
    if (selectionStyle.hatching) {
      selectionStyle.hatching.direction = 'none';
    }
  }

  _parsePointOptions(
    pointOptions: SeriesPointOptions,
    labelOptions: SeriesOptions['label'],
    data?: PointData,
    point?: SeriesPoint,
  ): PointOptions {
    const options = this._options;
    const styles = this._createPointStyles(pointOptions, data, point);
    const parsedOptions: PointOptions = _extend({}, pointOptions, {
      type: options.type,
      rotated: options.rotated,
      styles,
      widgetType: options.widgetType,
      visibilityChanged: options.visibilityChanged,
    });

    parsedOptions.label = getLabelOptions(labelOptions, styles.labelColor);
    parsedOptions.label.format = applyDataTypePreset(parsedOptions.label.format, this.valueType);
    parsedOptions.label.argumentFormat = applyDataTypePreset(
      parsedOptions.label.argumentFormat,
      this.argumentType,
    );

    if (this.areErrorBarsVisible()) {
      parsedOptions.errorBars = options.valueErrorBar;
    }

    return parsedOptions;
  }

  _preparePointOptions(customOptions?: SeriesPointOptions): SeriesPointOptions {
    const pointOptions = this._getOptionsForPoint();
    return customOptions ? mergePointOptions(pointOptions, customOptions) : pointOptions;
  }

  _getMarkerGroupOptions(): SeriesPointOptions {
    return _extend({}, this._getOptionsForPoint(), { hoverStyle: {}, selectionStyle: {} });
  }

  _getAggregationMethod(this: AggregatingSeries, isValueAxisDiscrete: boolean): AggregationMethod {
    const options = this.getOptions().aggregation;
    const method = _normalizeEnum(options.method);
    const customAggregator = method === 'custom' && options.calculate;

    if (customAggregator) {
      return customAggregator;
    }

    if (isValueAxisDiscrete) {
      return ({ data }): ThemeValue => data[0];
    }

    return this._aggregators[method] || this._aggregators[this._defaultAggregator];
  }

  _resample(
    this: AggregatingSeries,
    { interval, ticks }: AxisAggregationInfo | Record<string, never>,
    data: PointData[],
  ): PointData[] {
    const options = this.getOptions();

    const dataSelector = this._getPointDataSelector();
    const addAggregatedData = (
      target: PointData[],
      item: ThemeValue,
      aggregationInfo?: AggregationInfo,
    ): void => {
      if (!item) {
        return;
      }
      const processData = (d: ThemeValue): void => {
        const pointData = d && dataSelector(d, options);
        if (pointData && this._checkData(pointData)) {
          pointData.aggregationInfo = aggregationInfo;
          target.push(pointData);
        }
      };

      if (Array.isArray(item)) {
        item.forEach(processData);
      } else {
        processData(item);
      }
    };

    const isValueAxisDiscrete = this.valueAxisType === DISCRETE;
    const aggregateByCategory = this.argumentAxisType === DISCRETE;
    const aggregationMethod = this._getAggregationMethod(isValueAxisDiscrete);

    if (aggregateByCategory) {
      const categories = this.getArgumentAxis().getTranslator().getBusinessRange()
        .categories as ThemeValue[];
      const groups = categories.reduce<Record<string, PointData[]>>((g, category) => {
        g[category.valueOf()] = [];
        return g;
      }, {});

      data.forEach((dataItem) => {
        groups[dataItem.argument.valueOf()].push(dataItem);
      });

      return categories.reduce<PointData[]>((result, c) => {
        addAggregatedData(result, aggregationMethod({
          aggregationInterval: null,
          intervalStart: c,
          intervalEnd: c,
          data: groups[c.valueOf()].map(getData),
        }, this));
        return result;
      }, []);
    }

    if (isValueAxisDiscrete) {
      return data.reduce<[PointData[], PointData[]]>((result, dataItem, index, allData) => {
        result[1].push(dataItem);
        if (index === allData.length - 1 || (index + 1) % interval === 0) {
          const dataInInterval = result[1];
          const aggregationInfo = {
            aggregationInterval: interval,
            data: dataInInterval.map(getData),
          };
          addAggregatedData(result[0], aggregationMethod(aggregationInfo, this));
          result[1] = [];
        }
        return result;
      }, [[], []])[0];
    }

    const aggregatedData = [];

    if (ticks.length === 1) {
      const aggregationInfo = {
        intervalStart: ticks[0],
        intervalEnd: ticks[0],
        aggregationInterval: null,
        data: data.map(getData),
      };
      addAggregatedData(aggregatedData, aggregationMethod(aggregationInfo, this), aggregationInfo);
    } else {
      let dataIndex = 0;

      for (let i = 1; i < ticks.length; i += 1) {
        const intervalEnd = ticks[i];
        const intervalStart = ticks[i - 1];
        const dataInInterval: ThemeValue[] = [];
        while (data[dataIndex] && data[dataIndex].argument < intervalEnd) {
          // eslint-disable-next-line max-depth -- the nested steps share the loop state
          if (data[dataIndex].argument >= intervalStart) {
            dataInInterval.push(data[dataIndex]);
          }
          dataIndex += 1;
        }
        const aggregationInfo = {
          intervalStart,
          intervalEnd,
          aggregationInterval: interval,
          data: dataInInterval.map(getData),
        };
        addAggregatedData(
          aggregatedData,
          aggregationMethod(aggregationInfo, this),
          aggregationInfo,
        );
      }
    }

    this._endUpdateData();
    return aggregatedData;
  }

  canRenderCompleteHandle(): boolean {
    const result = this._canRenderCompleteHandle;
    delete this._canRenderCompleteHandle;
    return !!result;
  }

  isHovered(): boolean {
    // eslint-disable-next-line no-bitwise -- the value is a bit mask
    return !!(this.fullState & 1);
  }

  isSelected(): boolean {
    // eslint-disable-next-line no-bitwise -- the value is a bit mask
    return !!(this.fullState & 2);
  }

  isVisible(): boolean {
    return this._visible;
  }

  getAllPoints(): SeriesPoint[] {
    this._createAllAggregatedPoints();
    return (this._points || []).slice();
  }

  getPointByPos(pos: number): SeriesPoint {
    this._createAllAggregatedPoints();
    return (this._points || [])[pos];
  }

  getVisiblePoints(): SeriesPoint[] {
    return (this._drawnPoints || []).slice();
  }

  selectPoint(point: SeriesPoint): void {
    if (!point.isSelected()) {
      setPointSelectedState(point, this._legendCallback);
      this._eventPipe({ action: POINT_SELECT, target: point });
      this._eventTrigger(POINT_SELECTION_CHANGED, { target: point });
    }
  }

  deselectPoint(point: SeriesPoint): void {
    if (point.isSelected()) {
      releasePointSelectedState(point, this._legendCallback);
      this._eventPipe({ action: POINT_DESELECT, target: point });
      this._eventTrigger(POINT_SELECTION_CHANGED, { target: point });
    }
  }

  hover(mode?: string): void {
    const eventTrigger = this._eventTrigger;

    if (this.isHovered()) {
      return;
    }

    this.lastHoverMode = _normalizeEnum(mode || this._options.hoverMode);

    // eslint-disable-next-line no-bitwise -- the value is a bit mask
    this.fullState |= HOVER_STATE;

    this._changeStyle(
      this.lastHoverMode,
      undefined,
      this.isSelected() && this.lastSelectionMode !== NONE_MODE,
    );

    eventTrigger(SERIES_HOVER_CHANGED, { target: this });
  }

  clearHover(): void {
    const eventTrigger = this._eventTrigger;

    if (!this.isHovered()) {
      return;
    }

    this._resetNearestPoint();
    // eslint-disable-next-line no-bitwise -- the value is a bit mask
    this.fullState &= ~HOVER_STATE;

    this._changeStyle(
      this.lastHoverMode,
      HOVER,
      this.isSelected() && this.lastSelectionMode !== NONE_MODE,
    );

    eventTrigger(SERIES_HOVER_CHANGED, { target: this });
  }

  hoverPoint(point: SeriesPoint): void {
    if (!point.isHovered()) {
      point.clearHover();
      setPointHoverState(point, this._legendCallback);
      if (this._canChangeView()) {
        this._applyStyle(this._styles.hover);
      }
      this._eventPipe({ action: POINT_HOVER, target: point });
      this._eventTrigger(POINT_HOVER_CHANGED, { target: point });
    }
  }

  clearPointHover(): void {
    this.getPoints().some((currentPoint) => {
      if (currentPoint.isHovered()) {
        releasePointHoverState(currentPoint, this._legendCallback);
        if (this._canChangeView()) {
          this._applyStyle(this._styles.normal);
        }
        this._eventPipe({ action: CLEAR_POINT_HOVER, target: currentPoint });
        this._eventTrigger(POINT_HOVER_CHANGED, { target: currentPoint });
        return true;
      }
      return false;
    });
  }

  showPointTooltip(point: SeriesPoint): void {
    triggerEvent(this._extGroups.seriesGroup, 'showpointtooltip', point);
  }

  hidePointTooltip(point?: SeriesPoint): void {
    triggerEvent(this._extGroups.seriesGroup, 'hidepointtooltip', point);
  }

  select(): void {
    if (!this.isSelected()) {
      this._setSelectedState(this._options.selectionMode);
      this._eventPipe({ action: SERIES_SELECT, target: this });
      this._group.toForeground();
      this._eventTrigger(SERIES_SELECTION_CHANGED, { target: this });
    }
  }

  clearSelection(): void {
    if (this.isSelected()) {
      this._releaseSelectedState();
      this._eventTrigger(SERIES_SELECTION_CHANGED, { target: this });
    }
  }

  getPointsByArg(arg: ThemeValue, skipPointsCreation?: boolean): SeriesPoint[] {
    const argValue = arg.valueOf();
    let points = this.pointsByArgument[argValue];

    if (!points && !skipPointsCreation && this._createAllAggregatedPoints()) {
      points = this.pointsByArgument[argValue];
    }
    return points || [];
  }

  _createAllAggregatedPoints(): boolean {
    if (this.useAggregation() && !this._useAllAggregatedPoints) {
      this.createPoints(true);
      return true;
    }
    return false;
  }

  getPointsByKeys(arg: ThemeValue, argumentIndex?: number): SeriesPoint[];

  getPointsByKeys(arg: ThemeValue): SeriesPoint[] {
    return this.getPointsByArg(arg);
  }

  notify(data: SeriesEvent): void {
    const { action } = data;
    const seriesModes = this._seriesModes;
    const { target } = data;
    const targetOptions = target.getOptions();
    const pointHoverMode = _normalizeEnum(targetOptions.hoverMode);
    const selectionModeOfPoint = _normalizeEnum(targetOptions.selectionMode);

    if (action === POINT_HOVER) {
      this._hoverPointHandler(target, pointHoverMode, data.notifyLegend);
    } else if (action === CLEAR_POINT_HOVER) {
      this._clearPointHoverHandler(target, pointHoverMode, data.notifyLegend);
    } else if (action === SERIES_SELECT) {
      if ((target !== this) && (seriesModes.seriesSelectionMode === 'single')) {
        this.clearSelection();
      }
    } else if (action === POINT_SELECT) {
      if (seriesModes.pointSelectionMode === 'single') {
        this.getPoints().some((currentPoint) => {
          if (currentPoint !== target && currentPoint.isSelected()) {
            this.deselectPoint(currentPoint);
            return true;
          }
          return false;
        });
      }
      this._selectPointHandler(target, selectionModeOfPoint);
    } else if (action === POINT_DESELECT) {
      this._deselectPointHandler(target, selectionModeOfPoint);
    }
  }

  _selectPointHandler(target: SeriesEventTarget, mode: string): void {
    if (mode === ALL_SERIES_POINTS) {
      if (target.series === this) {
        this._setPointsView(SELECTION, target);
      }
    } else if (mode === ALL_ARGUMENT_POINTS) {
      this.getPointsByKeys(target.argument, target.argumentIndex).forEach((currentPoint) => {
        if (currentPoint !== target) {
          currentPoint.setView(SELECTION);
        }
      });
    }
  }

  _deselectPointHandler(target: SeriesEventTarget, mode: string): void {
    if (mode === ALL_SERIES_POINTS) {
      if (target.series === this) {
        this._resetPointsView(SELECTION, target);
      }
    } else if (mode === ALL_ARGUMENT_POINTS) {
      this.getPointsByKeys(target.argument, target.argumentIndex).forEach((currentPoint) => {
        if (currentPoint !== target) {
          currentPoint.resetView(SELECTION);
        }
      });
    }
  }

  _hoverPointHandler(
    target: SeriesEventTarget,
    mode: string,
    notifyLegend?: boolean,
  ): void {
    if (target.series !== this && mode === ALL_ARGUMENT_POINTS) {
      this.getPointsByKeys(target.argument, target.argumentIndex).forEach((currentPoint) => {
        currentPoint.setView(HOVER);
      });
      if (notifyLegend) {
        this._legendCallback(target);
      }
    } else if (mode === ALL_SERIES_POINTS && target.series === this) {
      this._setPointsView(HOVER, target);
    }
  }

  _clearPointHoverHandler(
    target: SeriesEventTarget,
    mode: string,
    notifyLegend?: boolean,
  ): void {
    if (mode === ALL_ARGUMENT_POINTS) {
      if (target.series !== this) {
        this.getPointsByKeys(target.argument, target.argumentIndex).forEach((currentPoint) => {
          currentPoint.resetView(HOVER);
        });
      }
      if (notifyLegend) {
        this._legendCallback(target);
      }
    } else if (mode === ALL_SERIES_POINTS && target.series === this) {
      this._resetPointsView(HOVER, target);
    }
  }

  _deletePoints(): void {
    this._disposePoints(this._points);
    // @ts-expect-error dispose() drops the references
    this._points = null;
    // @ts-expect-error dispose() drops the references
    this._drawnPoints = null;
  }

  _deleteTrackers(): void {
    _each(this._trackers || [], (_, tracker) => {
      tracker.remove();
    });
    if (this._trackersGroup) {
      this._trackersGroup.dispose();
    }
    this._trackers = null;
    this._trackersGroup = null;
  }

  dispose(): void {
    this._deletePoints();
    this._group.dispose();
    if (this._labelsGroup) {
      this._labelsGroup.dispose();
    }
    if (this._errorBarGroup) {
      this._errorBarGroup.dispose();
    }

    this._deleteTrackers();

    // @ts-expect-error dispose() drops the references
    this._group = null;
    // @ts-expect-error dispose() drops the references
    this._extGroups = null;
    // @ts-expect-error dispose() drops the references
    this._markersGroup = null;
    // @ts-expect-error dispose() drops the references
    this._elementsGroup = null;
    this._bordersGroup = null;
    // @ts-expect-error dispose() drops the references
    this._labelsGroup = null;
    // @ts-expect-error dispose() drops the references
    this._errorBarGroup = null;
    // @ts-expect-error dispose() drops the references
    this._graphics = null;
    // @ts-expect-error dispose() drops the references
    this._rangeData = null;
    // @ts-expect-error dispose() drops the references
    this._renderer = null;
    // @ts-expect-error dispose() drops the references
    this._styles = null;
    // @ts-expect-error dispose() drops the references
    this._options = null;
    this._pointOptions = null;
    // @ts-expect-error dispose() drops the references
    this._drawnPoints = null;
    // @ts-expect-error dispose() drops the references
    this.pointsByArgument = null;
    // @ts-expect-error dispose() drops the references
    this._segments = null;
    // @ts-expect-error dispose() drops the references
    this._prevSeries = null;
  }

  getMarginOptions(): MarginOptions {
    return this._patchMarginOptions({
      percentStick: this.isFullStackedSeries(),
    });
  }

  getColor(): string {
    return paintedColor(this.getLegendStyles().normal.fill, this._renderer?.root?.element);
  }

  getOpacity(): number | undefined {
    return this._options.opacity;
  }

  getStackName(): string | null {
    return this._stackName;
  }

  getBarOverlapGroup(): string | undefined {
    return this._options.barOverlapGroup;
  }

  getPointByCoord(x: number, y: number): SeriesPoint | null {
    const point = this.getNeighborPoint(x, y);
    return point?.coordsIn(x, y) ? point : null;
  }

  getValueAxis(): SeriesAxis | PieValueAxis {
    return this._valueAxis;
  }

  getArgumentAxis(): SeriesAxis | null {
    return this._argumentAxis;
  }

  getMarkersGroup(): MarkersGroup {
    return this._markersGroup;
  }

  getRenderer(): RendererInstance {
    return this._renderer;
  }

  removePointElements(): void {
    if (this._markersGroup) {
      _each(this._points, (_, p) => p.deleteMarker());
      this._markersGroup.dispose();
      // @ts-expect-error the group is dropped until _createGroups() creates a new one
      this._markersGroup = null;
    }
  }

  removeGraphicElements(): void {
    if (this._elementsGroup) {
      this._elementsGroup.dispose();
      // @ts-expect-error the group is dropped until _createGroups() creates a new one
      this._elementsGroup = null;
    }
    _each(this._graphics || [], (_, elem) => {
      this._removeElement(elem);
    });
    // @ts-expect-error the elements are dropped until the next drawing creates new ones
    this._graphics = null;
  }

  removeBordersGroup(): void {
    if (this._bordersGroup) {
      this._bordersGroup.dispose();
      this._bordersGroup = null;
    }
  }
};

Object.assign(Series.prototype, {
  _createLegendState: _noop,

  getValueFields: _noop,

  getSizeField: _noop,

  getArgumentField: _noop,

  autoHidePointMarkersEnabled: _noop,

  usePointsToDefineAutoHiding: _noop,

  // TODO. Problem related to 'point' option for bar-like series. Revisit this code once options
  // parsing is changed
  // see T243839, T231939
  _updatePointsVisibility: _noop,

  correctPosition: _noop,

  drawTrackers: _noop,

  getNeighborPoint: _noop,

  areErrorBarsVisible: _noop,

  _getColorId: _noop,
});

export const { mixins } = seriesNS;

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_Series(value: typeof Series): void {
  Series = value;
}
/// #ENDDEBUG
