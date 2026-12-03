/* eslint-disable no-plusplus */
import { registerComponent } from '@ts/core/component_registrator';
import { noop as _noop } from '@ts/core/utils/common';
import { extend as _extend } from '@ts/core/utils/extend';
import { each as _each } from '@ts/core/utils/iterator';
import { isNumeric } from '@ts/core/utils/type';
import consts from '@ts/viz/components/consts';
import { plugins as annotationsPlugins } from '@ts/viz/core/annotations';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import { plugins as centerTemplatePlugins } from '@ts/viz/core/center_template';
import { setupWidgetPrototype } from '@ts/viz/core/helpers';
import type { BBox, Canvas, Coords } from '@ts/viz/core/types';
import { getVerticallyShiftedAngularCoords as _getVerticallyShiftedAngularCoords, normalizeAngle } from '@ts/viz/core/utils';
import { Range } from '@ts/viz/translators/range';
import type { Translator1DInstance } from '@ts/viz/translators/translator1d';
import { Translator1D } from '@ts/viz/translators/translator1d';

import type {
  AdaptiveLayoutOptions, LegendTarget, PreparedDrawOptions,
} from './chart_components/base_chart';
import { BaseChart, overlapping } from './chart_components/base_chart';
import type { PieLayout } from './chart_components/layout_manager';
import type { LegendCallback, PieSeries, PieValueAxis } from './series/base_series';
import type { PiePoint } from './series/points/base_point';

interface DividedPoints {
  left: PiePoint[];
  right: PiePoint[];
}

interface SizeGroupLayout {
  x: number;
  y: number;
  radius: number;
  drawOptions?: PieDrawOptions;
}

type PieDrawOptions = PreparedDrawOptions & { sizeGroupLayout?: SizeGroupLayout };

type ShiftFunction = (box: BBox, length: number) => Coords;

interface SeriesByPosition {
  [position: string]: PieSeries[];
  inside: PieSeries[];
  columns: PieSeries[];
  outside: PieSeries[];
}

const { states } = consts;
const seriesSpacing = consts.pieSeriesSpacing;

const OPTIONS_FOR_REFRESH_SERIES = ['startAngle', 'innerRadius', 'segmentsDirection', 'type'];
const NORMAL_STATE = states.normalMark;
const HOVER_STATE = states.hoverMark;
const SELECTED_STATE = states.selectedMark;
const MAX_RESOLVE_ITERATION_COUNT = 5;
const LEGEND_ACTIONS = [
  states.resetItem,
  states.applyHover,
  states.applySelected,
  states.applySelected,
];

function shiftInColumnFunction(box: BBox, length: number): Coords {
  return { x: box.x, y: box.y - length };
}

function dividePoints(series: PieSeries, points?: DividedPoints | null): DividedPoints {
  return series.getVisiblePoints().reduce<DividedPoints>((r, point) => {
    const angle = normalizeAngle(point.middleAngle);
    (angle <= 90 || angle >= 270 ? r.right : r.left).push(point);
    return r;
  }, points || { left: [], right: [] });
}

function resolveOverlappedLabels(
  points: DividedPoints,
  shiftCallback: ShiftFunction,
  inverseDirection: boolean,
  canvas: Canvas,
): boolean {
  let overlapped = false;
  if (inverseDirection) {
    points.left.reverse();
    points.right.reverse();
  }

  overlapped = overlapping.resolveLabelOverlappingInOneDirection(
    points.left,
    canvas,
    false,
    false,
    shiftCallback,
  );
  return overlapping.resolveLabelOverlappingInOneDirection(
    points.right,
    canvas,
    false,
    false,
    shiftCallback,
  ) || overlapped;
}

function getLegendItemAction(points: PiePoint[]): string {
  let state = NORMAL_STATE;

  points.forEach((point) => {
    const seriesOptions = point.series?.getOptions();
    let pointState = point.fullState;

    if (seriesOptions?.hoverMode === 'none') {
      // eslint-disable-next-line no-bitwise -- the value is a bit mask
      pointState &= ~HOVER_STATE;
    }
    if (seriesOptions?.selectionMode === 'none') {
      // eslint-disable-next-line no-bitwise -- the value is a bit mask
      pointState &= ~SELECTED_STATE;
    }

    // eslint-disable-next-line no-bitwise -- the value is a bit mask
    state |= pointState;
  });

  return LEGEND_ACTIONS[state];
}

function correctPercentValue(value: ThemeValue): number | undefined {
  let percentValue = value;
  if (isNumeric(percentValue)) {
    if (percentValue > 1) {
      percentValue = 1;
    } else if (percentValue < 0) {
      percentValue = 0;
    }
  } else {
    percentValue = undefined;
  }
  const percent: number | undefined = percentValue;
  return percent;
}

