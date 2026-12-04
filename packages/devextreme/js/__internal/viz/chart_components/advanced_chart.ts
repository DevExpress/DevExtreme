import { noop as _noop } from '@ts/core/utils/common';
import { extend as _extend } from '@ts/core/utils/extend';
import { reverseEach as _reverseEach } from '@ts/core/utils/iterator';
import { isDefined as _isDefined, type as getType } from '@ts/core/utils/type';
import type { AxisInstance } from '@ts/viz/axes/base_axis';
import { Axis } from '@ts/viz/axes/base_axis';
import type { GroupsData, SeriesDataTypes } from '@ts/viz/components/data_validator';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import { setupWidgetPrototype } from '@ts/viz/core/helpers';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import { SeriesFamily } from '@ts/viz/core/series_family';
import type { Canvas, Coords, Size } from '@ts/viz/core/types';
import type { MarginOptions, Pane as PaneSize } from '@ts/viz/core/utils';
import {
  convertVisualRangeObject, map as _map,
  mergeMarginOptions, rangesAreEqual, setCanvasValues, unique,
} from '@ts/viz/core/utils';
import type { ChartSeries, LegendCallback } from '@ts/viz/series/base_series';
import rangeDataCalculator from '@ts/viz/series/helpers/range_data_calculator';
import { Range } from '@ts/viz/translators/range';
import { areCanvasesDifferent, floorCanvasDimensions } from '@ts/viz/utils';

import type { LegendTarget } from './base_chart';
import { BaseChart } from './base_chart';

const { isArray } = Array;

const DEFAULT_AXIS_NAME = 'defaultAxisName';
const FONT = 'font';
const COMMON_AXIS_SETTINGS = 'commonAxisSettings';
const DEFAULT_PANE_NAME = 'default';
const VISUAL_RANGE = 'VISUAL_RANGE';

export interface Pane extends PaneSize {
  [key: string]: ThemeValue;
  name: string;
  canvas: Canvas;
}

type PanesClipRects = Record<string, (SvgElementInstance | null | undefined)[]>;

interface AxisBasis {
  axis?: AxisInstance;
  options?: ThemeValue;
}

type AxisTypes = Pick<SeriesDataTypes, 'argumentAxisType' | 'argumentType' | 'valueAxisType' | 'valueType'>;

function returnFalse(): boolean {
  return false;
}

type AxisUserOptions = Record<string, ThemeValue>;

function prepareAxis(axisOptions: AxisUserOptions | AxisUserOptions[]): AxisUserOptions[] {
  if (isArray(axisOptions)) {
    const list: AxisUserOptions[] = axisOptions;
    return list.length === 0 ? [{}] : list;
  }
  return [axisOptions];
}

function processBubbleMargin(marginOptions: MarginOptions, bubbleSize: number): MarginOptions {
  if (marginOptions.processBubbleSize) {
    marginOptions.size = bubbleSize;
  }
  return marginOptions;
}

function estimateBubbleSize(
  size: Size,
  panesCount: number,
  maxSize: number,
  rotated: boolean,
): number {
  const width = rotated ? size.width / panesCount : size.width;
  const height = rotated ? size.height : size.height / panesCount;

  return Math.min(width, height) * maxSize;
}

function wrapVisualRange(
  fullName: string,
  value: ThemeValue,
): Record<string, ThemeValue> | undefined {
  const pathElements = fullName.split('.');
  const destElem = pathElements.at(-1);

  if (destElem === 'endValue' || destElem === 'startValue') {
    return {
      [destElem]: value,
    };
  }
  return undefined;
}

function setAxisVisualRangeByOption(
  arg: ThemeValue,
  axis: AxisInstance,
  isDirectOption: boolean,
  index?: number,
): void {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let options: { skipEventRising?: boolean; allowPartialUpdate?: boolean } | undefined;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let visualRange: ThemeValue;

  if (isDirectOption) {
    visualRange = arg.value;
    options = {
      skipEventRising: true,
    };

    const wrappedVisualRange = wrapVisualRange(arg.fullName, visualRange);
    if (wrappedVisualRange) {
      options = { allowPartialUpdate: true };
      visualRange = wrappedVisualRange;
    }
  } else {
    visualRange = (_isDefined(index) ? arg.value[index] : arg.value).visualRange;
  }
  axis.visualRange(visualRange, options);
}

