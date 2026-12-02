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
    const attr = _extend({ translateX: this.x, translateY: this.y }, this._getStyle());

    this.graphic = renderer.circle(0, 0, animationEnabled ? 0 : this.bubbleSize)
      .smartAttr(attr)
      .data({ 'chart-data-point': this })
      .append(group);
  },

  getTooltipParams(this: ChartPoint, location?: string): TooltipParams | undefined {
    const { graphic } = this;

    if (!graphic) {
      return;
    }

    const { height } = graphic.getBBox();
    return {
      x: this.x,
      y: this.y,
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
    return this._getSymbolBBox(this.x, this.y, this.bubbleSize);
  },

  _updateMarker(
    this: DrawnPoint,
    animationEnabled: boolean | undefined,
    style: SvgAttributes,
  ): void {
    let markerStyle = style;
    if (!animationEnabled) {
      markerStyle = _extend(
        { r: this.bubbleSize, translateX: this.x, translateY: this.y },
        markerStyle,
      );
    }
    this.graphic.smartAttr(markerStyle);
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