const pieSizeEqualizer = (function (): {
  queue: (pie: PieChart) => void;
  remove: (pie: PieChart) => void;
} {
  function equalize(group: ThemeValue, allPies: PieChart[]): void {
    const pies = allPies.filter((p) => p._isVisible() && p.getSizeGroup() === group);
    const minRadius = Math.min.apply(null, pies.map((p) => Number(p.getSizeGroupLayout().radius)));
    const minPie = pies.filter((p) => p.getSizeGroupLayout().radius === minRadius);

    pies.forEach((p) => p.render({
      force: true,
      sizeGroupLayout: minPie.length ? minPie[0].getSizeGroupLayout() : {},
    }));
  }

  function removeFromList(list: PieChart[], item: PieChart): PieChart[] {
    return list.filter((li) => li !== item);
  }

  function addToList(list: PieChart[], item: PieChart): PieChart[] {
    return removeFromList(list, item).concat(item);
  }

  let pies: PieChart[] = [];
  let timers: Record<string, ReturnType<typeof setTimeout>> = {};

  return {
    queue(pie): void {
      const group = pie.getSizeGroup();
      pies = addToList(pies, pie);

      clearTimeout(timers[group]);
      // eslint-disable-next-line no-restricted-globals -- waits for all pies of the size group
      timers[group] = setTimeout(() => {
        equalize(group, pies);
      });
    },
    remove(pie): void {
      pies = removeFromList(pies, pie);

      if (!pies.length) {
        timers = {};
      }
    },
  };
}());

class PieChart extends BaseChart {
  declare series: PieSeries[];

  _abstractSeries!: ThemeValue;

  _center!: Coords;

  _innerRadius!: number;

  _sizeGroupLayout!: SizeGroupLayout;

  _layoutManagerOptions(): AdaptiveLayoutOptions {
    return _extend(true, {}, super._layoutManagerOptions(), {
      piePercentage: correctPercentValue(this._themeManager.getOptions('diameter')),
      minPiePercentage: correctPercentValue(this._themeManager.getOptions('minDiameter')),
    });
  }

  _disposeCore(): void {
    pieSizeEqualizer.remove(this);
    super._disposeCore();
  }

  _groupSeries(): void {
    const { series } = this;

    this._groupsData = {
      groups: [{
        series,
        valueOptions: { valueType: 'numeric' },
      }],
      argumentOptions: series[0]?.getOptions(),
    };
  }

  getArgumentAxis(): null {
    return null;
  }

  _getValueAxis(): PieValueAxis {
    const translator = new Translator1D()
      .setCodomain(360, 0);

    return {
      getTranslator(): Translator1DInstance {
        return translator;
      },
      setBusinessRange(range): void {
        translator.setDomain(range.min, range.max);
      },
    };
  }

  _populateBusinessRange(): void {
    this.series.map((series) => {
      const range = new Range();
      range.addRange(series.getRangeData().val);
      series.getValueAxis().setBusinessRange(range);
      return range;
    });
  }

  _specialProcessSeries(): void {
    _each(this.series, (_, singleSeries) => {
      singleSeries.arrangePoints();
    });
  }

  _checkPaneName(): boolean {
    return true;
  }

  _processSingleSeries(singleSeries: PieSeries): void {
    super._processSingleSeries(singleSeries);
    singleSeries.arrangePoints();
  }

  _handleSeriesDataUpdated(): void {
    let maxPointCount = 0;
    this.series.forEach((s) => {
      maxPointCount = Math.max(s.getPointsCount(), maxPointCount);
    });
    this.series.forEach((s) => {
      s.setMaxPointsCount(maxPointCount);
    });
    super._handleSeriesDataUpdated();
  }

  _getLegendOptions(item: PiePoint): LegendTarget {
    const legendItem = super._getLegendOptions(item);
    const { legendData } = legendItem;

    legendData.argument = item.argument;
    legendData.argumentIndex = item.argumentIndex;

    legendData.points = [item];

    return legendItem;
  }

