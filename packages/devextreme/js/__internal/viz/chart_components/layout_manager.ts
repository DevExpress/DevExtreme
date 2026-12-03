/* eslint-disable @typescript-eslint/no-use-before-define */

import { isNumeric as _isNumber } from '@ts/core/utils/type';
import consts from '@ts/viz/components/consts';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import { WrapperLayoutElement } from '@ts/viz/core/layout_element';
import type { Canvas, Size } from '@ts/viz/core/types';

const { floor, sqrt } = Math;
const DEFAULT_INNER_RADIUS = 0.5;

const RADIAL_LABEL_INDENT = consts.radialLabelIndent;

export interface PieLayout {
  centerX: number;
  centerY: number;
  radiusInner: number;
  radiusOuter: number;
}

interface LabelSizes {
  sizes: number[];
  rSizes: number[];
  common: number;
  outerLabelsCount: number;
}

interface PaneFixedSize {
  width: boolean;
  height: boolean;
}

function getNearestCoord(
  firstCoord: number,
  secondCoord: number,
  pointCenterCoord: number,
): number {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let nearestCoord: number;
  if (pointCenterCoord < firstCoord) {
    nearestCoord = firstCoord;
  } else if (secondCoord < pointCenterCoord) {
    nearestCoord = secondCoord;
  } else {
    nearestCoord = pointCenterCoord;
  }
  return nearestCoord;
}

function getLabelLayout(point: ThemeValue): ThemeValue {
  if (point._label.isVisible() && point._label.getLayoutOptions().position !== 'inside') {
    return point._label.getBoundingRect();
  }
  return undefined;
}

function getPieRadius(
  series: ThemeValue[],
  paneCenterX: number,
  paneCenterY: number,
  accessibleRadius: number,
  minR: number,
): number {
  let radius = accessibleRadius;
  series.some((singleSeries) => singleSeries
    .getVisiblePoints()
    .reduce((radiusIsFound: boolean, point: ThemeValue): boolean => {
      let isRadiusFound = radiusIsFound;
      const labelBBox = getLabelLayout(point);
      if (labelBBox) {
        const xCoords = getNearestCoord(
          labelBBox.x,
          labelBBox.x + labelBBox.width,
          paneCenterX,
        );
        const yCoords = getNearestCoord(
          labelBBox.y,
          labelBBox.y + labelBBox.height,
          paneCenterY,
        );

        radius = Math.min(
          Math.max(
            getLengthFromCenter(xCoords, yCoords, paneCenterX, paneCenterY)
                - RADIAL_LABEL_INDENT,
            minR,
          ),
          radius,
        );
        isRadiusFound = true;
      }
      return isRadiusFound;
    }, false));

  return radius;
}

function getSizeLabels(series: ThemeValue[]): LabelSizes {
  return series.reduce<LabelSizes>((res, singleSeries) => {
    let maxWidth = singleSeries
      .getVisiblePoints()
      .reduce((width: number, point: ThemeValue): number => {
        let labelWidth = width;
        const labelBBox = getLabelLayout(point);
        if (labelBBox && labelBBox.width > labelWidth) {
          labelWidth = labelBBox.width;
        }
        return labelWidth;
      }, 0);

    let rWidth = maxWidth;
    if (maxWidth) {
      res.outerLabelsCount += 1;
      if (res.outerLabelsCount > 1) {
        maxWidth += consts.pieLabelSpacing;
      }
      rWidth += consts.pieLabelSpacing;
    }
    res.sizes.push(maxWidth);
    res.rSizes.push(rWidth);
    res.common += maxWidth;
    return res;
  }, {
    sizes: [], rSizes: [], common: 0, outerLabelsCount: 0,
  });
}

