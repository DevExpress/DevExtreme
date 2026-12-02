/* eslint-disable import/no-import-module-exports */
/* eslint-disable prefer-rest-params */
/* eslint-disable no-bitwise */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable func-names */
/* eslint-disable import/no-mutable-exports */
/* eslint-disable @typescript-eslint/no-shadow */
/* eslint-disable no-param-reassign */
/* eslint-disable @typescript-eslint/no-unused-expressions */

import type { CommonPaneSettings } from '@js/viz/chart';
import { each as _each } from '@ts/core/utils/iterator';
import { refreshPaths } from '@ts/viz/core/renderers/renderer';
import type { Canvas, RawCanvas } from '@ts/viz/core/types';

export type PaneBorderOptions = NonNullable<CommonPaneSettings['border']>;
type BorderSide = 'top' | 'right' | 'bottom' | 'left';

interface SegmentRectPoints {
  points: number[] | number[][];
  pathType: 'area' | 'line';
}

interface PrepareSegmentRectPoints {
  (
    left: number,
    top: number,
    width: number,
    height: number,
    borderOptions: PaneBorderOptions,
  ): SegmentRectPoints;
  original?: PrepareSegmentRectPoints;
  restore?: () => void;
}

const { floor } = Math;

export let prepareSegmentRectPoints: PrepareSegmentRectPoints = function (
  left,
  top,
  width,
  height,
  borderOptions,
) {
  const maxSW = ~~((width < height ? width : height) / 2);
  const sw = borderOptions.width || 0;
  const newSW = sw < maxSW ? sw : maxSW;

  left += newSW / 2;
  top += newSW / 2;
  width -= newSW;
  height -= newSW;

  const right = left + width;
  const bottom = top + height;
  const points: number[][] = [];
  let segments: number[] = [];
  let segmentSequence: BorderSide[];
  let visiblyOpt = 0;
  let prevSegmentVisibility = 0;
  const allSegment = {
    top: [[left, top], [right, top]],
    right: [[right, top], [right, bottom]],
    bottom: [[right, bottom], [left, bottom]],
    left: [[left, bottom], [left, top]],
  };
  _each(allSegment, (seg) => {
    const visibility = !!borderOptions[seg];
    visiblyOpt = visiblyOpt * 2 + ~~visibility;
  });
  switch (visiblyOpt) {
    case 13:
    case 9:
      segmentSequence = ['left', 'top', 'right', 'bottom'];
      break;
    case 11:
      segmentSequence = ['bottom', 'left', 'top', 'right'];
      break;
    default:
      segmentSequence = ['top', 'right', 'bottom', 'left'];
  }

  _each(segmentSequence, (_, seg) => {
    const segmentVisibility = !!borderOptions[seg];

    if (!prevSegmentVisibility && segments.length) {
      points.push(segments);
      segments = [];
    }

    if (segmentVisibility) {
      _each(allSegment[seg].slice(prevSegmentVisibility), (_, segment) => {
        segments = segments.concat(segment);
      });
    }
    prevSegmentVisibility = ~~segmentVisibility;
  });
  segments.length && points.push(segments);

  return {
    points: points.length === 1 ? points[0] : points,
    pathType: visiblyOpt === 15 ? 'area' : 'line',
  };
};

const areCanvasesDifferent = function (canvas1: RawCanvas, canvas2: RawCanvas): boolean {
  const sizeChangingThreshold = 1;

  const sizeLessThreshold = (['width', 'height'] satisfies (keyof Canvas)[])
    .every((key) => Math.abs(canvas1[key] - canvas2[key]) < sizeChangingThreshold);

  const canvasCoordsIsEqual = (['left', 'right', 'top', 'bottom'] satisfies (keyof Canvas)[]).every((key) => canvas1[key] === canvas2[key]);

  return !(sizeLessThreshold && canvasCoordsIsEqual);
};

const floorCanvasDimensions = function <T extends RawCanvas>(canvas: T): T {
  return {
    ...canvas,
    height: floor(canvas.height),
    width: floor(canvas.width),
  };
};

export {
  areCanvasesDifferent,
  floorCanvasDimensions,
  refreshPaths,
};

/// #DEBUG
exports._test_prepareSegmentRectPoints = function (): PrepareSegmentRectPoints {
  const original = prepareSegmentRectPoints.original || prepareSegmentRectPoints;
  if (arguments[0]) {
    [prepareSegmentRectPoints] = arguments;
  }
  prepareSegmentRectPoints.original = original;
  prepareSegmentRectPoints.restore = function (): void { prepareSegmentRectPoints = original; };
  return prepareSegmentRectPoints;
};
/// #ENDDEBUG
