/* eslint-disable @typescript-eslint/prefer-optional-chain */

import { noop } from '@ts/core/utils/common';
import { extend } from '@ts/core/utils/extend';
import barPoint from '@ts/viz/series/points/bar_point';
import type { ChartPoint, TooltipParams } from '@ts/viz/series/points/base_point';
import rangeSymbolPointMethods from '@ts/viz/series/points/range_symbol_point';

export default extend({}, barPoint, {
  deleteLabel: rangeSymbolPointMethods.deleteLabel,

  _getFormatObject: rangeSymbolPointMethods._getFormatObject,

  clearVisibility(this: ChartPoint): void {
    const { graphic } = this;

    if (graphic && graphic.attr('visibility')) {
      graphic.attr({ visibility: null });
    }
  },

  setInvisibility(this: ChartPoint): void {
    const { graphic } = this;

    if (graphic && graphic.attr('visibility') !== 'hidden') {
      graphic.attr({ visibility: 'hidden' });
    }
    this._topLabel.draw(false);
    this._bottomLabel.draw(false);
  },

  getTooltipParams(this: ChartPoint, location?: string): TooltipParams {
    const edgeLocation = location === 'edge';
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let x;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let y;

    if (this._options.rotated) {
      x = edgeLocation ? this.x + this.width : this.x + this.width / 2;
      y = this.y + this.height / 2;
    } else {
      x = this.x + this.width / 2;
      y = edgeLocation ? this.y : this.y + this.height / 2;
    }

    return { x, y, offset: 0 };
  },

  _translate(this: ChartPoint): void {
    const barMethods = barPoint;
    barMethods._translate.call(this);

    if (this._options.rotated) {
      this.width = this.width || 1;
    } else {
      this.height = this.height || 1;
    }
  },

  hasCoords: rangeSymbolPointMethods.hasCoords,

  _updateData: rangeSymbolPointMethods._updateData,

  _getLabelPosition: rangeSymbolPointMethods._getLabelPosition,

  _getLabelMinFormatObject: rangeSymbolPointMethods._getLabelMinFormatObject,

  _updateLabelData: rangeSymbolPointMethods._updateLabelData,

  _updateLabelOptions: rangeSymbolPointMethods._updateLabelOptions,

  getCrosshairData: rangeSymbolPointMethods.getCrosshairData,

  _createLabel: rangeSymbolPointMethods._createLabel,

  _checkOverlay: rangeSymbolPointMethods._checkOverlay,

  _checkLabelsOverlay: rangeSymbolPointMethods._checkLabelsOverlay,

  _getOverlayCorrections: rangeSymbolPointMethods._getOverlayCorrections,

  _drawLabel: rangeSymbolPointMethods._drawLabel,

  _getLabelCoords: rangeSymbolPointMethods._getLabelCoords,

  getLabel: rangeSymbolPointMethods.getLabel,

  getLabels: rangeSymbolPointMethods.getLabels,

  getBoundingRect: noop,

  getMinValue: rangeSymbolPointMethods.getMinValue,

  getMaxValue: rangeSymbolPointMethods.getMaxValue,
});