function correctLabelRadius(
  labelSizes: LabelSizes,
  radius: number,
  series: ThemeValue[],
  canvas: Canvas,
  averageWidthLabels: number | undefined,
  centerX: number,
): void {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- read before it is set
  let curRadius;
  let runningWidth = 0;
  const { sizes, rSizes } = labelSizes;

  for (let i = 0; i < series.length; i += 1) {
    if (sizes[i] === 0) {
      if (curRadius) {
        curRadius += rSizes[i - 1];
      }
    } else {
      curRadius = floor(curRadius ? curRadius + rSizes[i - 1] : radius);
      series[i].correctLabelRadius(curRadius);
      runningWidth += averageWidthLabels || sizes[i];
      rSizes[i] = averageWidthLabels || rSizes[i];
      series[i].setVisibleArea({
        left: floor(centerX - radius - runningWidth),
        right: floor(canvas.width - (centerX + radius + runningWidth)),
        top: canvas.top,
        bottom: canvas.bottom,
        width: canvas.width,
        height: canvas.height,
      });
    }
  }
}

function getLengthFromCenter(
  x: number,
  y: number,
  paneCenterX: number,
  paneCenterY: number,
): number {
  return sqrt((x - paneCenterX) * (x - paneCenterX) + (y - paneCenterY) * (y - paneCenterY));
}

function getInnerRadius({ type, innerRadius }: ThemeValue): number {
  if (type === 'pie') {
    return 0;
  }
  return _isNumber(innerRadius) ? Number(innerRadius) : DEFAULT_INNER_RADIUS;
}

function getAverageLabelWidth(
  centerX: number,
  radius: number,
  canvas: Canvas,
  sizeLabels: LabelSizes,
): number {
  return (centerX - radius - RADIAL_LABEL_INDENT - canvas.left) / sizeLabels.outerLabelsCount;
}

function getFullRadiusWithLabels(centerX: number, canvas: Canvas, sizeLabels: LabelSizes): number {
  return (
    centerX
    - canvas.left
    - (sizeLabels.outerLabelsCount > 0 ? sizeLabels.common + RADIAL_LABEL_INDENT : 0)
  );
}

function correctAvailableRadius(
  availableRadius: number,
  canvas: Canvas,
  series: ThemeValue[],
  minR: number,
  paneCenterX: number,
  paneCenterY: number,
): number {
  let radius = availableRadius;
  const sizeLabels = getSizeLabels(series);
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let averageWidthLabels;
  const fullRadiusWithLabels = getFullRadiusWithLabels(paneCenterX, canvas, sizeLabels);

  if (fullRadiusWithLabels < minR) {
    radius = minR;
    averageWidthLabels = getAverageLabelWidth(paneCenterX, radius, canvas, sizeLabels);
  } else {
    radius = Math.min(
      getPieRadius(series, paneCenterX, paneCenterY, radius, minR),
      fullRadiusWithLabels,
    );
  }
  correctLabelRadius(
    sizeLabels,
    radius + RADIAL_LABEL_INDENT,
    series,
    canvas,
    averageWidthLabels,
    paneCenterX,
  );

  return radius;
}

