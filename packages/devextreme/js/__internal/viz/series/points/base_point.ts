/* eslint-disable @typescript-eslint/prefer-optional-chain */

import type { SeriesPoint } from '@js/common/charts';
import type { chartPointAggregationInfoObject } from '@js/viz/chart';
import { noop as _noop } from '@ts/core/utils/common';
import { paintedColor } from '@ts/core/utils/css_variables';
import { extend } from '@ts/core/utils/extend';
import { isDefined as _isDefined } from '@ts/core/utils/type';
import type { AxisInstance } from '@ts/viz/axes/base_axis';
import consts from '@ts/viz/components/consts';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type {
  RendererInstance, SvgAttributes, SvgElementInstance,
} from '@ts/viz/core/renderers/renderer';
import type { TooltipInstance } from '@ts/viz/core/tooltip';
import type { BBox, Coords } from '@ts/viz/core/types';
import { normalizeEnum as _normalizeEnum } from '@ts/viz/core/utils';
import type {
  ChartSeries, LegendCallback, PieSeries, PolarSeries, SeriesInstance, VisibleArea,
} from '@ts/viz/series/base_series';
import barPoint from '@ts/viz/series/points/bar_point';
import bubblePoint from '@ts/viz/series/points/bubble_point';
import candlestickPoint from '@ts/viz/series/points/candlestick_point';
import type {
  Label, LabelLayoutOptions, LabelPointPosition, LabelRect,
} from '@ts/viz/series/points/label';
import piePoint from '@ts/viz/series/points/pie_point';
import { polarBarPoint, polarSymbolPoint } from '@ts/viz/series/points/polar_point';
import rangeBarPoint from '@ts/viz/series/points/range_bar_point';
import rangeSymbolPoint from '@ts/viz/series/points/range_symbol_point';
import stockPoint from '@ts/viz/series/points/stock_point';
import symbolPoint from '@ts/viz/series/points/symbol_point';
import type { Translator1DInstance } from '@ts/viz/translators/translator1d';
import type { Translator2DInstance } from '@ts/viz/translators/translator2d';

type PointMixin = Record<string, unknown>;

export type PointLabel = InstanceType<typeof Label>;

export type PointInstance = InstanceType<typeof Point>;

type Override<T, U> = Omit<T, keyof U> & U;

export type ChartPoint = Override<PointInstance, { series: ChartSeries }>;

export type SymbolPoint = Override<PointInstance, {
  _options: SymbolPointOptions;
  _styles: SymbolPointStyles;
  _getStyle: () => SymbolStyle;
}>;

export type BarPoint = Override<ChartPoint, { getMarkerCoords: () => BBox }>;

export type FinancialPoint = ChartPoint & { _options: FinancialPointOptions };

export type PolarPoint = Override<PointInstance, {
  series: PolarSeries;
  vy: number | null;
  radiusOuter: number | null;
}>;

export type PolarBarPoint = Override<PolarPoint, {
  radiusOuter: number;
  getMarkerCoords: () => ArcCoords;
}>;

export type PiePoint = Override<PointInstance, {
  series: PieSeries;
  animate: (complete: (() => void) | undefined, duration?: number, delay?: number) => void;
}>;

export type WidgetPoint = PointInstance | PiePoint;

export type DrawnPoint = PointInstance & { graphic: PointGraphic };

export type PointGraphic = SvgElementInstance & {
  topMarker?: SvgElementInstance;
  bottomMarker?: SvgElementInstance;
};

export interface PointData {
  argument: ThemeValue;
  value?: ThemeValue;
  minValue?: ThemeValue;
  tag?: ThemeValue;
  data?: ThemeValue;
  index?: number;
  size?: ThemeValue;
  lowError?: ThemeValue;
  highError?: ThemeValue;
  aggregationInfo?: chartPointAggregationInfoObject;
  openValue?: ThemeValue;
  closeValue?: ThemeValue;
  highValue?: ThemeValue;
  lowValue?: ThemeValue;
  reductionValue?: ThemeValue;
  isReduction?: boolean;
}

export interface PointStyle {
  [key: string]: ThemeValue;
  'stroke-width': number;
  r?: number;
}

export interface SymbolStyle extends PointStyle {
  r: number;
}

export type PointStyleName = 'normal' | 'hover' | 'selection';

export interface PointStyles {
  labelColor?: string;
  normal: PointStyle;
  hover: PointStyle;
  selection: PointStyle;
  legendStyles?: Record<string, SvgAttributes>;
  useLabelCustomOptions?: boolean;
  usePointCustomOptions?: boolean;
  positive?: PointStyles;
  reduction?: PointStyles;
  reductionPositive?: PointStyles;
}