function getAxisTypes(
  groupsData: GroupsData,
  axis: AxisInstance,
  isArgumentAxes: boolean,
): AxisTypes {
  if (isArgumentAxes) {
    return {
      argumentAxisType: groupsData.argumentAxisType,
      argumentType: groupsData.argumentType,
    };
  }
  const { valueAxisType, valueType } = groupsData.groups.find(
    (g) => g.valueAxis === axis,
  ) as GroupsData['groups'][number];
  return { valueAxisType, valueType };
}

/* eslint-disable @typescript-eslint/method-signature-style --
description subclasses define these as methods, which property signatures reject (TS2425) */
/* eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging --
description chart widgets override these prototype members as methods */
export interface AdvancedChart {
  _axesReinitialized: boolean;
  _panesClipRects: PanesClipRects;
  _valueAxes: AxisInstance[];
  defaultPane: string;
  panes: Pane[];
  series: ChartSeries[];
  skipOptionsRollBack: boolean;

  _getVisibleSeries(): ChartSeries[];
  getAllSeries(): ChartSeries[];

  _applyVisualRangeByVirtualAxes(axis: AxisInstance, range?: ThemeValue): boolean;
  _correctValueAxes(needCorrectAxes?: boolean): void;
  _getAxisRenderingOptions(typeSelector: string): ThemeValue;
  _getLayoutTargets(): Pane[];
  _getSeriesForPane(paneName: string): ChartSeries[];
  _prepareAxisOptions(typeSelector: string, userOptions: ThemeValue, rotated?: boolean): ThemeValue;
}
/* eslint-enable @typescript-eslint/method-signature-style */

/* eslint-disable-next-line @typescript-eslint/no-unsafe-declaration-merging --
description chart widgets override these prototype members as methods */
export class AdvancedChart extends BaseChart {
  _initCore(): void {
    this._panesClipRects = {};
    super._initCore();
  }

  _disposeCore(): void {
    const disposeObjectsInArray = this._disposeObjectsInArray;
    const panesClipRects = this._panesClipRects;

    super._disposeCore();
    disposeObjectsInArray.call(panesClipRects, 'fixed');
    disposeObjectsInArray.call(panesClipRects, 'base');
    disposeObjectsInArray.call(panesClipRects, 'wide');
    Object.assign(this, { _panesClipRects: null });
    this._labelsAxesGroup.linkOff();
    this._labelsAxesGroup.dispose();
    Object.assign(this, { _labelsAxesGroup: null });
  }

  _dispose(): void {
    const disposeObjectsInArray = this._disposeObjectsInArray;

    super._dispose();

    Object.assign(this, { panes: null });
    if (this._legend) {
      this._legend.dispose();
      Object.assign(this, { _legend: null });
    }
    disposeObjectsInArray.call(this, 'panesBackground');
    disposeObjectsInArray.call(this, 'seriesFamilies');
    this._disposeAxes();
  }

  _createPanes(): Pane[] | undefined {
    this._cleanPanesClipRects('fixed');
    this._cleanPanesClipRects('base');
    this._cleanPanesClipRects('wide');
    return undefined;
  }

  _cleanPanesClipRects(clipArrayName: string): void {
    const clipArray = this._panesClipRects[clipArrayName];
    (clipArray || []).forEach((clipRect) => {
      clipRect?.dispose();
    });
    this._panesClipRects[clipArrayName] = [];
  }

  _getElementsClipRectID(paneName?: string): string | undefined {
    const clipShape = this._panesClipRects.fixed[this._getPaneIndex(paneName)];
    return clipShape?.id;
  }

  _getPaneIndex(paneName?: string): number {
    const name = paneName || DEFAULT_PANE_NAME;

    return this.panes.findIndex((pane) => pane.name === name);
  }

  _updateSize(forceUpdateCanvas?: boolean): void {
    super._updateSize();

    if (forceUpdateCanvas && areCanvasesDifferent(this.__currentCanvas, this._canvas)) {
      this.__currentCanvas = floorCanvasDimensions(this._canvas);
    }

    setCanvasValues(this._canvas);
  }

