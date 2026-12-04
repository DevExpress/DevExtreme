/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import type { dxChartAnnotationConfig } from '@js/viz/chart';
import type { BaseWidgetAnnotationConfig } from '@js/viz/core/base_widget';
import type { dxPieChartAnnotationConfig } from '@js/viz/pie_chart';
import type { dxPolarChartAnnotationConfig } from '@js/viz/polar_chart';
import type { dxVectorMapAnnotationConfig } from '@js/viz/vector_map';
import { domAdapter } from '@ts/core/dom_adapter';
import { extend } from '@ts/core/utils/extend';
import { isDefined, isFunction } from '@ts/core/utils/type';
import type { EngineEvent } from '@ts/events/core/events_engine';
import eventsEngine from '@ts/events/core/events_engine';
import { end as dragEventEnd, move as dragEventMove, start as dragEventStart } from '@ts/events/drag';
import pointerEvents from '@ts/events/pointer';
import { addNamespace } from '@ts/events/utils/index';
import type { AxisInstance } from '@ts/viz/axes/base_axis';
import type { SeriesInstance } from '@ts/viz/series/base_series';
import type { ProjectionInstance } from '@ts/viz/vector_map/projection.main';

import type BaseWidget from './base_widget';
import type { BaseWidgetInstance } from './base_widget';
import type { PlaqueInstance } from './plaque';
import { Plaque } from './plaque';
import type { SvgAttributes, SvgElementInstance } from './renderers/renderer';
import { Tooltip } from './tooltip';
import type { Canvas, Coords } from './types';
import { patchFontOptions } from './utils';

const { getDocument } = domAdapter;

const EVENT_NS = 'annotations';
const DOT_EVENT_NS = `.${EVENT_NS}`;
const POINTER_ACTION = addNamespace([pointerEvents.down, pointerEvents.move], EVENT_NS);
const POINTER_UP_EVENT_NAME = addNamespace(pointerEvents.up, EVENT_NS);

const DRAG_START_EVENT_NAME = dragEventStart + DOT_EVENT_NS;
const DRAG_EVENT_NAME = dragEventMove + DOT_EVENT_NS;
const DRAG_END_EVENT_NAME = dragEventEnd + DOT_EVENT_NS;

interface PointerEventData extends EngineEvent {
  pageX: number;
  pageY: number;
}

interface AnnotationCoords {
  offsetX?: number;
  offsetY?: number;
  canvas?: Canvas | ReturnType<ProjectionInstance['getCanvas']>;
  x?: number;
  y?: number;
  angle?: number;
  radius?: number;
}

type AnnotationTooltip = InstanceType<typeof Tooltip> & { annotation?: Annotation | null };

type AnnotationConfig = dxChartAnnotationConfig
| dxPolarChartAnnotationConfig
| dxVectorMapAnnotationConfig
| dxPieChartAnnotationConfig;

type AnnotationImage = Exclude<BaseWidgetAnnotationConfig['image'], string | undefined> & {
  location?: string;
};

type AnnotationTemplateItem = Omit<BaseWidgetAnnotationConfig, 'image'> & {
  image?: AnnotationImage;
  cssClass?: string;
};

interface AnnotationData extends
  Pick<dxChartAnnotationConfig, 'type' | 'name' | 'x' | 'y' | 'value' | 'argument' | 'axis' | 'series' | 'offsetX' | 'offsetY'>,
  Pick<dxPolarChartAnnotationConfig, 'radius' | 'angle'>,
  Pick<dxVectorMapAnnotationConfig, 'coordinates'>,
  Pick<dxPieChartAnnotationConfig, 'location'> {
  options: AnnotationConfig;
}

interface Annotation extends AnnotationData {
  plaque: PlaqueInstance;
  _dragOffsetX: number;
  _dragOffsetY: number;
  draw: (widget: AnnotationsHost, group: SvgElementInstance) => void;
  hitTest: (x: number, y: number) => boolean;
  showTooltip: (tooltip: AnnotationTooltip, coords: Coords) => void;
}

interface AnnotationsState {
  items: Annotation[];
  _hideToolTipForDrag: boolean;
  tooltip: AnnotationTooltip;
  hideTooltip: () => void;
  clearItems: () => void;
}