export interface PointOptions {
  [key: string]: ThemeValue;
  type: string;
  widgetType: string;
  rotated?: boolean;
  visible?: boolean;
  styles: PointStyles;
  trackerR?: number;
}

export interface FinancialPointStyles extends PointStyles {
  positive: PointStyles;
  reduction: PointStyles;
  reductionPositive: PointStyles;
}

export interface FinancialPointOptions extends PointOptions {
  styles: FinancialPointStyles;
}

export interface SymbolPointStyles extends PointStyles {
  normal: SymbolStyle;
  hover: SymbolStyle;
  selection: SymbolStyle;
}

export interface SymbolPointOptions extends PointOptions {
  styles: SymbolPointStyles;
}

export interface PointGroups {
  markers: MarkersGroup;
  errorBars?: SvgElementInstance;
}

export interface TooltipParams extends Coords {
  offset?: number;
}

export interface PointFormatObject {
  [key: string]: ThemeValue;
  argument?: ThemeValue;
  value?: ThemeValue;
  seriesName?: string;
  argumentText?: string;
  valueText?: string;
  percent?: number;
  total?: number;
  index?: number;
  point?: PointInstance;
}

export interface PieRadii {
  radiusInner: number;
  radiusOuter: number;
}

export interface PieCorrection extends PieRadii {
  centerX: number;
  centerY: number;
}

export interface ArcCoords extends Coords {
  outerRadius: number;
  innerRadius: number;
  startAngle: number;
  endAngle: number;
}

export interface PolarCoords extends Coords {
  angle: number;
  radius: number;
}

export interface RangeImages {
  top?: PointImage;
  bottom?: PointImage;
}

export interface OverlayCorrections {
  coord1: number;
  coord2: number;
}

export interface TwoMarkersSettings {
  top: SvgAttributes;
  bottom: SvgAttributes;
}

export interface CorrectOptions {
  offset: number;
  width: number;
}

export interface PointImage {
  url?: string;
  width?: number;
  height?: number;
  toString: () => string;
}

export type MarkersGroup = SvgElementInstance & {
  defaultMarkersGroup?: SvgElementInstance;
  reductionMarkersGroup?: SvgElementInstance;
  defaultPositiveMarkersGroup?: SvgElementInstance;
  reductionPositiveMarkersGroup?: SvgElementInstance;
};

export interface LabelConnector extends Coords {
  r?: number;
  angle?: number;
  width?: number;
  height?: number;
}

export interface CrosshairData {
  x: number | null;
  y: number | null;
  xValue: ThemeValue;
  yValue: ThemeValue;
  axis?: string;
}

const mixins: Record<string, PointMixin> = {};

const statesConsts = consts.states;
const SYMBOL_POINT = 'symbolPoint';
const POLAR_SYMBOL_POINT = 'polarSymbolPoint';
const BAR_POINT = 'barPoint';
const POLAR_BAR_POINT = 'polarBarPoint';
const PIE_POINT = 'piePoint';
const SELECTED_STATE = statesConsts.selectedMark;
const HOVER_STATE = statesConsts.hoverMark;
const NORMAL_STATE = statesConsts.normalMark;
const HOVER = statesConsts.hover;
const NORMAL = statesConsts.normal;
const SELECTION = statesConsts.selection;

const pointTypes = {
  chart: {
    scatter: SYMBOL_POINT,
    line: SYMBOL_POINT,
    spline: SYMBOL_POINT,
    stepline: SYMBOL_POINT,
    stackedline: SYMBOL_POINT,
    fullstackedline: SYMBOL_POINT,
    stackedspline: SYMBOL_POINT,
    fullstackedspline: SYMBOL_POINT,
    stackedsplinearea: SYMBOL_POINT,
    fullstackedsplinearea: SYMBOL_POINT,
    area: SYMBOL_POINT,
    splinearea: SYMBOL_POINT,
    steparea: SYMBOL_POINT,
    stackedarea: SYMBOL_POINT,
    fullstackedarea: SYMBOL_POINT,
    rangearea: 'rangeSymbolPoint',
    bar: BAR_POINT,
    stackedbar: BAR_POINT,
    fullstackedbar: BAR_POINT,
    rangebar: 'rangeBarPoint',
    bubble: 'bubblePoint',
    stock: 'stockPoint',
    candlestick: 'candlestickPoint',
  },
  pie: {
    pie: PIE_POINT,
    doughnut: PIE_POINT,
    donut: PIE_POINT,
  },
  polar: {
    scatter: POLAR_SYMBOL_POINT,
    line: POLAR_SYMBOL_POINT,
    area: POLAR_SYMBOL_POINT,
    bar: POLAR_BAR_POINT,
    stackedbar: POLAR_BAR_POINT,
  },
};

