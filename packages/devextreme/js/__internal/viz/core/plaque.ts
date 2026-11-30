/* eslint-disable @stylistic/no-mixed-operators */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable no-nested-ternary */
/* eslint-disable no-param-reassign */
/* eslint-disable no-multi-assign */
/* eslint-disable no-else-return */

import { extend } from '@ts/core/utils/extend';
import { isDefined } from '@ts/core/utils/type';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type {
  RendererInstance,
  SvgAttributes,
  SvgElementInstance,
} from '@ts/viz/core/renderers/renderer';
import type { BBox, Size } from '@ts/viz/core/types';

interface PlaqueWidget {
  _renderer: RendererInstance;
}

interface PlaqueSize extends Size {
  offset: number;
}

interface PlaqueMargins {
  lm: number;
  rm: number;
  tm: number;
  bm: number;
}

type MeasureContent = (widget: ThemeValue, group: SvgElementInstance) => BBox;

type MoveContentGroup = (
  widget: ThemeValue,
  group: SvgElementInstance,
  x: number,
  y: number,
) => void;

const math = Math;
const {
  round, max, min, sin, cos, asin, PI,
} = math;

const buildPath = (...points: (string | number[] | undefined)[]): string => points.join('');

function getArc(cornerRadius: number, xDirection: number, yDirection: number): string {
  return `a ${cornerRadius} ${cornerRadius} 0 0 1 ${xDirection * cornerRadius} ${yDirection * cornerRadius}`;
}

function getAbsoluteArc(cornerRadius: number, x: number, y: number): string {
  return `A ${cornerRadius} ${cornerRadius} 0 0 1 ${x} ${y}`;
}

function rotateX(x: number, y: number, angle: number, x0: number, y0: number): number {
  return (x - x0) * round(cos(angle)) + (y - y0) * round(sin(angle)) + x0;
}

function rotateY(x: number, y: number, angle: number, x0: number, y0: number): number {
  return -(x - x0) * round(sin(angle)) + (y - y0) * round(cos(angle)) + y0;
}

function rotateSize(options: Size, angle: number): Size {
  if (angle % 90 === 0 && angle % 180 !== 0) {
    return { width: options.height, height: options.width };
  }
  return options;
}

function getCloudAngle(
  { width, height }: Size,
  x: number,
  y: number,
  anchorX: number,
  anchorY: number,
): 0 | 90 | 180 | 270 {
  const halfWidth = width / 2;
  const halfHeight = height / 2;

  const xr = Math.ceil(x + halfWidth);
  const xl = Math.floor(x - halfWidth);
  const yt = Math.floor(y - halfHeight);
  const yb = Math.ceil(y + halfHeight);

  // 1 | 2 | 3
  // 8 | 0 | 4
  // 7 | 6 | 5
  if (
    (anchorX < xl && anchorY < yt) // 1
        || (anchorX >= xl && anchorX <= xr && anchorY < yt) // 2
  ) {
    return 270;
  }
  if (
    (anchorX > xr && anchorY > yb) // 5
        || (anchorX >= xl && anchorX <= xr && anchorY > yb) // 6
  ) {
    return 90;
  } else if (
    (anchorX < xl && anchorY > yb) // 7
        || (anchorX < xl && anchorY >= yt && anchorY <= yb) // 8
  ) {
    return 180;
  }

  return 0; // 0, 3, 4
}

