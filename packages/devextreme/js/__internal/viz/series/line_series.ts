/* eslint-disable func-names */

import { extend } from '@ts/core/utils/extend';
import { each } from '@ts/core/utils/iterator';
import { solveCubicEquation, trunc } from '@ts/core/utils/math';
import { clone } from '@ts/core/utils/object';
import type { AxisInstance } from '@ts/viz/axes/base_axis';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { SvgAttributes, SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type { Coords } from '@ts/viz/core/types';
import {
  extractColor,
  getCosAndSin,
  map,
  normalizeAngle,
} from '@ts/viz/core/utils';

import type {
  BezierPoint,
  ChartSeries,
  DrawPointOptions,
  LineElement,
  PolarPairParams,
  PolarSeries,
  SeriesSegment,
} from './base_series';
import type { PointInstance as SeriesPoint } from './points/base_point';
import { chart as chartScatterSeries, polar as polarScatterSeries } from './scatter_series';

const DISCRETE = 'discrete';

const {
  round, sqrt, min, max, abs,
} = Math;

function clonePoint<TPoint extends BezierPoint>(
  point: TPoint,
  newX: number,
  newY: number,
  newAngle?: number,
): TPoint {
  const p = clone(point);
  p.x = newX;
  p.y = newY;
  p.angle = newAngle;
  return p;
}

function getTangentPoint(
  point: SeriesPoint,
  prevPoint: SeriesPoint,
  centerPoint: Coords,
  tan: number,
  nextStepAngle: number,
): SeriesPoint {
  const correctAngle = point.angle + nextStepAngle;
  const cosSin = getCosAndSin(correctAngle);
  const x = centerPoint.x + (Number(point.radius) + tan * nextStepAngle) * cosSin.cos;
  const y = centerPoint.y - (Number(point.radius) + tan * nextStepAngle) * cosSin.sin;

  return clonePoint(prevPoint, x, y, correctAngle);
}

function obtainCubicBezierTCoef(
  p: number,
  p0: number,
  p1: number,
  p2: number,
  p3: number,
): number[] {
  const d = p0 - p;
  const c = 3 * p1 - 3 * p0;
  const b = 3 * p2 - 6 * p1 + 3 * p0;
  const a = p3 - 3 * p2 + 3 * p1 - p0;

  return solveCubicEquation(a, b, c, d);
}

const lineMethods = {
  autoHidePointMarkersEnabled(): boolean {
    return true;
  },

  _applyGroupSettings(
    this: ChartSeries,
    style: SvgAttributes,
    settings: SvgAttributes,
    group: SvgElementInstance,
  ): void {
    const groupSettings = extend(settings, style);
    this._applyElementsClipRect(groupSettings);
    group.attr(groupSettings);
  },

  _setGroupsSettings(this: ChartSeries, animationEnabled: boolean): void {
    const style = this._styles.normal;

    this._applyGroupSettings(style.elements, { class: 'dxc-elements' }, this._elementsGroup);
    if (this._bordersGroup) {
      this._applyGroupSettings(style.border, { class: 'dxc-borders' }, this._bordersGroup);
    }
    chartScatterSeries._setGroupsSettings.call(this, animationEnabled);
    if (animationEnabled && this._markersGroup) {
      this._markersGroup.attr({ opacity: 0.001 });
    }
  },

  _createGroups(this: ChartSeries): void {
    this._createGroup('_elementsGroup', this, this._group);
    if (this._areBordersVisible()) {
      this._createGroup('_bordersGroup', this, this._group);
    }
    chartScatterSeries._createGroups.call(this);
  },

  _areBordersVisible(): boolean {
    return false;
  },

  _getDefaultSegment(segment: SeriesSegment): SeriesSegment<Coords> {
    return {
      line: map(segment.line || [], (pt) => pt.getDefaultCoords()),
    };
  },

  _prepareSegment(points: SeriesPoint[]): SeriesSegment {
    return { line: points };
  },

  _parseLineOptions(options: ThemeValue, defaultColor: string): SvgAttributes {
    return {
      stroke: extractColor(options.color, true) || defaultColor,
      'stroke-width': options.width,
      dashStyle: options.dashStyle || 'solid',
    };
  },

  _parseStyle(this: ChartSeries, options: ThemeValue, defaultColor: string): SvgAttributes {
    return { elements: this._parseLineOptions(options, defaultColor) };
  },

  _applyStyle(this: ChartSeries, style: SvgAttributes): void {
    if (this._elementsGroup) {
      this._elementsGroup.attr(style.elements);
    }
    each(this._graphics || [], (_, graphic) => {
      if (graphic.line) {
        graphic.line.attr({ 'stroke-width': style.elements['stroke-width'] }).sharp();
      }
    });
  },

  _drawElement(
    this: ChartSeries,
    segment: SeriesSegment<Coords>,
    group: SvgElementInstance,
  ): LineElement {
    return { line: this._createMainElement(segment.line, { 'stroke-width': this._styles.normal.elements['stroke-width'] }).append(group) };
  },

  _removeElement(element: LineElement): void {
    element.line.remove();
  },

  _updateElement(
    element: LineElement,
    segment: SeriesSegment<Coords>,
    animate?: boolean,
    animationComplete?: () => void,
  ): void {
    const params = { points: segment.line };
    const lineElement = element.line;

    if (animate) {
      lineElement.animate(params, {}, animationComplete);
    } else {
      lineElement.attr(params);
    }
  },

  _animateComplete(this: ChartSeries): void {
    chartScatterSeries._animateComplete.call(this);
    if (this._markersGroup) {
      this._markersGroup.animate({ opacity: 1 }, { duration: this._defaultDuration });
    }
  },

  _animate(this: ChartSeries): void {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
    const that = this;
    const lastIndex = that._graphics.length - 1;
    each(that._graphics || [], (i, elem) => {
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let complete;
      if (i === lastIndex) {
        complete = function (): void {
          that._animateComplete();
        };
      }
      that._updateElement(elem, that._segments[i], true, complete);
    });
  },

  _drawPoint(this: ChartSeries, options: DrawPointOptions): void {
    chartScatterSeries._drawPoint.call(this, { point: options.point, groups: options.groups });
  },

  _createMainElement(
    this: ChartSeries,
    points: Coords[],
    settings: SvgAttributes,
  ): SvgElementInstance {
    return this._renderer.path(points, 'line').attr(settings);
  },

  _sortPoints(points: SeriesPoint[], rotated?: boolean): SeriesPoint[] {
    return rotated ? points.sort((p1, p2) => p2.y - p1.y) : points.sort((p1, p2) => p1.x - p2.x);
  },

  _drawSegment(
    this: ChartSeries,
    points: SeriesPoint[],
    animationEnabled: boolean,
    segmentCount: number,
    lastSegment?: boolean,
  ): void {
    const { rotated } = this._options;
    const segment = this._prepareSegment(points, rotated, lastSegment);

    this._segments.push(segment);
    if (!this._graphics[segmentCount]) {
      this._graphics[segmentCount] = this._drawElement(
        animationEnabled ? this._getDefaultSegment(segment) : segment,
        this._elementsGroup,
      );
    } else if (!animationEnabled) {
      this._updateElement(this._graphics[segmentCount], segment);
    }
  },

  _getTrackerSettings(this: ChartSeries): SvgAttributes {
    const defaultTrackerWidth = this._defaultTrackerWidth;
    const strokeWidthFromElements = this._styles.normal.elements['stroke-width'];
    return {
      'stroke-width': strokeWidthFromElements > defaultTrackerWidth ? strokeWidthFromElements : defaultTrackerWidth,
      fill: 'none',
    };
  },

  _getMainPointsFromSegment(segment: SeriesSegment): SeriesPoint[] {
    return segment.line;
  },

  _drawTrackerElement(this: ChartSeries, segment: SeriesSegment): SvgElementInstance {
    return this._createMainElement(
      this._getMainPointsFromSegment(segment),
      this._getTrackerSettings(segment),
    );
  },

  _updateTrackerElement(
    this: ChartSeries,
    segment: SeriesSegment,
    element: SvgElementInstance,
  ): void {
    const settings = this._getTrackerSettings(segment);
    settings.points = this._getMainPointsFromSegment(segment);
    element.attr(settings);
  },

  checkSeriesViewportCoord(
    this: ChartSeries,
    axis: AxisInstance,
    coord: number,
  ): boolean {
    if (!chartScatterSeries.checkSeriesViewportCoord.call(this)) {
      return false;
    }
    const range = axis.isArgumentAxis ? this.getArgumentRange() : this.getViewport();
    const minCoord = axis
      .getTranslator()
      .translate(range.categories ? range.categories[0] : range.min);
    const maxCoord = axis
      .getTranslator()
      .translate(range.categories ? range.categories[range.categories.length - 1] : range.max);
    const { rotated } = this.getOptions();
    const { inverted } = axis.getOptions();

    return (axis.isArgumentAxis && ((!rotated && !inverted) || (rotated && inverted)))
            || (!axis.isArgumentAxis && ((rotated && !inverted) || (!rotated && inverted)))
      ? coord >= minCoord && coord <= maxCoord : coord >= maxCoord && coord <= minCoord;
  },
};
const lineSeries = extend({}, chartScatterSeries, lineMethods, {
  getPointCenterByArg(this: ChartSeries, arg: ThemeValue): Coords {
    const value = this.getArgumentAxis().getTranslator().translate(arg);
    return { x: value, y: value };
  },

  getSeriesPairCoord(
    this: ChartSeries,
    coord: number,
    isArgument: boolean,
  ): number | null {
    let oppositeCoord = null;
    const nearestPoints = this._getNearestPointsByCoord(coord, isArgument);
    const needValueCoord = (isArgument && !this._options.rotated)
      || (!isArgument && this._options.rotated);

    for (const p of nearestPoints) {
      const k = (p[1].vy - p[0].vy) / (p[1].vx - p[0].vx);
      const b = p[0].vy - p[0].vx * k;
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let tmpCoord;

      if (p[1].vx - p[0].vx === 0) {
        tmpCoord = needValueCoord ? p[0].vy : p[0].vx;
      } else {
        tmpCoord = needValueCoord ? k * coord + b : (coord - b) / k;
      }

      if (this._checkAxisVisibleAreaCoord(!isArgument, tmpCoord)) {
        oppositeCoord = tmpCoord;
        break;
      }
    }

    return oppositeCoord;
  },
});
const stepLineSeries = extend({}, lineSeries, {
  _calculateStepLinePoints(this: ChartSeries, points: SeriesPoint[]): SeriesPoint[] {
    const segment: SeriesPoint[] = [];
    const coordName = this._options.rotated ? 'x' : 'y';

    each(points, (i, pt) => {
      if (!i) {
        segment.push(pt);
        return;
      }
      const step = segment[segment.length - 1][coordName];
      if (step !== pt[coordName]) {
        const point = clone(pt);
        point[coordName] = step;
        segment.push(point);
      }
      segment.push(pt);
    });
    return segment;
  },

  _prepareSegment(this: ChartSeries, points: SeriesPoint[]): SeriesSegment {
    return lineSeries._prepareSegment(this._calculateStepLinePoints(points));
  },

  getSeriesPairCoord(
    this: ChartSeries,
    coord: number,
    isArgument: boolean,
  ): number | undefined {
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
    let oppositeCoord: number | undefined;
    const { rotated } = this._options;
    const isOpposite = (!isArgument && !rotated) || (isArgument && rotated);
    const coordName = !isOpposite ? 'vx' : 'vy';
    const oppositeCoordName = !isOpposite ? 'vy' : 'vx';
    const nearestPoints = this._getNearestPointsByCoord(coord, isArgument);

    for (const p of nearestPoints) {
      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let tmpCoord;

      if (isArgument) {
        tmpCoord = coord !== p[1][coordName] ? p[0][oppositeCoordName] : p[1][oppositeCoordName];
      } else {
        tmpCoord = coord === p[0][coordName] ? p[0][oppositeCoordName] : p[1][oppositeCoordName];
      }

      if (this._checkAxisVisibleAreaCoord(!isArgument, tmpCoord)) {
        oppositeCoord = tmpCoord;
        break;
      }
    }

    return oppositeCoord;
  },
});
const splineSeries = extend({}, lineSeries, {

  _calculateBezierPoints<TPoint extends BezierPoint>(src: TPoint[], rotated?: boolean): TPoint[] {
    const bezierPoints: TPoint[] = [];
    const pointsCopy = src;
    const checkExtremum = function (
      otherPointCoord: number,
      pointCoord: number,
      controlCoord: number,
    ): number {
      return (otherPointCoord > pointCoord && controlCoord > otherPointCoord)
        || (otherPointCoord < pointCoord && controlCoord < otherPointCoord)
        ? otherPointCoord
        : controlCoord;
    };

    if (pointsCopy.length !== 1) {
      pointsCopy.forEach((curPoint, i) => {
        /* eslint-disable-next-line @typescript-eslint/init-declarations --
           set in the branches below */
        let leftControlX;
        /* eslint-disable-next-line @typescript-eslint/init-declarations --
           set in the branches below */
        let leftControlY;
        /* eslint-disable-next-line @typescript-eslint/init-declarations --
           set in the branches below */
        let rightControlX;
        /* eslint-disable-next-line @typescript-eslint/init-declarations --
           set in the branches below */
        let rightControlY;
        const prevPoint = pointsCopy[i - 1];
        const nextPoint = pointsCopy[i + 1];
        const lambda = 0.5;
        /* eslint-disable-next-line @typescript-eslint/init-declarations --
           set in the branches below */
        let xc;
        /* eslint-disable-next-line @typescript-eslint/init-declarations --
           set in the branches below */
        let yc;
        /* eslint-disable-next-line @typescript-eslint/init-declarations --
           set in the branches below */
        let shift;

        if (!i || i === pointsCopy.length - 1) {
          bezierPoints.push(curPoint, curPoint);
          return;
        }

        const xCur = curPoint.x;
        const yCur = curPoint.y;
        let x1 = prevPoint.x;
        let x2 = nextPoint.x;
        let y1 = prevPoint.y;
        let y2 = nextPoint.y;

        // check for extremum
        const curIsExtremum = !!((!rotated && ((yCur <= prevPoint.y && yCur <= nextPoint.y)
                            || (yCur >= prevPoint.y && yCur >= nextPoint.y)))
                        || (rotated && ((xCur <= prevPoint.x && xCur <= nextPoint.x)
                            || (xCur >= prevPoint.x && xCur >= nextPoint.x))));

        if (curIsExtremum) {
          if (!rotated) {
            rightControlY = yCur;
            leftControlY = yCur;
            rightControlX = (xCur + nextPoint.x) / 2;
            leftControlX = (xCur + prevPoint.x) / 2;
          } else {
            rightControlX = xCur;
            leftControlX = xCur;
            rightControlY = (yCur + nextPoint.y) / 2;
            leftControlY = (yCur + prevPoint.y) / 2;
          }
        } else {
          const a = y2 - y1;
          const b = x1 - x2;
          const c = y1 * x2 - x1 * y2;

          if (!rotated) {
            if (!b) {
              bezierPoints.push(curPoint, curPoint, curPoint);
              return;
            }
            xc = xCur;
            yc = (-1 * (a * xc + c)) / b;
            shift = yc - yCur;
            y1 -= shift;
            y2 -= shift;
          } else {
            if (!a) {
              bezierPoints.push(curPoint, curPoint, curPoint);
              return;
            }
            yc = yCur;
            xc = (-1 * (b * yc + c)) / a;
            shift = xc - xCur;
            x1 -= shift;
            x2 -= shift;
          }
          rightControlX = (xCur + lambda * x2) / (1 + lambda);
          rightControlY = (yCur + lambda * y2) / (1 + lambda);

          leftControlX = (xCur + lambda * x1) / (1 + lambda);
          leftControlY = (yCur + lambda * y1) / (1 + lambda);
        }

        // check control points for extremum
        if (!rotated) {
          leftControlY = checkExtremum(prevPoint.y, yCur, leftControlY);
          rightControlY = checkExtremum(nextPoint.y, yCur, rightControlY);
        } else {
          leftControlX = checkExtremum(prevPoint.x, xCur, leftControlX);
          rightControlX = checkExtremum(nextPoint.x, xCur, rightControlX);
        }

        const leftPoint = clonePoint(curPoint, leftControlX, leftControlY);
        const rightPoint = clonePoint(curPoint, rightControlX, rightControlY);
        bezierPoints.push(leftPoint, curPoint, rightPoint);
      });
    } else {
      bezierPoints.push(pointsCopy[0]);
    }
    return bezierPoints;
  },

  _prepareSegment(
    this: ChartSeries,
    points: SeriesPoint[],
    rotated?: boolean,
  ): SeriesSegment {
    return lineSeries._prepareSegment(this._calculateBezierPoints(points, rotated));
  },

  _createMainElement(
    this: ChartSeries,
    points: Coords[],
    settings: SvgAttributes,
  ): SvgElementInstance {
    return this._renderer.path(points, 'bezier').attr(settings);
  },

  getSeriesPairCoord(
    this: ChartSeries,
    coord: number,
    isArgument: boolean,
  ): number | null {
    let oppositeCoord: number | null = null;
    const isOpposite = (!isArgument && !this._options.rotated)
      || (isArgument && this._options.rotated);
    const coordName = !isOpposite ? 'vx' : 'vy';
    const bezierCoordName = !isOpposite ? 'x' : 'y';
    const oppositeCoordName = !isOpposite ? 'vy' : 'vx';
    const bezierOppositeCoordName = !isOpposite ? 'y' : 'x';
    const axis = !isArgument ? this.getArgumentAxis() : this.getValueAxis();
    const visibleArea = axis.getVisibleArea();
    const nearestPoints = this._getNearestPointsByCoord(coord, isArgument);

    for (const p of nearestPoints) {
      if (p.length === 1) {
        if (visibleArea[0] <= p[0][oppositeCoordName]
          && visibleArea[1] >= p[0][oppositeCoordName]) {
          oppositeCoord = p[0][oppositeCoordName];
        }
      } else {
        const ts = obtainCubicBezierTCoef(
          coord,
          p[0][coordName],
          p[1][bezierCoordName],
          p[2][bezierCoordName],
          p[3][coordName],
        );

        /* eslint-disable max-depth -- the nested steps share the loop state */
        for (const t of ts) {
          if (t >= 0 && t <= 1) {
            const tmpCoord = (1 - t) ** 3 * p[0][oppositeCoordName]
              + 3 * (1 - t) ** 2 * t * p[1][bezierOppositeCoordName]
              + 3 * (1 - t) * t * t * p[2][bezierOppositeCoordName]
              + t * t * t * p[3][oppositeCoordName];
            if (visibleArea[0] <= tmpCoord && visibleArea[1] >= tmpCoord) {
              oppositeCoord = tmpCoord;
            }
          }
        }
        /* eslint-enable max-depth */
      }

      if (oppositeCoord !== null) {
        break;
      }
    }

    return oppositeCoord;
  },

  _getNearestPoints(
    point: SeriesPoint,
    nextPoint: SeriesPoint,
    bezierPoints: SeriesPoint[],
  ): SeriesPoint[] {
    const index = bezierPoints.indexOf(point);
    return [point, bezierPoints[index + 1], bezierPoints[index + 2], nextPoint];
  },

  _getBezierPoints(this: ChartSeries): SeriesPoint[] {
    return this._segments.length > 0
      ? this._segments.reduce<SeriesPoint[]>((a, seg) => a.concat(seg.line), [])
      : [];
  },
});
const polarLineSeries = extend({}, polarScatterSeries, lineMethods, {
  _sortPoints(points: SeriesPoint[]): SeriesPoint[] {
    return points;
  },

  _prepareSegment(
    this: PolarSeries,
    points: SeriesPoint[],
    rotated?: boolean,
    lastSegment?: boolean,
  ): SeriesSegment {
    let preparedPoints: SeriesPoint[] = [];
    const centerPoint = this.getValueAxis().getCenter();
    if (lastSegment) {
      this._closeSegment(points);
    }

    if (this.argumentAxisType !== DISCRETE && this.valueAxisType !== DISCRETE) {
      for (let i = 1; i < points.length; i += 1) {
        preparedPoints = preparedPoints.concat(
          this._getTangentPoints(points[i], points[i - 1], centerPoint, i === points.length - 1),
        );
      }
      if (!preparedPoints.length) { // T174220
        preparedPoints = points;
      }
    } else {
      return lineSeries._prepareSegment.call(this, points);
    }

    return { line: preparedPoints };
  },

  _getRemainingAngle(angle: number): number {
    const normAngle = normalizeAngle(angle);
    return angle >= 0 ? 360 - normAngle : -normAngle;
  },

  _closeSegment(this: PolarSeries, points: SeriesPoint[]): void {
    const point = this._segments.length ? this._segments[0].line[0] : points[0];
    let newPoint: SeriesPoint | undefined = clonePoint(point, point.x, point.y, point.angle);
    newPoint = this._modifyReflectedPoint(newPoint, points[points.length - 1]);
    if (newPoint) {
      points.push(newPoint);
    }
  },

  _modifyReflectedPoint(
    this: PolarSeries,
    point: SeriesPoint,
    lastPoint: SeriesPoint,
  ): SeriesPoint | undefined {
    if (lastPoint.angle === point.angle) {
      return undefined;
    }

    if (normalizeAngle(round(lastPoint.angle)) === normalizeAngle(round(point.angle))) {
      point.angle = lastPoint.angle;
    } else {
      const differenceAngle = lastPoint.angle - point.angle;
      point.angle = lastPoint.angle + this._getRemainingAngle(differenceAngle);
    }
    return point;
  },

  _getTangentPoints(
    this: PolarSeries,
    point: SeriesPoint,
    prevPoint: SeriesPoint,
    centerPoint: Coords,
    isLastSegment: boolean,
  ): SeriesPoint[] {
    let tangentPoints: SeriesPoint[] = [];
    const betweenAngle = Math.round(prevPoint.angle - point.angle);
    const tan = (Number(prevPoint.radius) - Number(point.radius)) / betweenAngle;

    if (betweenAngle === 0) {
      tangentPoints = [prevPoint, point];
    } else if (betweenAngle > 0) {
      const angle = isLastSegment ? betweenAngle : betweenAngle - 1;
      for (let i = angle; i >= 0; i -= 1) {
        tangentPoints.push(getTangentPoint(point, prevPoint, centerPoint, tan, i));
      }
    } else {
      const angle = isLastSegment ? betweenAngle : betweenAngle + 1;
      for (let i = 0; i >= angle; i -= 1) {
        tangentPoints.push(getTangentPoint(point, prevPoint, centerPoint, tan, betweenAngle - i));
      }
    }
    return tangentPoints;
  },

  getSeriesPairCoord(
    this: PolarSeries,
    params: PolarPairParams,
    isArgument: boolean,
  ): Coords | undefined {
    const argAxis = this.getArgumentAxis();
    const paramName = isArgument ? 'angle' : 'radius';
    const coordParam = params[paramName];
    const centerPoint = argAxis.getCenter();
    const getLengthByCoords = (p1: Coords, p2: Coords): number => sqrt(
      (p1.x - p2.x) ** 2 + (p1.y - p2.y) ** 2,
    );
    const isInsideInterval = (prevPoint: Coords, point: Coords, { x, y }: Coords): boolean => (
      getLengthByCoords({ x, y }, centerPoint) <= argAxis.getRadius()
      && min(prevPoint.x, point.x) <= x
      && max(prevPoint.x, point.x) >= x
      && min(prevPoint.y, point.y) <= y
      && max(prevPoint.y, point.y) >= y
    );
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let coords: Coords | undefined;

    const neighborPoints = this.getNeighborPoints(coordParam, paramName);

    if (neighborPoints.length === 1) {
      [coords] = neighborPoints;
    } else if (neighborPoints.length > 1) {
      const prevPoint = neighborPoints[0];
      const point = neighborPoints[1];

      if (this.argumentAxisType !== DISCRETE && this.valueAxisType !== DISCRETE) {
        /* eslint-disable-next-line @typescript-eslint/init-declarations --
           set in the branches below */
        let tan: number;
        /* eslint-disable-next-line @typescript-eslint/init-declarations --
           set in the branches below */
        let stepAngle: number;

        if (isArgument) {
          tan = (Number(prevPoint.radius) - Number(point.radius)) / (prevPoint.angle - point.angle);
          stepAngle = Number(coordParam) - point.angle;
        } else {
          tan = (Number(prevPoint.radius) - Number(point.radius)) / (prevPoint.angle - point.angle);
          stepAngle = (Number(coordParam) - Number(point.radius)) / tan;
        }
        coords = getTangentPoint(point, prevPoint, centerPoint, tan, stepAngle);
      } else if (isArgument) {
        const cosSin = getCosAndSin(-Number(coordParam));
        const k1 = (point.y - prevPoint.y) / (point.x - prevPoint.x);
        const b1 = prevPoint.y - prevPoint.x * k1;
        const k2 = cosSin.sin / cosSin.cos;
        const b2 = centerPoint.y - k2 * centerPoint.x;

        const x = (b2 - b1) / (k1 - k2);
        const y = k1 * x + b1;
        const quarter = abs(trunc((360 + Number(coordParam)) / 90) % 4);
        if (
          isInsideInterval(prevPoint, point, { x, y })
          && ((quarter === 0 && x >= centerPoint.x && y <= centerPoint.y)
            || (quarter === 1 && x <= centerPoint.x && y <= centerPoint.y)
            || (quarter === 2 && x <= centerPoint.x && y >= centerPoint.y)
            || (quarter === 3 && x >= centerPoint.x && y >= centerPoint.y))
        ) {
          coords = { x, y };
        }
      } else {
        const k = (point.y - prevPoint.y) / (point.x - prevPoint.x);
        const y0 = prevPoint.y - prevPoint.x * k;

        const a = 1 + k * k;
        const b = -2 * centerPoint.x + 2 * k * y0 - 2 * k * centerPoint.y;
        const c = -(Number(coordParam) ** 2) + (y0 - centerPoint.y) ** 2 + centerPoint.x ** 2;
        const d = b * b - 4 * a * c;
        if (d >= 0) {
          const x1 = (-b - sqrt(d)) / (2 * a);
          const x2 = (-b + sqrt(d)) / (2 * a);
          const y1 = k * x1 + y0;
          const y2 = k * x2 + y0;
          coords = [{ x: x1, y: y1 }, { x: x2, y: y2 }]
            .find((candidate) => isInsideInterval(prevPoint, point, candidate));
        }
      }
    }

    return coords;
  },

  getNeighborPoints(
    this: PolarSeries,
    param: number | undefined,
    paramName: 'angle' | 'radius',
  ): SeriesPoint[] {
    let points = this.getPoints();
    const neighborPoints: SeriesPoint[] = [];

    if (this.getOptions().closed) {
      points = extend(true, [], points);
      const lastPoint = points[points.length - 1];
      const firstPointCopy = clonePoint(points[0], points[0].x, points[0].y, points[0].angle);
      const lastPointCopy = clonePoint(lastPoint, lastPoint.x, lastPoint.y, lastPoint.angle);
      const rearwardRefPoint = this._modifyReflectedPoint(firstPointCopy, lastPoint);
      const forwardRefPoint = this._modifyReflectedPoint(lastPointCopy, points[0]);
      if (forwardRefPoint) {
        points.unshift(forwardRefPoint);
      }
      if (rearwardRefPoint) {
        points.push(rearwardRefPoint);
      }
    }

    for (let i = 1; i < points.length; i += 1) {
      if (points[i - 1][paramName] === param) {
        neighborPoints.push(points[i - 1]);
      } else if (points[i][paramName] === param) {
        neighborPoints.push(points[i]);
      } else if (
        (Number(points[i][paramName]) > Number(param)
        && Number(points[i - 1][paramName]) < Number(param))
        || (Number(points[i - 1][paramName]) > Number(param)
        && Number(points[i][paramName]) < Number(param))
      ) {
        neighborPoints.push(points[i - 1]);
        neighborPoints.push(points[i]);
      }
      if (neighborPoints.length > 0) {
        break;
      }
    }

    return neighborPoints;
  },
});

const chart = { line: lineSeries, stepline: stepLineSeries, spline: splineSeries };
const polar = { line: polarLineSeries };

export {
  chart,
  polar,
};