  _reinitAxes(): void {
    this.panes = this._createPanes() as Pane[];
    this._populateAxes();
    this._axesReinitialized = true;
  }

  _populateAxes(): void {
    const { panes } = this;
    const rotated = this._isRotated();
    const argumentAxesOptions = prepareAxis(this.option('argumentAxis') || {})[0];
    const valueAxisOption = this.option('valueAxis');
    const valueAxesOptions = prepareAxis(valueAxisOption || {});
    let argumentAxesPopulatedOptions: ThemeValue[] = [];
    const valueAxesPopulatedOptions: ThemeValue[] = [];
    const axisNames: string[] = [];
    let valueAxesCounter = 0;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let paneWithNonVirtualAxis: string;
    const crosshairMargins = this._getCrosshairMargins();

    function getNextAxisName(): string {
      const name = DEFAULT_AXIS_NAME + String(valueAxesCounter);
      valueAxesCounter += 1;
      return name;
    }

    if (rotated) {
      paneWithNonVirtualAxis = argumentAxesOptions.position === 'right' ? panes[panes.length - 1].name : panes[0].name;
    } else {
      paneWithNonVirtualAxis = argumentAxesOptions.position === 'top' ? panes[0].name : panes[panes.length - 1].name;
    }

    argumentAxesPopulatedOptions = _map(panes, (pane): ThemeValue => {
      const virtual = pane.name !== paneWithNonVirtualAxis;
      return this._populateAxesOptions(
        'argumentAxis',
        argumentAxesOptions,
        {
          pane: pane.name,
          name: null,
          optionPath: 'argumentAxis',
          crosshairMargin: rotated ? crosshairMargins.x : crosshairMargins.y,
        },
        rotated,
        virtual,
      );
    });

    valueAxesOptions.forEach((axisOptions, priority) => {
      let axisPanes: (string | undefined)[] = [];
      const { name } = axisOptions;

      if (name && axisNames.includes(name)) {
        this._incidentOccurred('E2102');
        return;
      }
      if (name) {
        axisNames.push(name);
      }

      if (axisOptions.pane) {
        axisPanes.push(axisOptions.pane);
      }
      if (axisOptions.panes?.length) {
        axisPanes = axisPanes.concat(axisOptions.panes.slice(0));
      }
      axisPanes = unique(axisPanes);
      if (!axisPanes.length) {
        axisPanes.push(undefined);
      }

      axisPanes.forEach((pane) => {
        const optionPath = isArray(valueAxisOption) ? `valueAxis[${String(priority)}]` : 'valueAxis';

        valueAxesPopulatedOptions.push(this._populateAxesOptions('valueAxis', axisOptions, {
          name: name || getNextAxisName(),
          pane,
          priority,
          optionPath,
          crosshairMargin: rotated ? crosshairMargins.y : crosshairMargins.x,
        }, rotated));
      });
    });

    this._redesignAxes(argumentAxesPopulatedOptions, true, paneWithNonVirtualAxis);
    this._redesignAxes(valueAxesPopulatedOptions, false);
  }

  _redesignAxes(
    options: ThemeValue[],
    isArgumentAxes: boolean,
    paneWithNonVirtualAxis?: string,
  ): void {
    const axesBasis: AxisBasis[] = [];
    let axes = isArgumentAxes ? this._argumentAxes : this._valueAxes;

    options.forEach((opt) => {
      const curAxes = axes?.filter(
        (a) => a.name === opt.name
          && ((!_isDefined(opt.pane) && this.panes.some((p) => p.name === a.pane))
            || a.pane === opt.pane),
      );
      if (curAxes?.length) {
        curAxes.forEach((axis) => {
          const axisTypes = getAxisTypes(this._groupsData, axis, isArgumentAxes);// T891599
          axis.updateOptions(opt);
          if (isArgumentAxes) {
            axis.setTypes(axisTypes.argumentAxisType, axisTypes.argumentType, 'argumentType');
          } else {
            axis.setTypes(axisTypes.valueAxisType, axisTypes.valueType, 'valueType');
          }
          axis.validate();
          axesBasis.push({ axis });
        });
      } else {
        axesBasis.push({ options: opt });
      }
    });

    if (axes) {
      _reverseEach(axes, (index, axis) => {
        if (!axesBasis.some((basis) => basis.axis && basis.axis === axis)) {
          this._disposeAxis(index, isArgumentAxes);
        }
      });
    } else if (isArgumentAxes) {
      axes = [];
      this._argumentAxes = axes;
    } else {
      axes = [];
      this._valueAxes = axes;
    }

    axesBasis.forEach((basis) => {
      let axis = basis.axis as AxisInstance;
      if (basis.axis && isArgumentAxes) {
        basis.axis.isVirtual = basis.axis.pane !== paneWithNonVirtualAxis;
      } else if (basis.options) {
        axis = this._createAxis(
          isArgumentAxes,
          basis.options,
          isArgumentAxes ? basis.options.pane !== paneWithNonVirtualAxis : undefined,
        );
        axes.push(axis);
      }
      axis.applyVisualRangeSetter(this._getVisualRangeSetter());
    });
  }