type AnnotationsHost = BaseWidgetInstance & {
  _annotations: AnnotationsState;
  _annotationsGroup: SvgElementInstance;
  _annotationsPointerEventHandler: (event: PointerEventData) => void;
  _buildAnnotations: () => void;
  _clear: () => void;
  _forceAnnotationRender: () => void;
  _getAnnotationCoords: (annotation: Annotation) => AnnotationCoords;
  _getAnnotationStyles: () => SvgAttributes;
  _isAnnotationBounded: (options: AnnotationConfig) => boolean;
  _pullOptions: (options: AnnotationConfig) => Partial<AnnotationData>;
  _renderExtraElements: () => void;
  _setAnnotationTooltipOptions: () => void;
};

type ChartAnnotationsHost = AnnotationsHost & {
  series: SeriesInstance[];
  _argumentAxes: AxisInstance[];
  _getCanvasForPane: (paneName?: string) => Canvas | undefined;
  clearHover: () => void;
  getArgumentAxis: () => AxisInstance;
  getValueAxis: (name?: string) => AxisInstance | undefined;
  hideTooltip: () => void;
};

type PolarChartAnnotationsHost = Omit<ChartAnnotationsHost, 'getValueAxis'> & {
  getValueAxis: () => AxisInstance;
  _calcCanvas: () => Canvas;
  getActualAngle: (angle: number) => number;
  getXYFromPolar: (
    angle: number | undefined,
    radius: number | undefined,
    argument: dxPolarChartAnnotationConfig['argument'],
    value: dxPolarChartAnnotationConfig['value'],
  ) => AnnotationCoords;
};

type VectorMapAnnotationsHost = AnnotationsHost & {
  _annotations: { _offTracker: () => void };
  _projection: ProjectionInstance;
  _tracker: { on: (handlers: Record<string, () => void>) => () => void };
};

type PieChartAnnotationsHost = AnnotationsHost & {
  series: SeriesInstance[];
  getSeriesByName: (name: string) => SeriesInstance | null;
};

function coreAnnotation(
  options: AnnotationConfig,
  contentTemplate: ReturnType<AnnotationsHost['_getTemplate']>,
): Pick<Annotation, 'draw' | 'hitTest' | 'showTooltip'> {
  return {
    draw(this: Annotation, widget: AnnotationsHost, group: SvgElementInstance): void {
      const annotationGroup = widget._renderer.g().append(group)
        .css(patchFontOptions(options.font));

      if (this.plaque) {
        this.plaque.clear();
      }

      this.plaque = new Plaque(
        extend(true, {}, options, { cornerRadius: (options.border || {}).cornerRadius }),
        widget,
        annotationGroup,
        contentTemplate,
        widget._isAnnotationBounded(options),
      );
      this.plaque.draw(widget._getAnnotationCoords(this));

      if (options.allowDragging) {
        annotationGroup
          .on(DRAG_START_EVENT_NAME, { immediate: true }, (e: PointerEventData) => {
            this._dragOffsetX = this.plaque.x - e.pageX;
            this._dragOffsetY = this.plaque.y - e.pageY;
          })
          .on(DRAG_EVENT_NAME, (e: PointerEventData) => {
            this.plaque.move(e.pageX + this._dragOffsetX, e.pageY + this._dragOffsetY);
          }).on(DRAG_END_EVENT_NAME, (e: { offset: Coords }) => {
            this.offsetX = (this.offsetX || 0) + e.offset.x;
            this.offsetY = (this.offsetY || 0) + e.offset.y;
          });
      }
    },
    hitTest(this: Annotation, x: number, y: number): boolean {
      return this.plaque.hitTest(x, y);
    },
    showTooltip(this: Annotation, tooltip: AnnotationTooltip, { x, y }: Coords): void {
      const { options: annotationOptions } = this;
      if (tooltip.annotation !== this) {
        tooltip.setTemplate(annotationOptions.tooltipTemplate);
        const callback = (result: boolean): void => {
          if (result) {
            tooltip.annotation = this;
          }
        };
        callback(
          tooltip.show(
            annotationOptions,
            { x, y },
            { target: annotationOptions },
            annotationOptions.customizeTooltip,
            callback,
          ),
        );
      } else if (!tooltip.isCursorOnTooltip(x, y)) {
        tooltip.move(x, y);
      }
    },
  };
}