function getCloudPoints(
  { width, height }: Size,
  x: number,
  y: number,
  anchorX: number,
  anchorY: number,
  { arrowWidth, cornerRadius = 0 }: { arrowWidth: number; cornerRadius?: number },
  bounded: boolean,
): string {
  const halfArrowWidth = arrowWidth / 2;
  const halfWidth = width / 2;
  const halfHeight = height / 2;

  const xr = Math.ceil(x + halfWidth);
  const xl = Math.floor(x - halfWidth);
  const yt = Math.floor(y - halfHeight);
  const yb = Math.ceil(y + halfHeight);
  const leftTopCorner = [xl, yt];
  const rightTopCorner = [xr, yt];
  const rightBottomCorner = [xr, yb];
  const leftBottomCorner = [xl, yb];

  const arrowX = anchorX <= xl ? xl : xr <= anchorX ? xr : anchorX;
  const arrowY = anchorY <= yt ? yt : yb <= anchorY ? yb : anchorY;

  const arrowBaseBottom = min(arrowY + halfArrowWidth, yb);
  const arrowBaseTop = max(arrowY - halfArrowWidth, yt);
  const arrowBaseLeft = max(arrowX - halfArrowWidth, xl);

  cornerRadius = Math.min(width / 2, height / 2, cornerRadius);

  let points: string | undefined;

  leftTopCorner[1] += cornerRadius;
  rightTopCorner[0] -= cornerRadius;
  rightBottomCorner[1] -= cornerRadius;
  leftBottomCorner[0] += cornerRadius;
  // 1 | 2 | 3
  // 8 | 0 | 4
  // 7 | 6 | 5
  if (!bounded || xl <= anchorX && anchorX <= xr && yt <= anchorY && anchorY <= yb) { // 0
    points = buildPath(leftTopCorner, getArc(cornerRadius, 1, -1), 'L', rightTopCorner, getArc(cornerRadius, 1, 1), 'L', rightBottomCorner, getArc(cornerRadius, -1, 1), 'L', leftBottomCorner, getArc(cornerRadius, -1, -1));
  } else if (anchorX > xr && anchorY < yt) { // 3
    const arrowAngle = (arrowWidth / cornerRadius) || 0;
    const angle = PI / 4 + arrowAngle / 2;
    const endAngle = PI / 4 - arrowAngle / 2;

    const arrowEndPointX = rightTopCorner[0] + cos(endAngle) * cornerRadius;
    const arrowEndPointY = rightTopCorner[1] + (1 - sin(endAngle)) * cornerRadius;

    let arrowArc = buildPath(
      'L',
      rightTopCorner,
      getArc(cornerRadius, cos(angle), 1 - sin(angle)),
      'L',
      [anchorX, anchorY, arrowEndPointX, arrowEndPointY],
      getAbsoluteArc(
        cornerRadius,
        rightTopCorner[0] + cornerRadius,
        rightTopCorner[1] + cornerRadius,
      ),
    );

    if (Math.abs(angle) > PI / 2) {
      arrowArc = buildPath('L', [arrowBaseLeft, yt, anchorX, anchorY, xr, arrowBaseBottom]);
    }

    points = buildPath(leftTopCorner, getArc(cornerRadius, 1, -1), arrowArc, 'L', rightBottomCorner, getArc(cornerRadius, -1, 1), 'L', leftBottomCorner, getArc(cornerRadius, -1, -1));
  } else if (anchorX > xr && anchorY >= yt && anchorY <= yb) { // 4
    let arrowArc: string | undefined;

    if (
      arrowBaseTop >= rightTopCorner[1] + cornerRadius
      && arrowBaseBottom <= rightBottomCorner[1]
    ) {
      arrowArc = buildPath(
        getArc(cornerRadius, 1, 1),
        'L',
        [
          xr,
          arrowBaseTop,
          anchorX,
          anchorY,
          xr,
          arrowBaseBottom,
        ],
        'L',
        rightBottomCorner,
        getArc(cornerRadius, -1, 1),
      );
    } else if (
      arrowBaseTop < rightTopCorner[1] + cornerRadius
      && arrowBaseBottom >= rightTopCorner[1] + cornerRadius
      && arrowBaseBottom <= rightBottomCorner[1]
    ) {
      const arrowWidthRest = rightTopCorner[1] + cornerRadius - arrowBaseTop;
      const angle = arrowWidthRest / cornerRadius;

      const arrowBaseTopX = rightTopCorner[0] + cos(angle) * cornerRadius;
      const arrowBaseTopY = rightTopCorner[1] + (1 - sin(angle)) * cornerRadius;
      arrowArc = buildPath(
        getArc(cornerRadius, cos(angle), 1 - sin(angle)),
        'L',
        [
          arrowBaseTopX,
          arrowBaseTopY,
          anchorX,
          anchorY,
          xr,
          arrowBaseBottom,
        ],
        'L',
        rightBottomCorner,
        getArc(cornerRadius, -1, 1),
      );
    } else if (
      arrowBaseTop < rightTopCorner[1] + cornerRadius
      && arrowBaseBottom < rightTopCorner[1] + cornerRadius
    ) {
      const arrowWidthRest = rightTopCorner[1] + cornerRadius - arrowBaseTop;
      const arrowAngle = arrowWidthRest / cornerRadius;
      const angle = arrowAngle;

      const arrowBaseTopX = rightTopCorner[0] + cos(angle) * cornerRadius;
      const arrowBaseTopY = rightTopCorner[1] + (1 - sin(angle)) * cornerRadius;

      const bottomAngle = Math.sin(
        (rightTopCorner[1]
          + cornerRadius
          - arrowBaseBottom)
          / cornerRadius,
      );

      const arrowBaseBottomX = rightTopCorner[0] + cornerRadius * cos(bottomAngle);
      const arrowBaseBottomY = rightTopCorner[1]
        + cornerRadius * (1 - sin(bottomAngle));

      arrowArc = buildPath(
        getArc(cornerRadius, cos(angle), 1 - sin(angle)),
        'L',
        [
          arrowBaseTopX,
          arrowBaseTopY,
          anchorX,
          anchorY,
          arrowBaseBottomX,
          arrowBaseBottomY,
        ],
        getAbsoluteArc(
          cornerRadius,
          rightTopCorner[0] + cornerRadius,
          rightTopCorner[1] + cornerRadius,
        ),
        'L',
        rightBottomCorner,
        getArc(cornerRadius, -1, 1),
      );
    } else if (
      arrowBaseTop <= rightTopCorner[1] + cornerRadius
      && arrowBaseBottom >= rightBottomCorner[1]
    ) {
      const topAngle = asin(
        (rightTopCorner[1] + cornerRadius - arrowBaseTop)
          / cornerRadius,
      );
      const arrowBaseTopX = rightTopCorner[0] + cornerRadius * cos(topAngle);
      const arrowBaseTopY = rightTopCorner[1]
        + cornerRadius * (1 - sin(topAngle));

      const bottomAngle = asin(
        (arrowBaseBottom - rightBottomCorner[1])
          / cornerRadius,
      );
      const arrowBaseBottomX = rightBottomCorner[0]
        + cornerRadius * (cos(bottomAngle) - 1);
      const arrowBaseBottomY = rightBottomCorner[1]
        + cornerRadius * sin(bottomAngle);

      arrowArc = buildPath(
        getArc(
          cornerRadius,
          cos(topAngle),
          1 - sin(topAngle),
        ),
        'L',
        [
          arrowBaseTopX,
          arrowBaseTopY,
          anchorX,
          anchorY,
          arrowBaseBottomX,
          arrowBaseBottomY,
        ],
        getAbsoluteArc(
          cornerRadius,
          rightBottomCorner[0] - cornerRadius,
          rightBottomCorner[1] + cornerRadius,
        ),
      );
    } else if (
      arrowBaseTop > rightTopCorner[1] + cornerRadius
      && arrowBaseTop <= rightBottomCorner[1]
      && arrowBaseBottom > rightBottomCorner[1]
    ) {
      const bottomAngle = asin(
        (arrowBaseBottom - rightBottomCorner[1])
          / cornerRadius,
      );
      const arrowBaseBottomX = rightBottomCorner[0]
        + cornerRadius * (cos(bottomAngle) - 1);
      const arrowBaseBottomY = rightBottomCorner[1]
        + cornerRadius * sin(bottomAngle);

      arrowArc = buildPath(
        getArc(cornerRadius, 1, 1),
        'L',
        [
          xr,
          arrowBaseTop,
          anchorX,
          anchorY,
          arrowBaseBottomX,
          arrowBaseBottomY,
        ],
        getAbsoluteArc(
          cornerRadius,
          rightBottomCorner[0] - cornerRadius,
          rightBottomCorner[1] + cornerRadius,
        ),
      );
    } else if (
      arrowBaseTop > rightTopCorner[1] + cornerRadius
      && arrowBaseBottom > rightBottomCorner[1]
    ) {
      const bottomAngle = asin((arrowBaseBottom - rightBottomCorner[1]) / cornerRadius);
      const arrowBaseBottomX = rightBottomCorner[0] + cornerRadius * (cos(bottomAngle) - 1);
      const arrowBaseBottomY = rightBottomCorner[1] + cornerRadius * sin(bottomAngle);

      const topAngle = asin((arrowBaseTop - rightBottomCorner[1]) / cornerRadius);
      const arrowBaseTopX = rightBottomCorner[0] + cornerRadius * (cos(topAngle) - 1);
      const arrowBaseTopY = rightBottomCorner[1] + cornerRadius * sin(topAngle);

      arrowArc = buildPath(
        getArc(cornerRadius, 1, 1),
        'L',
        rightBottomCorner,
        getArc(cornerRadius, cos(topAngle) - 1, sin(topAngle)),
        'L',
        [arrowBaseTopX, arrowBaseTopY, anchorX, anchorY, arrowBaseBottomX, arrowBaseBottomY],
        getAbsoluteArc(
          cornerRadius,
          rightBottomCorner[0] - cornerRadius,
          rightBottomCorner[1] + cornerRadius,
        ),
      );
    }

    points = buildPath(leftTopCorner, getArc(cornerRadius, 1, -1), 'L', rightTopCorner, arrowArc, 'L', leftBottomCorner, getArc(cornerRadius, -1, -1));
  }

  return buildPath('M', points, 'Z');
}