  _disposeAxis(index: number, isArgumentAxis: boolean): void {
    const axes = isArgumentAxis ? this._argumentAxes : this._valueAxes;
    const axis = axes[index];

    if (!axis) return;

    axis.dispose();
    axes.splice(index, 1);
  }

  _disposeAxes(): void {
    const disposeObjectsInArray = this._disposeObjectsInArray;
    disposeObjectsInArray.call(this, '_argumentAxes');
    disposeObjectsInArray.call(this, '_valueAxes');
  }

  _appendAdditionalSeriesGroups(): void {
    this._crosshairCursorGroup.linkAppend();
    // this._legendGroup.linkAppend();
    if (this._scrollBar) {
      // TODO: Must be appended in the same place where removed (chart)
      this._scrollBarGroup.linkAppend();
    }
  }

  _getLegendTargets(): LegendTarget[] {
    return (this.series || []).map((s) => {
      const item = this._getLegendOptions(s);
      item.legendData.series = s;
      if (!s.getOptions().showInLegend) {
        item.legendData.visible = false;
      }
      return item;
    });
  }

  _seriesPopulatedHandlerCore(): void {
    this._processSeriesFamilies();
    this._processValueAxisFormat();
  }

  _renderTrackers(): void {
    for (const series of this.series) {
      series.drawTrackers();
    }
    // TODO we don't need it
    // if (that._legend) {
    //    legendHasInsidePosition && that._legendGroup.append(that._renderer.root);
    // }
  }

  _specialProcessSeries(): void {
    this._processSeriesFamilies();
  }

  _processSeriesFamilies(): void {
    const types: string[] = [];
    const families: InstanceType<typeof SeriesFamily>[] = [];
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
    let paneSeries: ChartSeries[];
    const themeManager = this._themeManager;
    const negativesAsZeroes = themeManager.getOptions('negativesAsZeroes');
    const negativesAsZeros = themeManager.getOptions('negativesAsZeros'); // misspelling case
    const familyOptions = {
      minBubbleSize: themeManager.getOptions('minBubbleSize'),
      maxBubbleSize: themeManager.getOptions('maxBubbleSize'),
      barGroupPadding: themeManager.getOptions('barGroupPadding'),
      barGroupWidth: themeManager.getOptions('barGroupWidth'),
      negativesAsZeroes: _isDefined(negativesAsZeroes) ? negativesAsZeroes : negativesAsZeros,
    };

    if (this.seriesFamilies?.length) {
      this.seriesFamilies.forEach((family) => {
        family.updateOptions(familyOptions);
        family.adjustSeriesValues();
      });
      return;
    }

    this.series.forEach((item) => {
      if (!types.includes(item.type)) {
        types.push(item.type);
      }
    });

    this._getLayoutTargets().forEach((pane) => {
      paneSeries = this._getSeriesForPane(pane.name);

      types.forEach((type) => {
        const family = new SeriesFamily({
          type,
          pane: pane.name,
          minBubbleSize: familyOptions.minBubbleSize,
          maxBubbleSize: familyOptions.maxBubbleSize,
          barGroupPadding: familyOptions.barGroupPadding,
          barGroupWidth: familyOptions.barGroupWidth,
          negativesAsZeroes: familyOptions.negativesAsZeroes,
          rotated: this._isRotated(),
        });

        family.add(paneSeries);
        family.adjustSeriesValues();
        families.push(family);
      });
    });
    this.seriesFamilies = families;
  }

