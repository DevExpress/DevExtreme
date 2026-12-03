/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/naming-convention */

import { extend } from '@ts/core/utils/extend';
import { isNumeric } from '@ts/core/utils/type';
import type {
  RendererInstance, SvgAttributes, SvgElementInstance,
} from '@ts/viz/core/renderers/renderer';
import type { ChartPoint } from '@ts/viz/series/points/base_point';
import candlestickPoint from '@ts/viz/series/points/candlestick_point';

const _extend = extend;
const _isNumeric = isNumeric;

export default _extend({}, candlestickPoint, {
  _getPoints(this: ChartPoint): (number | null)[] {
    const createPoint = this._options.rotated
      ? function (x: number, y: number | null): (number | null)[] {
        return [y, x];
      }
      : function (x: number, y: number | null): (number | null)[] {
        return [x, y];
      };
    const openYExist = _isNumeric(this.openY);
    const closeYExist = _isNumeric(this.closeY);
    const { x, width } = this;
    let points = createPoint(x, this.highY);
    if (openYExist) {
      points = points.concat(createPoint(x, this.openY));
    }
    if (openYExist) {
      points = points.concat(createPoint(x - width / 2, this.openY));
    }
    if (openYExist) {
      points = points.concat(createPoint(x, this.openY));
    }
    if (closeYExist) {
      points = points.concat(createPoint(x, this.closeY));
    }
    if (closeYExist) {
      points = points.concat(createPoint(x + width / 2, this.closeY));
    }
    if (closeYExist) {
      points = points.concat(createPoint(x, this.closeY));
    }
    points = points.concat(createPoint(x, this.lowY));
    return points;
  },

  _drawMarkerInGroup(
    this: ChartPoint,
    group: SvgElementInstance | undefined,
    attributes: SvgAttributes,
    renderer: RendererInstance,
  ): void {
    this.graphic = renderer.path(this._getPoints(), 'line').attr({ 'stroke-linecap': 'square' }).attr(attributes).data({ 'chart-data-point': this })
      .sharp()
      .append(group);
  },

  _getMinTrackerWidth(this: ChartPoint): number {
    const width: number = 2 + this._styles.normal['stroke-width'];
    return width + (width % 2);
  },
});