function getTemplateFunction(
  options: AnnotationConfig,
  widget: AnnotationsHost,
): AnnotationConfig['template'] {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let template: AnnotationConfig['template'];
  if (options.type === 'text') {
    template = function (item: AnnotationTemplateItem, groupElement: Element): void {
      const text = widget._renderer
        .text(item.text)
        .attr({ class: item.cssClass })
        .append({ element: groupElement });

      if ((item.width ?? 0) > 0 || (item.height ?? 0) > 0) {
        text.setMaxSize(item.width, item.height, {
          wordWrap: item.wordWrap,
          textOverflow: item.textOverflow,
        });
      }
    };
  } else if (options.type === 'image') {
    template = function (item: AnnotationTemplateItem, groupElement: Element): void {
      const {
        width, height, url, location,
      }: Partial<AnnotationImage> = item.image || {};
      const { width: outerWidth, height: outerHeight } = item;
      const imageWidth = outerWidth !== undefined && outerWidth > 0
        ? Math.min(Number(width), outerWidth)
        : width;
      const imageHeight = outerHeight !== undefined && outerHeight > 0
        ? Math.min(Number(height), outerHeight)
        : height;

      widget._renderer
        .image(0, 0, imageWidth, imageHeight, url, location || 'center')
        .append({ element: groupElement });
    };
  } else if (options.type === 'custom') {
    template = options.template;
  }

  return template;
}