  _updateSeriesDimensions(): void {
    const seriesFamilies = this.seriesFamilies || [];

    for (const family of seriesFamilies) {
      family.updateSeriesValues();
      family.adjustSeriesDimensions();
    }
  }

  _getLegendCallBack(series: ChartSeries): LegendCallback | undefined {
    return this._legend?.getActionCallback(series);
  }

  _appendAxesGroups(): void {
    this._stripsGroup.linkAppend();
    this._gridGroup.linkAppend();
    this._axesGroup.linkAppend();
    this._labelsAxesGroup.linkAppend();
    this._constantLinesGroup.linkAppend();
    this._stripLabelAxesGroup.linkAppend();
    this._scaleBreaksGroup.linkAppend();
  }

  _populateMarginOptions(): void {
    const bubbleSize = estimateBubbleSize(this.getSize(), this.panes.length, this._themeManager.getOptions('maxBubbleSize'), this._isRotated());
    let argumentMarginOptions: MarginOptions = {};

    this._valueAxes.forEach((valueAxis) => {
      const groupSeries = this.series.filter((series) => series.getValueAxis() === valueAxis);
      let marginOptions: MarginOptions = {};

      groupSeries.forEach((series) => {
        if (series.isVisible()) {
          const seriesMarginOptions = processBubbleMargin(series.getMarginOptions(), bubbleSize);

          marginOptions = mergeMarginOptions(marginOptions, seriesMarginOptions);
          argumentMarginOptions = mergeMarginOptions(argumentMarginOptions, seriesMarginOptions);
        }
      });

      valueAxis.setMarginOptions(marginOptions);
    });

    this._argumentAxes.forEach((a) => a.setMarginOptions(argumentMarginOptions));
  }

  _populateBusinessRange(updatedAxis?: AxisInstance, keepRange?: boolean): void {
    const rotated = this._isRotated();
    const series = this._getVisibleSeries();
    const argRanges: Record<string, InstanceType<typeof Range>> = {};
    const commonArgRange = new Range({ rotated: !!rotated });
    const getPaneName = (axis: AxisInstance): string => axis.pane || DEFAULT_PANE_NAME;

    this.panes.forEach((p) => {
      argRanges[p.name] = new Range({ rotated: !!rotated });
    });

    this._valueAxes.forEach((valueAxis) => {
      const groupRange = new Range({
        rotated: !!rotated,
        pane: valueAxis.pane,
        axis: valueAxis.name,
      });
      const groupSeries = series.filter(
        (singleSeries) => singleSeries.getValueAxis() === valueAxis,
      );

      groupSeries.forEach((singleSeries) => {
        const seriesRange = singleSeries.getRangeData();

        groupRange.addRange(seriesRange.val);
        argRanges[getPaneName(valueAxis)].addRange(seriesRange.arg);
      });

      if (!updatedAxis || (updatedAxis && groupSeries.length && valueAxis === updatedAxis)) {
        valueAxis.setGroupSeries(groupSeries);
        valueAxis.setBusinessRange(
          groupRange,
          this._axesReinitialized || keepRange,
          this._argumentAxes[0]._lastVisualRangeUpdateMode,
        );
      }
    });

    if (!updatedAxis || (updatedAxis && series.length)) {
      Object.keys(argRanges).forEach((p) => commonArgRange.addRange(argRanges[p]));
      const commonInterval = commonArgRange.interval;
      this._argumentAxes.forEach((a) => {
        const currentInterval = argRanges[getPaneName(a)].interval ?? commonInterval; // T956425
        a.setBusinessRange(
          new Range({ ...commonArgRange, interval: currentInterval }),
          this._axesReinitialized,
          undefined,
          this._groupsData.categories,
        );
      });
    }

    this._populateMarginOptions();
  }

  getArgumentAxis(): AxisInstance {
    return (this._argumentAxes || []).find((a) => !a.isVirtual) as AxisInstance;
  }

  getValueAxis(name?: string): AxisInstance | undefined {
    return (this._valueAxes || []).find(
      _isDefined(name)
        ? (a): boolean => a.name === name
        : (a): boolean => a.pane === this.defaultPane,
    );
  }