function isNoneMode(mode: unknown): boolean {
  return _normalizeEnum(mode) === 'none';
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let Point = class Point {
  declare fullState: number;

  declare series: SeriesInstance;

  declare _viewCounters: Record<string, number>;

  declare _emptySettings: Record<string, null>;

  declare argument: ThemeValue;

  declare initialArgument: ThemeValue;

  declare originalArgument: ThemeValue;

  declare tag: ThemeValue;

  declare index?: number;

  declare argumentIndex?: number;

  declare _dataItem: PointData;

  declare data: ThemeValue;

  declare lowError: ThemeValue;

  declare highError: ThemeValue;

  declare aggregationInfo?: chartPointAggregationInfoObject;

  declare value: ThemeValue;

  declare minValue: ThemeValue;

  declare initialValue: ThemeValue;

  declare initialMinValue: ThemeValue;

  declare originalValue: ThemeValue;

  declare originalMinValue: ThemeValue;

  declare properValue: ThemeValue;

  declare normalInitialValue: number;

  declare percent?: number;

  declare size: ThemeValue;

  declare initialSize: ThemeValue;

  declare openValue: ThemeValue;

  declare closeValue: ThemeValue;

  declare highValue: ThemeValue;

  declare lowValue: ThemeValue;

  declare originalOpenValue: ThemeValue;

  declare originalCloseValue: ThemeValue;

  declare originalHighValue: ThemeValue;

  declare originalLowValue: ThemeValue;

  declare graphic: PointGraphic | null | undefined;

  declare _label: PointLabel;

  declare _topLabel: PointLabel;

  declare _bottomLabel: PointLabel;

  declare _errorBar?: SvgElementInstance;

  declare _options: PointOptions;

  declare _styles: PointStyles;

  declare _currentStyle: PointStyleName;

  declare _needDeletingOnDraw: boolean;

  declare _needClearingOnDraw: boolean | undefined;

  declare _isLabelDrawingWithoutPoints: boolean;

  declare _isPositive: boolean;

  declare _isReduction?: boolean;

  declare _visible: boolean;

  declare visibleTopMarker?: boolean;

  declare visibleBottomMarker?: boolean;

  declare translated: boolean;

  declare inVisibleArea: boolean;

  declare x: number;

  declare y: number;

  declare minX: number;

  declare minY: number;

  declare defaultX: number;

  declare defaultY: number;

  declare vx: number;

  declare vy: number;

  declare width: number;

  declare height: number;

  declare xCorrection?: number | null;

  declare yCorrection?: number | null;

  declare centerX: number;

  declare centerY: number;

  declare radius: number | null;

  declare radiusInner: number;

  declare radiusOuter: number;

  declare radiusLabels: number;

  declare defaultRadius: number;

  declare angle: number;

  declare middleAngle: number;

  declare middleAngleCorrection: number;

  declare fromAngle: number;

  declare toAngle: number;

  declare shiftedAngle: number;

  declare interval: number;

  declare bubbleSize: number;

  declare highY: number;

  declare lowY: number;

  declare openY: number | null;

  declare closeY: number | null;

  declare _errorBarPos?: number;

  declare _baseErrorBarPos: number;

  declare _lowErrorCoord: number;

  declare _highErrorCoord: number;

  declare leftHole: number | null;

  declare minLeftHole: number | null;

  declare rightHole: number | null;

  declare minRightHole: number | null;

  declare _skipSetLeftHole?: boolean | null;

  declare _skipSetRightHole?: boolean | null;

  declare __debug_navigator?: Navigator;

  declare __debug_browserNavigator?: Navigator;

  declare _updateData: (dataItem: PointData, argumentWasChanged?: boolean) => void;

  declare _fillStyle: () => void;

  declare _updateLabelData: () => void;

  declare _updateLabelOptions: () => void;

  declare _createLabel: () => void;

  declare _hasGraphic: () => SvgElementInstance | null | undefined;

  declare _drawMarker: (
    renderer: RendererInstance | undefined,
    group: MarkersGroup | undefined,
    animationEnabled?: boolean,
    firstDrawing?: boolean,
    style?: SvgAttributes,
  ) => void;

  declare _updateMarker: (
    animationEnabled: boolean | undefined,
    style: SvgAttributes,
    group?: MarkersGroup,
    legendCallback?: () => void,
  ) => void;

  declare _drawLabel: () => void;

  declare _translate: () => void;

  declare _getGraphicBBox: (location?: LabelPointPosition) => BBox;

  declare _getFormatObject: (tooltip: TooltipInstance) => PointFormatObject;

  declare _getLabelFormatObject: () => PointFormatObject;

  declare clearMarker: () => void;

  declare deleteLabel: () => void;

  declare hasCoords: () => boolean;

  declare correctPosition: (correction: PieCorrection) => void;

  declare correctRadius: (correction: PieRadii) => void;

  declare correctLabelRadius: (radiusLabels: number) => void;

  declare getCrosshairData: (x: number, y: number) => CrosshairData;

  declare getPointRadius: () => number;

  declare _populatePointShape: (symbol: string, radius: number) => number[] | undefined;

  declare _checkSymbol: (oldOptions: PointOptions, newOptions: PointOptions) => boolean;

  declare getMarkerCoords: () => BBox | ArcCoords;

  declare hide: () => void;

  declare show: () => void;

  declare hideMarker: (type: string) => void;

  declare setInvisibility: () => void;

  declare clearVisibility: () => void;

  declare isVisible: () => boolean;

  declare resetCorrection: () => void;

  declare correctValue: (correction: number, percent?: number, base?: number) => void;

  declare resetValue: () => void;

  declare setPercentValue: (
    absTotal: number,
    total: number,
    leftHoleTotal?: number,
    rightHoleTotal?: number,
  ) => void;

  declare correctCoordinates: (correctOptions: CorrectOptions | number) => void;

  declare coordsIn: (x: number, y: number) => boolean;

  declare getTooltipParams: (location?: string) => TooltipParams | undefined;

  declare applyWordWrap: (moveLabelsFromCenter?: boolean) => boolean;

  declare setLabelTrackerData: () => void;

  declare updateLabelCoord: (moveLabelsFromCenter?: boolean) => void;

  declare drawLabel: () => void;

  declare correctLabelPosition: (label: PointLabel) => void;

  declare getMinValue: (noErrorBar?: boolean) => ThemeValue;

  declare getMaxValue: (noErrorBar?: boolean) => ThemeValue;

  declare _drawErrorBar: (renderer: RendererInstance, group?: SvgElementInstance) => void;

  declare getMarkerVisibility: () => boolean;

  declare hideInsideLabel: (label: PointLabel, coords: Coords) => boolean;

  declare _calculateVisibility: (x: number, y: number, width?: number, height?: number) => void;

  declare _checkImage: (image: PointImage | undefined) => image is PointImage;

  declare _getTranslates: (animationEnabled?: boolean) => Coords;

  declare _createImageMarker: (
    renderer: RendererInstance,
    settings: SvgAttributes,
    options: PointImage,
  ) => SvgElementInstance;

  declare _createSymbolMarker: (
    renderer: RendererInstance,
    pointSettings: SvgAttributes,
  ) => SvgElementInstance | undefined;

  declare _createMarker: (
    renderer: RendererInstance,
    group: SvgElementInstance | undefined,
    image: PointImage | undefined,
    settings: SvgAttributes,
  ) => SvgElementInstance | undefined;

  declare _getSymbolBBox: (x: number, y: number, r: number) => BBox;

  declare _getImageBBox: (x: number, y: number) => BBox;

  declare _getShiftLabelCoords: (label: PointLabel) => Coords;

  declare _showForZeroValues: () => unknown;

  declare _getLabelConnector: (pointPosition?: LabelPointPosition) => LabelConnector;

  declare _getPositionFromLocation: (location?: LabelPointPosition) => Coords;

  declare _isPointInVisibleArea: (visibleArea: VisibleArea, graphicBBox: BBox) => boolean;

  declare _checkLabelPosition: {
    (label: PointLabel, coord: Coords): Coords;
    (coord: Coords, bBox: LabelRect, visibleArea: VisibleArea): Coords;
  };

  declare _addLabelAlignmentAndOffset: (label: PointLabel, coord: Coords) => Coords;

  declare _getLabelCoords: (label: PointLabel) => Coords;

  declare _getLabelCoordOfPosition: (label: PointLabel, position: string) => Coords;

  declare _getLabelPosition: {
    (pointPosition?: LabelPointPosition): string;
    (options: LabelLayoutOptions): string;
  };

  declare _getErrorBarSettings: (
    errorBarOptions?: ThemeValue,
    animationEnabled?: boolean,
  ) => SvgAttributes;

  declare _getErrorBarBaseEdgeLength: () => number;

  declare _storeTrackerR: () => number;

  declare _translateErrorBars: (argVisibleArea?: number[]) => void;

  declare _getImageSettings: {
    (image: PointImage): SvgAttributes;
    (settings: SvgAttributes, image: PointImage): SvgAttributes;
  };

  declare _getSettingsForTracker: (radius?: number) => SvgAttributes;

  declare _cacheVisibility: (x: number, y: number, minY: number, rotated?: boolean) => void;

  declare _truncateCoord: {
    (coord: number, bounds: number[]): number;
    (coord: number | null, bounds: number[]): number | null;
  };

  declare _drawMarkerInGroup: (
    group: SvgElementInstance | undefined,
    attributes: SvgAttributes,
    renderer: RendererInstance,
  ) => void;

  declare _getMarkerGroup: (group: MarkersGroup) => SvgElementInstance | undefined;

  declare _getLabelExtraCoord: (coord: Coords, shiftCoord: Coords, box: LabelRect) => Coords;

  declare _checkVerticalLabelPosition: (
    coord: Coords,
    box: LabelRect,
    visibleArea: VisibleArea,
  ) => Coords;

  declare _checkHorizontalLabelPosition: (
    coord: Coords | LabelRect,
    box: LabelRect,
    visibleArea: VisibleArea,
  ) => Coords;

  declare _getElementCoords: (
    position: string,
    elementRadius: number,
    radialOffset: number,
    bBox?: LabelRect,
  ) => Coords;

  declare _correctLabelCoord: (coord: LabelRect, moveLabelsFromCenter?: boolean) => LabelRect;

  declare _getLabelMinFormatObject: () => PointFormatObject;

  declare _checkLabelsOverlay: (topLocation?: LabelPointPosition) => void;

  declare _checkOverlay: (bottomCoord: number, topCoord: number, topValue: number) => boolean;

  declare _getOverlayCorrections: (
    topCoords: LabelRect,
    bottomCoords: LabelRect,
  ) => OverlayCorrections;

  declare _getImage: (imageOption: SeriesPoint['image']) => RangeImages;

  declare _getSettingsForTwoMarkers: (style: SvgAttributes) => TwoMarkersSettings;

  declare _drawOneMarker: (
    renderer: RendererInstance | undefined,
    markerType: 'topMarker' | 'bottomMarker',
    imageSettings: PointImage | undefined,
    settings: SvgAttributes,
  ) => void;

  declare _updateOneMarker: (markerType: 'topMarker' | 'bottomMarker', settings: SvgAttributes) => void;

  declare _getEdgeTooltipParams: () => TooltipParams;

  declare _getContinuousPoints: (openCoord: number, closeCoord: number) => (number | null)[];

  declare _getCrockPoints: (y: number | null) => (number | null)[];

  declare _getPoints: () => (number | null)[];

  declare _getMinTrackerWidth: () => number;

  declare _getCoords: (argument: ThemeValue, value: ThemeValue) => PolarCoords;

  declare _checkRadiusForVisibleArea: (radius: number | null, maxRadius?: number) => boolean;

  declare _moveLabelOnCanvas: (
    coord: Coords,
    visibleArea: VisibleArea,
    labelBBox: LabelRect,
  ) => Coords;

  declare getAnnotationCoords: (location?: string) => Coords;

  declare getGraphicSettings: () => BBox;

  declare getLegendStyles: () => PointStyles['legendStyles'];

  constructor(series: SeriesInstance, dataItem: PointData, options: PointOptions) {
    this.fullState = NORMAL_STATE;
    this.series = series;
    this.update(dataItem, options);
    this._viewCounters = {
      hover: 0,
      selection: 0,
    };

    this._emptySettings = {
      fill: null,
      stroke: null,
      dashStyle: null,
      filter: null,
    };
  }

  getColor(): string {
    if (!this.hasValue() && !this._styles.usePointCustomOptions) {
      this.series.customizePoint(this, this._dataItem);
    }
    const fill = paintedColor(this._styles.normal.fill, this.series.getRenderer?.()?.root?.element);

    return fill || this.series.getColor();
  }

  _getStyle(): PointStyle {
    return this._styles[this._currentStyle || 'normal'];
  }

  update(dataItem: PointData, options: PointOptions): void {
    this.updateOptions(options);
    this.updateData(dataItem);
  }

  updateData(dataItem: PointData): void {
    const argumentWasChanged = this.argument !== dataItem.argument;
    this.originalArgument = dataItem.argument;
    this.argument = this.originalArgument;
    this.initialArgument = this.originalArgument;
    this.tag = dataItem.tag;
    this.index = dataItem.index;

    this._dataItem = dataItem;

    this.data = dataItem.data;

    this.lowError = dataItem.lowError;
    this.highError = dataItem.highError;

    this.aggregationInfo = dataItem.aggregationInfo;

    this._updateData(dataItem, argumentWasChanged);

    if (!this.hasValue()) {
      this.setInvisibility();
    }

    this._fillStyle();
    this._updateLabelData();
  }

  deleteMarker(): void {
    if (this.graphic) {
      this.graphic.dispose();
    }
    this.graphic = null;
  }

  draw(
    renderer: RendererInstance,
    groups: PointGroups,
    animationEnabled?: boolean,
    firstDrawing?: boolean,
  ): this {
    if (this._needDeletingOnDraw || (this.series.autoHidePointMarkers && !this.isSelected())) {
      this.deleteMarker();
      this._needDeletingOnDraw = false;
    }
    if (this._needClearingOnDraw) {
      this.clearMarker();
      this._needClearingOnDraw = false;
    }

    if (!this._hasGraphic()) {
      if (this.getMarkerVisibility()
        && !this.series.autoHidePointMarkers) {
        this._drawMarker(renderer, groups.markers, animationEnabled, firstDrawing);
      }
    } else {
      this._updateMarker(animationEnabled, this._getStyle(), groups.markers);
    }

    this._drawLabel();

    this._drawErrorBar(renderer, groups.errorBars);
    return this;
  }

  _getViewStyle(): PointStyleName {
    let state = NORMAL_STATE;
    let { fullState } = this;
    const styles = [NORMAL, HOVER, SELECTION, SELECTION];

    if (this._viewCounters.hover) {
      // eslint-disable-next-line no-bitwise -- the value is a bit mask
      state |= HOVER_STATE;
    }

    if (this._viewCounters.selection) {
      // eslint-disable-next-line no-bitwise -- the value is a bit mask
      state |= SELECTED_STATE;
    }

    if (isNoneMode(this.getOptions().selectionMode)) {
      // eslint-disable-next-line no-bitwise -- the value is a bit mask
      fullState &= ~SELECTED_STATE;
    }

    if (isNoneMode(this.getOptions().hoverMode)) {
      // eslint-disable-next-line no-bitwise -- the value is a bit mask
      fullState &= ~HOVER_STATE;
    }

    // eslint-disable-next-line no-bitwise -- the value is a bit mask
    state |= fullState;

    return styles[state];
  }

  applyView(legendCallback?: LegendCallback): void {
    const style = this._getViewStyle();
    this._currentStyle = style;
    if (
      !this.graphic
      && this.getMarkerVisibility()
      && this.series.autoHidePointMarkers
      && (style === SELECTION || style === HOVER)
    ) {
      this._drawMarker(this.series.getRenderer(), this.series.getMarkersGroup());
    }
    if (this.graphic) {
      if (this.series.autoHidePointMarkers && style !== SELECTION && style !== HOVER) {
        this.deleteMarker();
      } else {
        if (style === 'normal') {
          this.clearMarker();
        } else {
          this.graphic.toForeground();
        }
        this._updateMarker(true, this._styles[style], undefined, legendCallback);
      }
    }
  }

  setView(style: string): void {
    this._viewCounters[style] += 1;
    this.applyView();
  }

  resetView(style: string): void {
    const viewCounters = this._viewCounters;

    viewCounters[style] -= 1;
    if (viewCounters[style] < 0) { // T661080
      viewCounters[style] = 0;
    }
    this.applyView();
  }

  releaseHoverState(): void {
    if (this.graphic && !this.isSelected()) {
      this.graphic.toBackground();
    }
  }

  select(): void {
    this.series.selectPoint(this);
  }

  clearSelection(): void {
    this.series.deselectPoint(this);
  }

  hover(): void {
    this.series.hoverPoint(this);
  }

  clearHover(): void {
    this.series.clearPointHover();
  }

  showTooltip(): void {
    this.series.showPointTooltip(this);
  }

  hideTooltip(): void {
    this.series.hidePointTooltip(this);
  }

  _checkLabelsChanging(oldType: string, newType: string): boolean {
    const isNewRange = newType.includes('range');
    const isOldRange = oldType.includes('range');

    return (isOldRange && !isNewRange) || (!isOldRange && isNewRange);
  }

  updateOptions(newOptions: PointOptions | null | undefined): void {
    if (!newOptions) {
      return;
    }

    const oldOptions = this._options;
    const { widgetType } = newOptions;
    const oldType = oldOptions && oldOptions.type;
    const newType = newOptions.type;
    const newPointTypeMixin = pointTypes[widgetType][newType];

    if (oldType !== newType) {
      this._needDeletingOnDraw = true;
      this._needClearingOnDraw = false;

      if (oldType) {
        if (this._checkLabelsChanging(oldType, newType)) {
          this.deleteLabel();
        }
        this._resetType(mixins[pointTypes[widgetType][oldType]]);
      }
      this._setType(mixins[newPointTypeMixin]);
    } else {
      this._needDeletingOnDraw = this._needDeletingOnDraw
        || this._checkSymbol(oldOptions, newOptions);
      this._needClearingOnDraw = this._checkCustomize(oldOptions, newOptions);
    }

    this._options = newOptions;

    this._fillStyle();
    this._updateLabelOptions();
  }

  translate(): void {
    if (this.hasValue()) {
      this._translate();
      this.translated = true;
    }
  }

  _checkCustomize(oldOptions: PointOptions, newOptions: PointOptions): boolean | undefined {
    return oldOptions.styles.usePointCustomOptions && !newOptions.styles.usePointCustomOptions;
  }

  _getCustomLabelVisibility(): boolean | null {
    return this._styles.useLabelCustomOptions ? !!this._options.label.visible : null;
  }

  getBoundingRect(): BBox | undefined {
    return this._getGraphicBBox();
  }

  _resetType(methods: PointMixin | undefined): void {
    for (const methodName of Object.keys(methods ?? {})) {
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- drops the mixin methods
      delete this[methodName];
    }
  }

  _setType(methods: PointMixin): void {
    Object.assign(this, methods);
  }

  isInVisibleArea(): boolean {
    return this.inVisibleArea;
  }

  isSelected(): boolean {
    // eslint-disable-next-line no-bitwise -- the value is a bit mask
    return !!(this.fullState & SELECTED_STATE);
  }

  isHovered(): boolean {
    // eslint-disable-next-line no-bitwise -- the value is a bit mask
    return !!(this.fullState & HOVER_STATE);
  }

  getOptions(): PointOptions {
    return this._options;
  }

  animate(
    complete: (() => void) | undefined,
    settings: SvgAttributes,
    partitionDuration?: number,
  ): void {
    if (!this.graphic) {
      if (complete) {
        complete();
      }
      return;
    }
    this.graphic.animate(settings, { partitionDuration }, complete);
  }

  getCoords(min?: boolean): Coords {
    if (!min) {
      return { x: this.x, y: this.y };
    }

    if (!this._options.rotated) {
      return { x: this.x, y: this.minY + (this.y - this.minY ? 0 : 1) };
    }

    return { x: this.minX - (this.x - this.minX ? 0 : 1), y: this.y };
  }

  getDefaultCoords(): Coords {
    return !this._options.rotated
      ? { x: this.x, y: this.defaultY }
      : { x: this.defaultX, y: this.y };
  }

  setDefaultCoords(): void {
    const coords = this.getDefaultCoords();

    this.x = coords.x;
    this.y = coords.y;
  }

  _getVisibleArea(): VisibleArea {
    return this.series.getVisibleArea();
  }

  _getArgTranslator(this: ChartPoint | PolarPoint): Translator2DInstance {
    return this.series.getArgumentAxis().getTranslator();
  }

  _getValTranslator(this: PiePoint): Translator1DInstance;

  _getValTranslator(this: ChartPoint | PolarPoint): Translator2DInstance;

  _getValTranslator(): Translator1DInstance | Translator2DInstance;

  _getValTranslator(): Translator1DInstance | Translator2DInstance {
    return this.series.getValueAxis().getTranslator();
  }

  isArgumentCorrect(): boolean {
    return this.series._argumentChecker(this.argument);
  }

  isValueCorrect(): boolean {
    const valueChecker = this.series._valueChecker;
    return valueChecker(this.getMinValue()) && valueChecker(this.getMaxValue());
  }

  hasValue(): boolean {
    return (
      this.value !== null
      && this.minValue !== null
      && this.isArgumentCorrect()
      && this.isValueCorrect()
    );
  }

  dispose(): void {
    this.deleteMarker();
    this.deleteLabel();
    if (this._errorBar) {
      this._errorBar.dispose();
    }
    // @ts-expect-error dispose() drops the references
    this._options = null;
    // @ts-expect-error dispose() drops the references
    this._styles = null;
    // @ts-expect-error dispose() drops the references
    this.series = null;
    // @ts-expect-error dispose() drops the references
    this._errorBar = null;
  }

  getTooltipFormatObject(
    tooltip: TooltipInstance,
    stackPoints?: WidgetPoint[] | false,
  ): PointFormatObject {
    const tooltipFormatObject = this._getFormatObject(tooltip);
    const sharedTooltipValuesArray: string[] = [];
    const tooltipStackPointsFormatObject: PointFormatObject[] = [];

    if (stackPoints) {
      stackPoints.forEach((point) => {
        if (!point.isVisible()) return;
        const formatObject = point._getFormatObject(tooltip);
        tooltipStackPointsFormatObject.push(formatObject);
        sharedTooltipValuesArray.push(`${formatObject.seriesName}: ${formatObject.valueText}`);
      });

      extend(tooltipFormatObject, {
        points: tooltipStackPointsFormatObject,
        valueText: sharedTooltipValuesArray.join('\n'),
        stackName: this.series.getStackName() || null,
      });
    }

    const { aggregationInfo } = this;
    if (aggregationInfo) {
      const axis = this.series.getArgumentAxis();
      const rangeText = (axis as AxisInstance).formatRange(
        aggregationInfo.intervalStart,
        aggregationInfo.intervalEnd,
        aggregationInfo.aggregationInterval,
        tooltip.getOptions().argumentFormat,
      );

      if (rangeText) {
        tooltipFormatObject.valueText += `\n${rangeText}`;
      }
    }
    return tooltipFormatObject;
  }

  setHole(holeValue: ThemeValue, position: string): void {
    const minValue = isFinite(this.minValue) ? this.minValue : 0;
    if (_isDefined(holeValue)) {
      if (position === 'left') {
        this.leftHole = this.value - holeValue;
        this.minLeftHole = minValue - holeValue;
      } else {
        this.rightHole = this.value - holeValue;
        this.minRightHole = minValue - holeValue;
      }
    }
  }

  resetHoles(): void {
    this.leftHole = null;
    this.minLeftHole = null;
    this.rightHole = null;
    this.minRightHole = null;
  }

  getLabel(): PointLabel {
    return this._label;
  }

  getLabels(): PointLabel[] {
    return [this._label];
  }

  getCenterCoord(): Coords {
    return {
      x: this.x,
      y: this.y,
    };
  }
};
mixins.symbolPoint = symbolPoint;
mixins.barPoint = barPoint;
mixins.bubblePoint = bubblePoint;
mixins.piePoint = piePoint;
mixins.rangeSymbolPoint = rangeSymbolPoint;
mixins.rangeBarPoint = rangeBarPoint;
mixins.candlestickPoint = candlestickPoint;
mixins.stockPoint = stockPoint;
mixins.polarSymbolPoint = polarSymbolPoint;
mixins.polarBarPoint = polarBarPoint;

Object.assign(Point.prototype, {
  hasCoords: _noop,
  correctPosition: _noop,
  correctRadius: _noop,
  correctLabelRadius: _noop,
  getCrosshairData: _noop,
  getPointRadius: _noop,
  _populatePointShape: _noop,
  _checkSymbol: _noop,
  getMarkerCoords: _noop,
  hide: _noop,
  show: _noop,
  hideMarker: _noop,
  setInvisibility: _noop,
  clearVisibility: _noop,
  isVisible: _noop,
  resetCorrection: _noop,
  correctValue: _noop,
  resetValue: _noop,
  setPercentValue: _noop,
  correctCoordinates: _noop,
  coordsIn: _noop,
  getTooltipParams: _noop,
  applyWordWrap: _noop,
  setLabelTrackerData: _noop,
  updateLabelCoord: _noop,
  drawLabel: _noop,
  correctLabelPosition: _noop,
  getMinValue: _noop,
  getMaxValue: _noop,
  _drawErrorBar: _noop,
  getMarkerVisibility: _noop,
});

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_Point(value: typeof Point): void {
  Point = value;
}
/// #ENDDEBUG