function toLayoutElementCoords(canvas: Canvas): ThemeValue {
  return new WrapperLayoutElement(null, {
    x: canvas.left,
    y: canvas.top,
    width: canvas.width - canvas.left - canvas.right,
    height: canvas.height - canvas.top - canvas.bottom,
  });
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
let LayoutManager = class LayoutManager {
  declare _options: ThemeValue;

  setOptions(options: ThemeValue): void {
    this._options = options;
  }

  applyPieChartSeriesLayout(
    canvas: Canvas,
    series: ThemeValue[],
    hideLayoutLabels: boolean,
  ): PieLayout {
    const paneSpaceHeight = canvas.height - canvas.top - canvas.bottom;
    const paneSpaceWidth = canvas.width - canvas.left - canvas.right;
    const paneCenterX = paneSpaceWidth / 2 + canvas.left;
    const paneCenterY = paneSpaceHeight / 2 + canvas.top;
    const { piePercentage } = this._options;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let availableRadius;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let minR;

    if (_isNumber(piePercentage)) {
      availableRadius = (piePercentage * Math.min(canvas.height, canvas.width)) / 2;
      minR = availableRadius;
    } else {
      availableRadius = Math.min(paneSpaceWidth, paneSpaceHeight) / 2;
      minR = this._options.minPiePercentage * availableRadius;
    }
    if (!hideLayoutLabels) {
      availableRadius = correctAvailableRadius(
        availableRadius,
        canvas,
        series,
        minR,
        paneCenterX,
        paneCenterY,
      );
    }

    return {
      centerX: floor(paneCenterX),
      centerY: floor(paneCenterY),
      radiusInner: floor(availableRadius * getInnerRadius(series[0])),
      radiusOuter: floor(availableRadius),
    };
  }

  applyEqualPieChartLayout(
    series: ThemeValue[],
    layout: { x: number; y: number; radius: number },
  ): PieLayout {
    const { radius } = layout;

    return {
      centerX: floor(layout.x),
      centerY: floor(layout.y),
      radiusInner: floor(radius * getInnerRadius(series[0])),
      radiusOuter: floor(radius),
    };
  }

  correctPieLabelRadius(series: ThemeValue[], layout: PieLayout, canvas: Canvas): void {
    const sizeLabels = getSizeLabels(series);
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let averageWidthLabels;
    const radius = layout.radiusOuter + RADIAL_LABEL_INDENT;
    const availableLabelWidth = layout.centerX - canvas.left - radius;

    if (sizeLabels.common + RADIAL_LABEL_INDENT > availableLabelWidth) {
      averageWidthLabels = getAverageLabelWidth(
        layout.centerX,
        layout.radiusOuter,
        canvas,
        sizeLabels,
      );
    }
    correctLabelRadius(sizeLabels, radius, series, canvas, averageWidthLabels, layout.centerX);
  }

  needMoreSpaceForPanesCanvas(
    panes: ThemeValue[],
    rotated: boolean,
    fixedSizeCallback?: (pane: ThemeValue) => PaneFixedSize,
  ): Size | false {
    const options = this._options;
    const { width, height, piePercentage } = options;
    const percentageIsValid = _isNumber(piePercentage);
    let needHorizontalSpace = 0;
    let needVerticalSpace = 0;

    panes.forEach((pane) => {
      const paneCanvas = pane.canvas;
      const minSize = percentageIsValid
        ? Math.min(paneCanvas.width, paneCanvas.height) * piePercentage
        : undefined;
      const paneSized = fixedSizeCallback
        ? fixedSizeCallback(pane)
        : { width: false, height: false };
      const needPaneHorizontalSpace = !paneSized.width
        ? (percentageIsValid ? minSize : width)
          - (paneCanvas.width - paneCanvas.left - paneCanvas.right)
        : 0;
      const needPaneVerticalSpace = !paneSized.height
        ? (percentageIsValid ? minSize : height)
          - (paneCanvas.height - paneCanvas.top - paneCanvas.bottom)
        : 0;

      if (rotated) {
        needHorizontalSpace += needPaneHorizontalSpace > 0 ? needPaneHorizontalSpace : 0;
        needVerticalSpace = Math.max(
          needPaneVerticalSpace > 0 ? needPaneVerticalSpace : 0,
          needVerticalSpace,
        );
      } else {
        needHorizontalSpace = Math.max(
          needPaneHorizontalSpace > 0 ? needPaneHorizontalSpace : 0,
          needHorizontalSpace,
        );
        needVerticalSpace += needPaneVerticalSpace > 0 ? needPaneVerticalSpace : 0;
      }
    });

    return needHorizontalSpace > 0 || needVerticalSpace > 0
      ? { width: needHorizontalSpace, height: needVerticalSpace }
      : false;
  }

  layoutInsideLegend(legend: ThemeValue, canvas: Canvas): void {
    const inverseAlign = {
      left: 'right',
      right: 'left',
      top: 'bottom',
      bottom: 'top',
      center: 'center',
    };

    const layoutOptions = legend.getLayoutOptions();

    if (!layoutOptions) {
      return;
    }

    const { position, cutSide } = layoutOptions;
    const my = {
      horizontal: position.horizontal,
      vertical: position.vertical,
    };

    canvas[layoutOptions.cutLayoutSide] += layoutOptions.cutSide === 'horizontal' ? layoutOptions.width : layoutOptions.height;

    my[cutSide] = inverseAlign[my[cutSide]];

    legend.position({
      of: toLayoutElementCoords(canvas),
      my,
      at: position,
    });
  }
};

export { LayoutManager };

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_LayoutManager(value: typeof LayoutManager): void {
  LayoutManager = value;
}
/// #ENDDEBUG
