/* eslint-disable @typescript-eslint/no-this-alias */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable consistent-return */

import { extend } from '@ts/core/utils/extend';
import type {
  RendererInstance, SvgAttributes, SvgElementInstance,
} from '@ts/viz/core/renderers/renderer';
import type { TooltipInstance } from '@ts/viz/core/tooltip';
import type { BBox, Coords } from '@ts/viz/core/types';
import type {
  ChartPoint,
  DrawnPoint,
  PointData,
  PointFormatObject,
  PointLabel,
  TooltipParams,
} from '@ts/viz/series/points/base_point';
import symbolPoint from '@ts/viz/series/points/symbol_point';

const _extend = extend;
const MIN_BUBBLE_HEIGHT = 20;

export default _extend({}, symbolPoint, {
  correctCoordinates(this: ChartPoint, diameter: number): void {
    this.bubbleSize = diameter / 2;
  },

  _drawMarker(
    this: ChartPoint,
    renderer: RendererInstance,
    group: SvgElementInstance | undefined,
    animationEnabled?: boolean,
  ): void {
    const that = this;
    const attr = _extend({ translateX: that.x, translateY: that.y }, that._getStyle());

    that.graphic = renderer.circle(0, 0, animationEnabled ? 0 : that.bubbleSize)
      .smartAttr(attr)
      .data({ 'chart-data-point': that })
      .append(group);
  },

  getTooltipParams(this: ChartPoint, location?: string): TooltipParams | undefined {
    const that = this;
    const { graphic } = that;

    if (!graphic) {
      return;
    }

    const { height } = graphic.getBBox();
    return {
      x: that.x,
      y: that.y,
      offset: (height < MIN_BUBBLE_HEIGHT) || (location === 'edge') ? height / 2 : 0,
    };
  },

  _getLabelFormatObject(this: ChartPoint): PointFormatObject {
    const formatObject = symbolPoint._getLabelFormatObject.call(this);
    formatObject.size = this.initialSize;

    return formatObject;
  },

  _updateData(this: ChartPoint, data: PointData): void {
    symbolPoint._updateData.call(this, data);
    this.initialSize = data.size;
    this.size = this.initialSize;
  },

  _getGraphicBBox(this: ChartPoint): BBox {
    const that = this;
    return that._getSymbolBBox(that.x, that.y, that.bubbleSize);
  },

  _updateMarker(
    this: DrawnPoint,
    animationEnabled: boolean | undefined,
    style: SvgAttributes,
  ): void {
    let markerStyle = style;
    const that = this;
    if (!animationEnabled) {
      markerStyle = _extend(
        { r: that.bubbleSize, translateX: that.x, translateY: that.y },
        markerStyle,
      );
    }
    that.graphic.smartAttr(markerStyle);
  },

  _getFormatObject(this: ChartPoint, tooltip: TooltipInstance): PointFormatObject {
    const formatObject = symbolPoint._getFormatObject.call(this, tooltip);

    formatObject.sizeText = tooltip.formatValue(this.initialSize);

    return formatObject;
  },

  _storeTrackerR(this: ChartPoint): number {
    return this.bubbleSize;
  },

  _getLabelCoords(this: ChartPoint, label: PointLabel): Coords {
    let coords: Coords;

    if (label.getLayoutOptions().position === 'inside') {
      coords = this._getLabelCoordOfPosition(label, 'inside');
    } else {
      coords = symbolPoint._getLabelCoords.call(this, label);
    }

    return coords;
  },
});