function getImageObject(image: BaseWidgetAnnotationConfig['image']): AnnotationImage | undefined {
  return typeof image === 'string' ? { url: image } : image;
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let createAnnotations = function (
  widget: AnnotationsHost,
  items: AnnotationConfig[],
  commonAnnotationSettings: BaseWidgetAnnotationConfig | undefined,
  customizeAnnotation: ((annotation: AnnotationConfig) => AnnotationConfig) | undefined,
  pullOptions: AnnotationsHost['_pullOptions'],
): Annotation[] {
  const commonSettings = commonAnnotationSettings ?? {};
  const commonImageOptions = getImageObject(commonSettings.image);
  return items.reduce((arr: Annotation[], item) => {
    const currentImageOptions = getImageObject(item.image);
    const customizedItem: AnnotationConfig = isFunction(customizeAnnotation)
      ? customizeAnnotation(item)
      : {};
    if (customizedItem) {
      customizedItem.image = getImageObject(customizedItem.image); // T881143
    }

    const options = extend(
      true,
      {},
      commonSettings,
      item,
      { image: commonImageOptions },
      { image: currentImageOptions },
      customizedItem,
    );
    const templateFunction = getTemplateFunction(options, widget);
    const annotation = templateFunction
      && extend(
        true,
        pullOptions(options),
        coreAnnotation(options, widget._getTemplate(templateFunction)),
      );
    if (annotation) {
      arr.push(annotation as Annotation);
    }
    return arr;
  }, []);
};

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- name used by the tests
export const __test_utils = {
  stub_createAnnotations(
    this: { old_createAnnotations: typeof createAnnotations },
    stub: typeof createAnnotations,
  ): void {
    this.old_createAnnotations = createAnnotations;
    createAnnotations = stub;
  },
  restore_createAnnotations(this: { old_createAnnotations: typeof createAnnotations }): void {
    createAnnotations = this.old_createAnnotations;
  },
};
/// #ENDDEBUG

const chartPlugin = {
  name: 'annotations_chart',
  init(): void {},
  dispose(): void {},
  members: {
    _getAnnotationCoords(this: ChartAnnotationsHost, annotation: Annotation): AnnotationCoords {
      const coords: AnnotationCoords = {
        offsetX: annotation.offsetX,
        offsetY: annotation.offsetY,
      };
      const argCoordName = this._options.silent('rotated') ? 'y' : 'x';
      const valCoordName = this._options.silent('rotated') ? 'x' : 'y';
      const argAxis = this.getArgumentAxis();
      const argument = argAxis.validateUnit(annotation.argument);
      let axis = this.getValueAxis(annotation.axis);
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let series;
      let pane = axis?.pane;

      if (annotation.series) {
        [series] = this.series.filter((s) => s.name === annotation.series);
        axis = series?.getValueAxis();
        if (isDefined(axis)) {
          pane = axis.pane;
        }
      }

      if (isDefined(argument)) {
        if (series) {
          const center = series.getPointCenterByArg(argument);
          if (center) {
            coords[argCoordName] = center[argCoordName];
          }
        } else {
          coords[argCoordName] = argAxis.getTranslator().translate(argument);
        }
        if (!isDefined(pane)) {
          pane = argAxis.pane;
        }
      }

      const value = axis?.validateUnit(annotation.value);
      if (isDefined(value)) {
        coords[valCoordName] = axis?.getTranslator().translate(value);
        if (!isDefined(pane) && isDefined(axis)) {
          pane = axis.pane;
        }
      }
      coords.canvas = this._getCanvasForPane(pane);

      if (isDefined(coords[argCoordName]) && !isDefined(value)) {
        if (!isDefined(axis) && !isDefined(series)) {
          coords[valCoordName] = argAxis.getAxisPosition();
        } else if (isDefined(axis) && !isDefined(series)) {
          coords[valCoordName] = this._argumentAxes
            .filter((a) => a.pane === axis.pane)[0]
            .getAxisPosition();
        } else if (series?.checkSeriesViewportCoord(argAxis, coords[argCoordName])) {
          coords[valCoordName] = series.getSeriesPairCoord(coords[argCoordName], true);
        }
      }

      if (!isDefined(argument) && isDefined(coords[valCoordName])) {
        if (isDefined(axis) && !isDefined(series)) {
          coords[argCoordName] = axis.getAxisPosition();
        } else if (isDefined(series)) {
          if (series.checkSeriesViewportCoord(axis, coords[valCoordName])) {
            coords[argCoordName] = series.getSeriesPairCoord(coords[valCoordName], false);
          }
        }
      }
      return coords;
    },
    _annotationsPointerEventHandler(this: AnnotationsHost, event: PointerEventData): void {
      if (this._disposed) {
        return;
      }
      const originalEvent = event.originalEvent || {};
      const touch: Partial<Touch> = (originalEvent.touches && originalEvent.touches[0]) || {};
      const rootOffset = this._renderer.getRootOffset();
      const coords = {
        x: touch.pageX || originalEvent.pageX || event.pageX,
        y: touch.pageY || originalEvent.pageY || event.pageY,
      };

      const annotation = this._annotations.items.filter((a) => a.hitTest(
        coords.x - rootOffset.left,
        coords.y - rootOffset.top,
      ))[0];

      if (!annotation || !annotation.options.tooltipEnabled) {
        this._annotations.hideTooltip();
        return;
      }

      this._clear();

      if (annotation.options.allowDragging && event.type === pointerEvents.down) {
        this._annotations._hideToolTipForDrag = true;
      }

      if (!this._annotations._hideToolTipForDrag) {
        annotation.showTooltip(this._annotations.tooltip, coords);
        event.stopPropagation();
      }
    },
    _isAnnotationBounded(options: dxChartAnnotationConfig): boolean {
      return isDefined(options.value) || isDefined(options.argument);
    },
    _pullOptions(options: dxChartAnnotationConfig): Partial<AnnotationData> {
      return {
        type: options.type,
        name: options.name,
        x: options.x,
        y: options.y,
        value: options.value,
        argument: options.argument,
        axis: options.axis,
        series: options.series,
        options,
        offsetX: options.offsetX,
        offsetY: options.offsetY,
      };
    },
    _forceAnnotationRender(this: AnnotationsHost): void {
      this._change(['FORCE_RENDER']);
    },
    _clear(this: ChartAnnotationsHost): void {
      this.hideTooltip();
      this.clearHover();
    },
  },
};
const polarChartPlugin = {
  name: 'annotations_polar_chart',
  init(): void {},
  dispose(): void {},
  members: {
    _getAnnotationCoords(
      this: PolarChartAnnotationsHost,
      annotation: Annotation,
    ): AnnotationCoords {
      const coords: AnnotationCoords = {
        offsetX: annotation.offsetX,
        offsetY: annotation.offsetY,
        canvas: this._calcCanvas(),
      };
      const argAxis = this.getArgumentAxis();
      let argument = argAxis.validateUnit(annotation.argument);
      const value = this.getValueAxis().validateUnit(annotation.value);
      const { radius, angle } = annotation;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let pointCoords;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let series;

      if (annotation.series) {
        [series] = this.series.filter((s) => s.name === annotation.series);
      }

      extend(true, coords, this.getXYFromPolar(angle, radius, argument, value));

      if (isDefined(series)) {
        if (isDefined(coords.angle) && !isDefined(value) && !isDefined(radius)) {
          if (!isDefined(argument)) {
            argument = argAxis
              .getTranslator()
              .from(
                angle !== undefined && isFinite(angle)
                  ? this.getActualAngle(angle)
                  : coords.angle,
              );
          }
          pointCoords = series.getSeriesPairCoord({ argument, angle: -coords.angle }, true);
        } else if (isDefined(coords.radius) && !isDefined(argument) && !isDefined(angle)) {
          pointCoords = series.getSeriesPairCoord({ radius: coords.radius }, false);
        }
        if (isDefined(pointCoords)) {
          coords.x = pointCoords.x;
          coords.y = pointCoords.y;
        }
      }
      if (annotation.series && !isDefined(pointCoords)) {
        coords.x = undefined;
        coords.y = undefined;
      }

      return coords;
    },
    _annotationsPointerEventHandler: chartPlugin.members._annotationsPointerEventHandler,
    _isAnnotationBounded: chartPlugin.members._isAnnotationBounded,
    _pullOptions(options: dxPolarChartAnnotationConfig): Partial<AnnotationData> {
      const polarOptions: Partial<AnnotationData> = extend({}, {
        radius: options.radius,
        angle: options.angle,
      }, chartPlugin.members._pullOptions(options));

      delete polarOptions.axis;

      return polarOptions;
    },
    _forceAnnotationRender: chartPlugin.members._forceAnnotationRender,
    _clear: chartPlugin.members._clear,
  },
};
const vectorMapPlugin = {
  name: 'annotations_vector_map',
  init(): void {},
  dispose(this: VectorMapAnnotationsHost): void {
    this._annotations._offTracker();
    // @ts-expect-error dispose() drops the reference
    this._annotations._offTracker = null;
  },
  members: {
    _getAnnotationCoords(this: VectorMapAnnotationsHost, annotation: Annotation): AnnotationCoords {
      const coords: AnnotationCoords = {
        offsetX: annotation.offsetX,
        offsetY: annotation.offsetY,
      };
      coords.canvas = this._projection.getCanvas();
      if (annotation.coordinates) {
        const data = this._projection.toScreenPoint(annotation.coordinates);
        [coords.x, coords.y] = data;
      }

      return coords;
    },
    _annotationsPointerEventHandler: chartPlugin.members._annotationsPointerEventHandler,
    _isAnnotationBounded(options: dxVectorMapAnnotationConfig): boolean {
      return isDefined(options.coordinates);
    },
    _pullOptions(options: dxVectorMapAnnotationConfig): Partial<AnnotationData> {
      const vectorMapOptions: Partial<AnnotationData> = extend({}, {
        coordinates: options.coordinates,
      }, chartPlugin.members._pullOptions(options));

      delete vectorMapOptions.axis;
      delete vectorMapOptions.series;
      delete vectorMapOptions.argument;
      delete vectorMapOptions.value;
      return vectorMapOptions;
    },
    _forceAnnotationRender(this: AnnotationsHost): void {
      this._change(['EXTRA_ELEMENTS']);
    },
    _getAnnotationStyles(): { 'text-anchor': string } {
      return { 'text-anchor': 'start' };
    },
    _clear(): void {},
  },
  extenders: {
    _prepareExtraElements(this: VectorMapAnnotationsHost): void {
      const renderElements = (): void => {
        this._renderExtraElements();
      };
      this._annotations._offTracker = this._tracker.on({
        move: renderElements,
        zoom: renderElements,
        end: renderElements,
      });
    },
  },
};
const pieChartPlugin = {
  name: 'annotations_pie_chart',
  init(): void {},
  dispose(): void {},
  members: {
    _getAnnotationCoords(this: PieChartAnnotationsHost, annotation: Annotation): AnnotationCoords {
      const coords: AnnotationCoords = {
        offsetX: annotation.offsetX,
        offsetY: annotation.offsetY,
        canvas: this._canvas,
      };

      if (annotation.argument) {
        const series = annotation.series
          ? this.getSeriesByName(annotation.series)
          : this.series[0];
        // @ts-expect-error finding: getSeriesByName() gives null for an unknown series name
        const argument = series.getPointsByArg(annotation.argument)[0];
        const { x, y } = argument.getAnnotationCoords(annotation.location);
        coords.x = x;
        coords.y = y;
      }

      return coords;
    },
    _isAnnotationBounded(
      options: dxPieChartAnnotationConfig,
    ): dxPieChartAnnotationConfig['argument'] {
      return options.argument;
    },
    _annotationsPointerEventHandler: chartPlugin.members._annotationsPointerEventHandler,
    _pullOptions(options: dxPieChartAnnotationConfig): Partial<AnnotationData> {
      const pieChartOptions: Partial<AnnotationData> = extend({}, {
        location: options.location,
      }, chartPlugin.members._pullOptions(options));

      delete pieChartOptions.axis;
      return pieChartOptions;
    },
    _clear: chartPlugin.members._clear,
    _forceAnnotationRender: chartPlugin.members._forceAnnotationRender,
  },
};
const corePlugin = {
  name: 'annotations_core',
  init(this: AnnotationsHost): void {
    this._annotations = {
      items: [],
      _hideToolTipForDrag: false,
      tooltip: new Tooltip({
        cssClass: `${this._rootClassPrefix}-annotation-tooltip`,
        eventTrigger: this._eventTrigger,
        widgetRoot: this.element(),
        widget: this,
      }),
      hideTooltip(this: AnnotationsState): void {
        this.tooltip.annotation = null;
        this.tooltip.hide();
      },
      clearItems(this: AnnotationsState): void {
        this.items.forEach((i) => i.plaque.clear());
        this.items = [];
      },
    };

    this._annotations.tooltip.setRendererOptions(this._getRendererOptions());
  },
  dispose(this: AnnotationsHost): void {
    this._annotationsGroup.linkRemove().linkOff();
    eventsEngine.off(getDocument(), DOT_EVENT_NS);
    this._annotationsGroup.off(DOT_EVENT_NS);
    if (this._annotations.tooltip) {
      this._annotations.tooltip.dispose();
    }
  },
  extenders: {
    _createHtmlStructure(this: AnnotationsHost): void {
      this._annotationsGroup = this._renderer.g()
        .attr({ class: `${this._rootClassPrefix}-annotations` })
        .css(this._getAnnotationStyles())
        .linkOn(this._renderer.root, 'annotations')
        .linkAppend();
      eventsEngine.on(getDocument(), POINTER_ACTION, (e: PointerEventData) => {
        if (this._disposed) {
          return;
        }

        if (!this._annotations.tooltip.isCursorOnTooltip(e.pageX, e.pageY)) {
          this._annotations.hideTooltip();
        }
      });
      eventsEngine.on(getDocument(), POINTER_UP_EVENT_NAME, (event: PointerEventData) => {
        this._annotations._hideToolTipForDrag = false;
        this._annotationsPointerEventHandler(event);
      });
      this._annotationsGroup.on(POINTER_ACTION, this._annotationsPointerEventHandler.bind(this));
    },
    _renderExtraElements(this: AnnotationsHost): void {
      this._annotationsGroup.clear();
      this._annotations.items.forEach((item) => item.draw(this, this._annotationsGroup));
    },
    _stopCurrentHandling(this: AnnotationsHost): void {
      this._annotations.hideTooltip();
    },
  },
  members: {
    _buildAnnotations(this: AnnotationsHost): void {
      this._annotations.clearItems();

      const items = this._getOption('annotations', true);
      if (!items?.length) {
        return;
      }
      this._annotations.items = createAnnotations(this, items, this._getOption('commonAnnotationSettings'), this._getOption('customizeAnnotation', true), this._pullOptions);
    },
    _setAnnotationTooltipOptions(this: AnnotationsHost): void {
      const tooltipOptions = extend({}, this._getOption('tooltip'));
      tooltipOptions.contentTemplate = undefined;
      tooltipOptions.customizeTooltip = undefined;
      this._annotations.tooltip.update(tooltipOptions);
    },
    _getAnnotationCoords(): AnnotationCoords { return {}; },
    _pullOptions(): Partial<AnnotationData> { return {}; },
    _getAnnotationStyles(): SvgAttributes { return {}; },
  },
  customize(constructor: typeof BaseWidget): void {
    constructor.addChange({
      code: 'ANNOTATIONITEMS',
      handler(this: AnnotationsHost) {
        this._requestChange(['ANNOTATIONS']);
      },
      isOptionChange: true,
      option: 'annotations',
    });

    constructor.addChange({
      code: 'ANNOTATIONSSETTINGS',
      handler(this: AnnotationsHost) {
        this._requestChange(['ANNOTATIONS']);
      },
      isOptionChange: true,
      option: 'commonAnnotationSettings',
    });

    constructor.addChange({
      code: 'ANNOTATIONS',
      handler(this: AnnotationsHost) {
        this._buildAnnotations();
        this._setAnnotationTooltipOptions();
        this._forceAnnotationRender();
      },
      isThemeDependent: true,
      isOptionChange: true,
    });
  },
  fontFields: ['commonAnnotationSettings.font'],
};

export interface AnnotationsPluginMembers {
  _createHtmlStructure: () => void;
  _prepareExtraElements: () => void;
  _renderExtraElements: () => void;
}

export const plugins = {
  core: corePlugin,
  chart: chartPlugin,
  polarChart: polarChartPlugin,
  vectorMap: vectorMapPlugin,
  pieChart: pieChartPlugin,
};