  _getGroupsData(): GroupsData {
    const groups: GroupsData['groups'] = [];

    this._valueAxes.forEach((axis) => {
      groups.push({
        series: this.series.filter((series) => series.getValueAxis() === axis),
        valueAxis: axis,
        valueOptions: axis.getOptions(),
      });
    });

    return {
      groups,
      argumentAxes: this._argumentAxes,
      argumentOptions: this._argumentAxes[0].getOptions(),
    };
  }

  _groupSeries(): void {
    this._correctValueAxes(false);
    this._groupsData = this._getGroupsData();
  }

  _processValueAxisFormat(): void {
    const axesWithFullStackedFormat: AxisInstance[] = [];

    this.series.forEach((series) => {
      const axis = series.getValueAxis();
      if (series.isFullStackedSeries()) {
        axis.setPercentLabelFormat();
        axesWithFullStackedFormat.push(axis);
      }
    });

    this._valueAxes.forEach((axis) => {
      if (!axesWithFullStackedFormat.includes(axis)) {
        axis.resetAutoLabelFormat(); // B239299
      }
    });
  }

  _populateAxesOptions(
    typeSelector: string,
    userOptions: ThemeValue,
    axisOptions: ThemeValue,
    rotated?: boolean,
    virtual?: boolean,
  ): ThemeValue {
    const preparedUserOptions = this._prepareStripsAndConstantLines(
      typeSelector,
      userOptions,
      rotated,
    );
    const options = _extend(
      true,
      {},
      preparedUserOptions,
      axisOptions,
      this._prepareAxisOptions(typeSelector, preparedUserOptions, rotated),
    );
    if (virtual) {
      options.visible = false;
      options.tick.visible = false;
      options.minorTick.visible = false;
      options.label.visible = false;
      options.title = {};
    }

    return options;
  }

  _getValFilter(series: ChartSeries): (value?: ThemeValue) => boolean {
    return rangeDataCalculator.getViewPortFilter(series.getValueAxis().visualRange() || {});
  }

  _createAxis(isArgumentAxes: boolean, options: ThemeValue, virtual?: boolean): AxisInstance {
    const typeSelector = isArgumentAxes ? 'argumentAxis' : 'valueAxis';
    const renderingSettings = _extend({
      renderer: this._renderer,
      incidentOccurred: this._incidentOccurred,
      eventTrigger: this._eventTrigger,
      axisClass: isArgumentAxes ? 'arg' : 'val',
      widgetClass: 'dxc',
      stripsGroup: this._stripsGroup,
      stripLabelAxesGroup: this._stripLabelAxesGroup,
      constantLinesGroup: this._constantLinesGroup,
      scaleBreaksGroup: this._scaleBreaksGroup,
      axesContainerGroup: this._axesGroup,
      labelsAxesGroup: this._labelsAxesGroup,
      gridGroup: this._gridGroup,
      isArgumentAxis: isArgumentAxes,
      getTemplate: (template: ThemeValue): ThemeValue => this._getTemplate(template),
    }, this._getAxisRenderingOptions(typeSelector));
    const axis = new Axis(renderingSettings);
    axis.updateOptions(options);
    axis.isVirtual = virtual;

    return axis;
  }

  _applyCustomVisualRangeOption(axis: AxisInstance, range?: ThemeValue): void {
    if (axis.getOptions().optionPath) {
      this._parseVisualRangeOption(`${axis.getOptions().optionPath}.visualRange`, range);
    }
  }

  _getVisualRangeSetter(): (
    axis: AxisInstance,
    settings: { skipEventRising?: boolean; range: ThemeValue },
  ) => void {
    return (axis, { skipEventRising, range }) => {
      this._applyCustomVisualRangeOption(axis, range);
      axis.setCustomVisualRange(range);

      axis.skipEventRising = skipEventRising;

      if (!this._applyVisualRangeByVirtualAxes(axis, range)) {
        if (this._applyingChanges) {
          this._change_VISUAL_RANGE();
        } else {
          this._requestChange([VISUAL_RANGE]);
        }
      }
    };
  }

  _getTrackerSettings(): ThemeValue {
    return _extend(super._getTrackerSettings(), {
      argumentAxis: this.getArgumentAxis(),
    });
  }