  _getLegendTargets(): LegendTarget[] {
    const itemsByArgument: Record<string, PiePoint[]> = {};

    (this.series || []).forEach((series) => {
      series.getPoints().forEach((point) => {
        const argument = point.argument.valueOf();
        const index = series.getPointsByArg(argument).indexOf(point);
        const key = argument.valueOf().toString() + index;
        itemsByArgument[key] = itemsByArgument[key] || [];
        const argumentCount = itemsByArgument[key].push(point);
        point.index = itemsByArgument[key][argumentCount - 2]
          ? itemsByArgument[key][argumentCount - 2].index
          : Object.keys(itemsByArgument).length - 1;
        point.argumentIndex = index;
      });
    });

    const items: LegendTarget[] = [];
    _each(itemsByArgument, (_, points) => {
      points.forEach((point, index) => {
        if (index === 0) {
          items.push(this._getLegendOptions(point));
          return;
        }
        const item = items[items.length - 1];
        (item.legendData.points as PiePoint[]).push(point);
        if (!item.visible) {
          item.visible = point.isVisible();
        }
      });
    });

    return items;
  }

  _getLayoutTargets(): { canvas: Canvas }[] {
    return [{ canvas: this._canvas }];
  }

  _getLayoutSeries(series: PieSeries[], drawOptions: PieDrawOptions): PieLayout {
    const canvas = this._canvas;
    let drawnLabels = false;

    let layout: PieLayout = this.layoutManager.applyPieChartSeriesLayout(canvas, series, true);
    series.forEach((singleSeries) => {
      singleSeries.correctPosition(layout, canvas);
      drawnLabels = singleSeries.drawLabelsWOPoints() || drawnLabels;
    });

    if (drawnLabels) {
      layout = this.layoutManager.applyPieChartSeriesLayout(
        canvas,
        series,
        Boolean(drawOptions.hideLayoutLabels),
      );
    }

    series.forEach((singleSeries) => {
      singleSeries.hideLabels();
    });

    this._sizeGroupLayout = {
      x: layout.centerX,
      y: layout.centerY,
      radius: layout.radiusOuter,
      drawOptions,
    };

    return layout;
  }

  _getLayoutSeriesForEqualPies(series: PieSeries[], sizeGroupLayout: SizeGroupLayout): PieLayout {
    const canvas = this._canvas;
    const layout = this.layoutManager.applyEqualPieChartLayout(series, sizeGroupLayout);

    series.forEach((s) => {
      s.correctPosition(layout, canvas);
      s.drawLabelsWOPoints();
    });

    this.layoutManager.correctPieLabelRadius(series, layout, canvas);

    return layout;
  }

  _updateSeriesDimensions(drawOptions: PieDrawOptions): void {
    const visibleSeries = this._getVisibleSeries() as PieSeries[];
    const lengthVisibleSeries = visibleSeries.length;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let innerRad: number;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let delta: number;
    const { sizeGroupLayout } = drawOptions;

    if (lengthVisibleSeries) {
      const layout: PieLayout = sizeGroupLayout
        ? this._getLayoutSeriesForEqualPies(visibleSeries, sizeGroupLayout)
        : this._getLayoutSeries(visibleSeries, drawOptions);

      delta = (layout.radiusOuter - layout.radiusInner - seriesSpacing * (lengthVisibleSeries - 1))
        / lengthVisibleSeries;
      innerRad = layout.radiusInner;

      this._setGeometry(layout);

      visibleSeries.forEach((singleSeries) => {
        singleSeries.correctRadius({
          radiusInner: innerRad,
          radiusOuter: innerRad + delta,
        });
        innerRad += delta + seriesSpacing;
      });
    }
  }

  _renderSeries(drawOptions: PieDrawOptions, isRotated: boolean, isLegendInside: boolean): void {
    this._calculateSeriesLayout(drawOptions, isRotated);

    if (!drawOptions.sizeGroupLayout && this.getSizeGroup()) {
      pieSizeEqualizer.queue(this);
      this._clearCanvas();
      return;
    }

    this._renderSeriesElements(drawOptions, isLegendInside);
  }

  _getCenter(): Coords {
    return this._center;
  }

  getInnerRadius(): number {
    return this._innerRadius;
  }

  _getLegendCallBack(): LegendCallback {
    const legend = this._legend;
    const items = this._getLegendTargets().map((i) => i.legendData);

    return (target?: PiePoint): void => {
      items.forEach((data) => {
        const points: PiePoint[] = [];
        const callback = legend.getActionCallback({ index: data.id });

        this.series.forEach((series) => {
          const seriesPoints = series.getPointsByKeys(data.argument, data.argumentIndex);
          points.push(...seriesPoints);
        });

        if (
          target
          && target.argument === data.argument
          && target.argumentIndex === data.argumentIndex
        ) {
          points.push(target);
        }

        callback(getLegendItemAction(points));
      });
    };
  }

  _locateLabels(resolveLabelOverlapping: string): void {
    let iterationCount = 0;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
    let labelsWereOverlapped: unknown;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
    let wordWrapApplied: boolean | undefined;
    do {
      wordWrapApplied = this._adjustSeriesLabels(resolveLabelOverlapping === 'shift');
      labelsWereOverlapped = this._resolveLabelOverlapping(resolveLabelOverlapping);
    } while (
      (labelsWereOverlapped || wordWrapApplied)
      && ++iterationCount < MAX_RESOLVE_ITERATION_COUNT
    );
  }

