/* eslint-disable func-names */

import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type { BBox, Bounds, Canvas } from '@ts/viz/core/types';

interface LabeledItem {
  getContentContainer: () => Pick<SvgElementInstance, 'getBBox'> | null | undefined;
  labelBBox?: BBox;
}

export const calculateCanvasMargins = function (
  bBoxes: (BBox | null | undefined)[],
  canvas: Canvas,
): Bounds {
  const cLeft = canvas.left;
  const cTop = canvas.top;
  const cRight = canvas.width - canvas.right;
  const cBottom = canvas.height - canvas.bottom;
  return bBoxes
    .reduce((margins: Bounds, bBox) => {
      if (!bBox || bBox.isEmpty) {
        return margins;
      }
      return {
        left: Math.max(margins.left, cLeft - bBox.x),
        top: Math.max(margins.top, cTop - bBox.y),
        right: Math.max(margins.right, bBox.x + bBox.width - cRight),
        bottom: Math.max(margins.bottom, bBox.y + bBox.height - cBottom),
      };
    }, {
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
    });
};

export const measureLabels = function (items: LabeledItem[]): void {
  items.forEach((item) => {
    const label = item.getContentContainer();
    item.labelBBox = label ? label.getBBox() : {
      x: 0, y: 0, width: 0, height: 0,
    };
  });
};