  _prepareStripsAndConstantLines(
    typeSelector: string,
    userOptions: ThemeValue,
    rotated?: boolean,
  ): ThemeValue {
    const themedOptions = this._themeManager.getOptions(typeSelector, userOptions, rotated);
    if (themedOptions.strips) {
      themedOptions.strips.forEach((line, i) => {
        themedOptions.strips[i] = _extend(true, {}, themedOptions.stripStyle, line);
      });
    }
    if (themedOptions.constantLines) {
      themedOptions.constantLines.forEach((line, i) => {
        themedOptions.constantLines[i] = _extend(true, {}, themedOptions.constantLineStyle, line);
      });
    }
    return themedOptions;
  }

  refresh(): void {
    this._disposeAxes();
    super.refresh();
  }

  _layoutAxes(drawAxes: (needSpace?: ThemeValue) => void): void {
    drawAxes();
    const needSpace = this.checkForMoreSpaceForPanesCanvas();

    if (needSpace) {
      const rect = this._rect.slice();
      const size = this._layout.backward(rect, rect, [needSpace.width, needSpace.height]);
      needSpace.width = Math.max(0, size[0]);
      needSpace.height = Math.max(0, size[1]);
      this._canvas = this._createCanvasFromRect(rect);

      drawAxes(needSpace);
    }
  }

  checkForMoreSpaceForPanesCanvas(): ThemeValue {
    return this
      .layoutManager
      .needMoreSpaceForPanesCanvas(this._getLayoutTargets(), this._isRotated());
  }