  _adjustSeriesLabels(moveLabelsFromCenter?: boolean): boolean | undefined {
    return this.series.reduce<boolean | undefined>(
      (r, s) => s.adjustLabels(moveLabelsFromCenter) || r,
      false,
    );
  }

  _resolveLabelOverlappingShift(): boolean {
    const inverseDirection = this.option('segmentsDirection') === 'anticlockwise';
    const seriesByPosition = this.series.reduce<SeriesByPosition>((r, s) => {
      (r[String(s.getOptions().label.position)] || r.outside).push(s);
      return r;
    }, { inside: [], columns: [], outside: [] });
    let labelsOverlapped = false;
    const shiftFunction = (box: BBox, length: number): Coords => _getVerticallyShiftedAngularCoords(
      box,
      -length,
      this._center,
    );

    if (seriesByPosition.inside.length > 0) {
      const pointsToResolve = seriesByPosition.inside.reduce<DividedPoints>((r, singleSeries) => {
        const visiblePoints = singleSeries.getVisiblePoints();
        return visiblePoints.reduce((dividedPoints, point) => {
          dividedPoints.left.push(point);
          return dividedPoints;
        }, r);
      }, { left: [], right: [] });
      labelsOverlapped = resolveOverlappedLabels(
        pointsToResolve,
        shiftInColumnFunction,
        inverseDirection,
        this._canvas,
      ) || labelsOverlapped;
    }

    labelsOverlapped = seriesByPosition.columns.reduce<boolean>(
      (r, singleSeries) => resolveOverlappedLabels(
        dividePoints(singleSeries),
        shiftInColumnFunction,
        inverseDirection,
        this._canvas,
      ) || r,
      labelsOverlapped,
    );

    if (seriesByPosition.outside.length > 0) {
      labelsOverlapped = resolveOverlappedLabels(
        seriesByPosition.outside.reduce<DividedPoints | null>(
          (r, singleSeries) => dividePoints(singleSeries, r),
          null,
        ) as DividedPoints,
        shiftFunction,
        inverseDirection,
        this._canvas,
      ) || labelsOverlapped;
    }
    return labelsOverlapped;
  }

  _setGeometry({ centerX: x, centerY: y, radiusInner }: PieLayout): void {
    this._center = { x, y };
    this._innerRadius = radiusInner;
  }

  _disposeSeries(seriesIndex?: number): void {
    super._disposeSeries(seriesIndex);
    Object.assign(this, { _abstractSeries: null });
  }

  _getExtraOptions(): Record<string, ThemeValue> {
    return {
      startAngle: this.option('startAngle'),
      innerRadius: this.option('innerRadius'),
      segmentsDirection: this.option('segmentsDirection'),
      type: this.option('type'),
    };
  }

  getSizeGroup(): ThemeValue {
    return this._themeManager.getOptions('sizeGroup');
  }

  getSizeGroupLayout(): SizeGroupLayout | Record<string, never> {
    return this._sizeGroupLayout || {};
  }
}

setupWidgetPrototype(PieChart, {
  _themeSection: 'pie',

  _optionChangesMap: {
    diameter: 'REINIT',
    minDiameter: 'REINIT',
    sizeGroup: 'REINIT',
  },

  _applyExtraSettings: _noop,

  _legendDataField: 'point',

  _legendItemTextField: 'argument',

  _applyPointMarkersAutoHiding: _noop,

  _renderTrackers: _noop,

  _trackerType: 'PieTracker',

  _createScrollBar: _noop,

  _updateAxesLayout: _noop,

  _applyClipRects: _noop,

  _appendAdditionalSeriesGroups: _noop,

  _prepareToRender: _noop,

  _isLegendInside: _noop,

  _renderAxes: _noop,

  _shrinkAxes: _noop,

  _isRotated: _noop,

  _seriesPopulatedHandlerCore: _noop,

  _reinitAxes: _noop,

  _correctAxes: _noop,
});
_each(OPTIONS_FOR_REFRESH_SERIES, (_, name) => {
  PieChart.prototype._optionChangesMap[name] = 'REFRESH_SERIES_DATA_INIT';
});

PieChart.addPlugin(centerTemplatePlugins.pieChart);
PieChart.addPlugin(annotationsPlugins.core);
PieChart.addPlugin(annotationsPlugins.pieChart);

registerComponent('dxPieChart', PieChart);

export default PieChart;