// eslint-disable-next-line import/no-mutable-exports -- description seam for tests
export let Plaque = class {
  widget: PlaqueWidget;

  options: ThemeValue;

  root: SvgElementInstance;

  contentTemplate: ThemeValue;

  bonded: boolean;

  measureContent: MeasureContent;

  moveContentGroup: MoveContentGroup;

  margins?: PlaqueMargins;

  anchorX!: number;

  anchorY!: number;

  _size!: PlaqueSize;

  _root?: SvgElementInstance | null;

  _contentBBox!: BBox;

  _contentGroup!: SvgElementInstance;

  _shadow!: SvgElementInstance;

  _cloud!: SvgElementInstance;

  x!: number;

  y!: number;

  constructor(
    options: ThemeValue,
    widget: PlaqueWidget,
    root: SvgElementInstance,
    contentTemplate: ThemeValue,
    bounded = true,
    measureContent: MeasureContent = (_, g) => g.getBBox(),
    moveContentGroup: MoveContentGroup = (_, g, x, y) => g.move(x, y),
  ) {
    this.widget = widget;
    this.options = options;
    this.root = root;
    this.contentTemplate = contentTemplate;
    this.bonded = bounded;
    this.measureContent = measureContent;
    this.moveContentGroup = moveContentGroup;
  }

  draw({
    x: anchorX, y: anchorY, canvas = {}, offsetX, offsetY, offset = 0, ...restProps
  }: ThemeValue): boolean {
    const { options } = this;
    let { x, y } = options;

    const bounds = {
      xl: canvas.left,
      xr: canvas.width - canvas.right,
      width: canvas.width - canvas.right - canvas.left,
      yt: canvas.top,
      yb: canvas.height - canvas.bottom,
      height: canvas.height - canvas.bottom - canvas.top,
    };

    if (!(isDefined(anchorX) && isDefined(anchorY)) && !(isDefined(x) && isDefined(y))) {
      return false;
    }

    if (
      isDefined(anchorX)
      && (anchorX < bounds.xl || bounds.xr < anchorX || anchorY < bounds.yt || bounds.yb < anchorY)
    ) {
      return false;
    }

    if (!this._root) {
      this._draw();
    }

    const shadowSettings = extend({
      x: '-50%', y: '-50%', width: '200%', height: '200%',
    }, options.shadow);

    const contentWidth = options.width > 0 ? options.width : null;
    const contentHeight = options.height > 0 ? options.height : null;

    const onRender = (): void => {
      const bBox = this._contentBBox = this.measureContent(this.widget, this._contentGroup);

      const size = this._size = {
        width: max(contentWidth, bBox.width) + options.paddingLeftRight * 2,
        height: max(contentHeight, bBox.height) + options.paddingTopBottom * 2,
        offset,
      };

      const xOff = shadowSettings.offsetX;
      const yOff = shadowSettings.offsetY;
      const blur = shadowSettings.blur * 2 + 1;
      const lm = max(blur - xOff, 0); // left margin
      const rm = max(blur + xOff, 0); // right margin
      const tm = max(blur - yOff, 0); // top margin
      const bm = max(blur + yOff, 0); // bottom margin

      this.margins = {
        lm, rm, tm, bm,
      };

      if (!isDefined(x)) {
        if (isDefined(offsetX)) {
          x = anchorX + offsetX;
        } else if (bounds.width < size.width) {
          x = round(bounds.xl + bounds.width / 2);
        } else {
          x = min(
            max(anchorX, Math.ceil(bounds.xl + size.width / 2 + lm)),
            Math.floor(bounds.xr - size.width / 2 - rm),
          );
        }
      } else {
        x += offsetX || 0;
        if (!isDefined(anchorX)) {
          anchorX = x;
        }
      }
      if (!isDefined(y)) {
        if (isDefined(offsetY)) {
          y = anchorY + offsetY;
        } else {
          const y_top = anchorY - options.arrowLength - size.height / 2 - offset;
          const y_bottom = anchorY + options.arrowLength + size.height / 2 + offset;
          const topOverflows = y_top - size.height / 2 - tm < bounds.yt;

          if (bounds.height < size.height + options.arrowLength) {
            y = round(bounds.yt + size.height / 2);
          } else if (topOverflows && y_bottom + size.height / 2 + bm < bounds.yb) {
            y = y_bottom;
            anchorY += offset;
          } else if (topOverflows) {
            y = round(bounds.yt + size.height / 2);
          } else {
            y = y_top;
            anchorY -= offset;
          }
        }
      } else {
        y += offsetY || 0;
        if (!isDefined(anchorY)) {
          anchorY = y + size.height / 2;
        }
      }

      this.anchorX = anchorX;
      this.anchorY = anchorY;
      this.move(x, y);
      this._root?.append(this.root);
    };

    if (this.contentTemplate.render) {
      this.contentTemplate.render({
        model: options,
        container: this._contentGroup.element,
        onRendered: onRender,
      });
    } else {
      this.contentTemplate({ group: this._contentGroup, onRender, ...restProps });
    }
    return true;
  }

  _draw(): void {
    const renderer = this.widget._renderer;
    const { options } = this;

    const shadowSettings = extend({
      x: '-50%', y: '-50%', width: '200%', height: '200%',
    }, options.shadow);
    const shadow = this._shadow = renderer.shadowFilter().attr(shadowSettings);

    const cloudSettings = { opacity: options.opacity, 'stroke-width': 0, fill: options.color };
    const borderOptions = options.border || {};

    if (borderOptions.visible) {
      extend(cloudSettings, {
        'stroke-width': borderOptions.width,
        stroke: borderOptions.color,
        'stroke-opacity': borderOptions.opacity,
        dashStyle: borderOptions.dashStyle,
      });
    }

    const group = this._root = renderer.g().append(this.root);
    if (options.type) {
      group.attr({ class: `dxc-${options.type}-annotation` });
    }
    const cloudGroup = renderer.g().attr({ filter: shadow.id }).append(group);
    this._cloud = renderer.path([], 'area').attr(cloudSettings).sharp().append(cloudGroup);

    this._contentGroup = renderer.g().append(group);
  }

  getBBox(): BBox {
    const size = this._size || {} as PlaqueSize;
    const margins = this.margins || {} as PlaqueMargins;
    const rotationAngle = getCloudAngle(size, this.x, this.y, this.anchorX, this.anchorY);
    return {
      x: Math.floor(this.x - size.width / 2 - margins.lm),
      y: Math.floor(
        this.y
          - size.height / 2
          - margins.tm
          - (rotationAngle === 270 ? this.options.arrowLength : 0),
      ),
      width: size.width + margins.lm + margins.rm,
      height:
        size.height
        + margins.tm
        + margins.bm
        + (rotationAngle === 90 || rotationAngle === 270 ? this.options.arrowLength : 0),
    };
  }

  clear(): this {
    if (this._root) {
      this._root.remove();
      this._shadow.remove();
      this._root = null;
    }
    return this;
  }

  customizeCloud(attr: SvgAttributes): void {
    if (this._cloud) {
      this._cloud.attr(attr);
    }
  }

  moveRoot(x: number, y: number): void {
    if (this._root) {
      this._root.move(x, y);
    }
  }

  move(x: number, y: number): void {
    x = round(x);
    y = round(y);
    this.x = x;
    this.y = y;

    const rotationAngle = getCloudAngle(this._size, x, y, this.anchorX, this.anchorY);
    const radRotationAngle = rotationAngle * PI / 180;

    this._cloud.attr({
      d: getCloudPoints(
        rotateSize(this._size, rotationAngle),
        x,
        y,
        rotateX(this.anchorX, this.anchorY, radRotationAngle, x, y),
        rotateY(this.anchorX, this.anchorY, radRotationAngle, x, y),
        this.options,
        this.bonded,
      ),
    })
      .rotate(rotationAngle, x, y);

    this.moveContentGroup(
      this.widget,
      this._contentGroup,
      x - this._contentBBox.x - this._contentBBox.width / 2,
      y - this._contentBBox.y - this._contentBBox.height / 2,
    );
  }

  hitTest(x: number, y: number): boolean {
    const { width, height } = this._size || {} as PlaqueSize;
    return Math.abs(x - this.x) <= width / 2 && Math.abs(y - this.y) <= height / 2;
  }
};

export type PlaqueInstance = InstanceType<typeof Plaque>;

/// #DEBUG
export function DEBUG_set_Plaque(value: typeof Plaque): void {
  Plaque = value;
}
/// #ENDDEBUG