  _parseVisualRangeOption(fullName: string, value: ThemeValue): void {
    let visualRange = value;
    const name = fullName.split(/[.[]/)[0];
    const indexMatch = fullName.match(/\d+/g);
    const index = _isDefined(indexMatch) ? parseInt(indexMatch[0], 10) : null;

    if (fullName.split('.').indexOf('visualRange') > 0) {
      if (getType(visualRange) !== 'object') {
        visualRange = wrapVisualRange(fullName, visualRange) ?? visualRange;
      }
      this._setCustomVisualRange(name, index, visualRange);
    } else if ((getType(visualRange) === 'object' || isArray(visualRange)) && name.indexOf('Axis') > 0 && JSON.stringify(visualRange).indexOf('visualRange') > 0) {
      if (_isDefined(visualRange.visualRange)) {
        this._setCustomVisualRange(name, index, visualRange.visualRange);
      } else if (isArray(visualRange)) {
        visualRange.forEach((a, i) => {
          if (_isDefined(a.visualRange)) {
            this._setCustomVisualRange(name, i, a.visualRange);
          }
        });
      }
    }
  }

  _setCustomVisualRange(axesName: string, index: number | null, value: ThemeValue): void {
    const options = this._options.silent(axesName);

    if (!options) {
      return;
    }

    if (!_isDefined(index)) {
      options._customVisualRange = value;
    } else {
      options[index]._customVisualRange = value;
    }

    this._axesReinitialized = true;
  }

  _raiseZoomEndHandlers(): void {
    this._valueAxes.forEach((axis) => { axis.handleZoomEnd(); });
  }

  _setOptionsByReference(): void {
    super._setOptionsByReference();

    _extend(this._optionsByReference, {
      'valueAxis.visualRange': true,
    });
  }

  _notifyOptionChanged(option: string, value: ThemeValue, previousValue?: ThemeValue): void {
    super._notifyOptionChanged(option, value, previousValue);
    if (!this._optionChangedLocker) {
      this._parseVisualRangeOption(option, value);
    }
  }

  _notifyVisualRange(): void {
    this._valueAxes.forEach((axis) => {
      const axisPath = axis.getOptions().optionPath;
      if (axisPath) {
        const path = `${axisPath}.visualRange`;
        const visualRange = convertVisualRangeObject(
          axis.visualRange(),
          !isArray(this.option(path)),
        );

        if (!axis.skipEventRising || !rangesAreEqual(visualRange, this.option(path))) {
          if (!this.option(axisPath) && axisPath !== 'valueAxis') {
            this.option(axisPath, {
              name: axis.name,
              visualRange,
            });
          } else {
            this.option(path, visualRange);
          }
        } else {
          axis.skipEventRising = null;
        }
      }
    });
  }

  _notify(): void {
    super._notify();
    this._axesReinitialized = false;

    if (this.option('disableTwoWayBinding') !== true) { // for dashboards T732396
      this.skipOptionsRollBack = true;// T1037806
      this._notifyVisualRange();
      this.skipOptionsRollBack = false;
    }
  }

  _getAxesForScaling(): AxisInstance[] {
    return this._valueAxes;
  }

  _getAxesByOptionPath(
    arg: ThemeValue,
    isDirectOption: boolean,
    optionName: string,
  ): AxisInstance[] {
    const sourceAxes = this._getAxesForScaling();
    let axes: AxisInstance[] = [];

    if (isDirectOption) {
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let axisPath: string | undefined;
      if (arg.fullName) {
        axisPath = arg.fullName.slice(0, arg.fullName.indexOf('.'));
      }
      axes = sourceAxes.filter((a) => a.getOptions().optionPath === axisPath);
    } else if (getType(arg.value) === 'object') {
      axes = sourceAxes.filter((a) => a.getOptions().optionPath === arg.name);
    } else if (isArray(arg.value)) {
      arg.value.forEach((v, index) => {
        const axis = sourceAxes.filter((a) => a.getOptions().optionPath === `${arg.name}[${index}]`)[0];
        if (_isDefined(v[optionName]) && _isDefined(axis)) {
          axes[index] = axis;
        }
      });
    }

    return axes;
  }

  _optionChanged(arg: ThemeValue): void {
    if (!this._optionChangedLocker) {
      const optionName = 'visualRange';
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let isDirectOption: boolean | undefined;
      if (arg.fullName.split('.').indexOf(optionName) > 0) {
        isDirectOption = true;
      } else if (this.getPartialChangeOptionsName(arg).includes(optionName)) {
        isDirectOption = false;
      }

      if (_isDefined(isDirectOption)) {
        const axes = this._getAxesByOptionPath(arg, isDirectOption, optionName);

        if (axes && (axes.length > 1 || isArray(arg.value))) {
          axes.forEach((a, index) => {
            setAxisVisualRangeByOption(arg, a, isDirectOption, index);
          });
        } else if (axes?.length === 1) {
          setAxisVisualRangeByOption(arg, axes[0], isDirectOption);
        }
      }
    }
    super._optionChanged(arg);
  }

  _change_FULL_RENDER(): void {
    super._change_FULL_RENDER();
    if (this._changes.has(VISUAL_RANGE)) {
      this._raiseZoomEndHandlers();
    }
  }

  _change_VISUAL_RANGE(): void {
    this._recreateSizeDependentObjects(false);
    if (!this._changes.has('FULL_RENDER')) {
      const resizePanesOnZoom = this.option('resizePanesOnZoom');
      this._doRender({
        force: true,
        drawTitle: false,
        drawLegend: false,
        adjustAxes: resizePanesOnZoom ?? (this.option('adjustAxesOnZoom') || false),
        animate: false,
      });
      this._raiseZoomEndHandlers();
    }
  }

  // API

  resetVisualRange(): void {
    this._valueAxes.forEach((axis) => {
      axis.resetVisualRange(false); // T602156
      this._applyCustomVisualRangeOption(axis);
    });
    this._requestChange([VISUAL_RANGE]);
  }

  _getCrosshairMargins(): Coords {
    return { x: 0, y: 0 };
  }
}

setupWidgetPrototype(AdvancedChart, {
  _applyVisualRangeByVirtualAxes: returnFalse,

  _fontFields: [`${COMMON_AXIS_SETTINGS}.label.${FONT}`, `${COMMON_AXIS_SETTINGS}.title.${FONT}`],

  _partialOptionChangesMap: {
    visualRange: VISUAL_RANGE,
    _customVisualRange: VISUAL_RANGE,
    strips: 'REFRESH_AXES',
    constantLines: 'REFRESH_AXES',
  },

  _partialOptionChangesPath: {
    argumentAxis: ['strips', 'constantLines', 'visualRange', '_customVisualRange'],
    valueAxis: ['strips', 'constantLines', 'visualRange', '_customVisualRange'],
  },

  _legendItemTextField: 'name',

  _legendDataField: 'series',

  _adjustSeriesLabels: _noop,

  _correctValueAxes: _noop,
});
