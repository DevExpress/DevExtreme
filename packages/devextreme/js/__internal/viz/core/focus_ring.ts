import type { RendererInstance, SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type { BBox } from '@ts/viz/core/types';
import { getCosAndSin, normalizeAngle } from '@ts/viz/core/utils';

export const FOCUS_RING_WIDTH = 2;
export const FOCUS_RING_GAP = 2;
const FOCUS_RING_OUTER_GAP = 1;
const FOCUS_RING_HALO_WIDTH = FOCUS_RING_GAP + FOCUS_RING_WIDTH + FOCUS_RING_OUTER_GAP;
const FOCUS_RING_CENTER_OFFSET = FOCUS_RING_GAP + FOCUS_RING_WIDTH / 2;
const FOCUS_RING_HALO_CENTER_OFFSET = FOCUS_RING_HALO_WIDTH / 2;
const FOCUS_RING_LINE_OUTER_OFFSET = FOCUS_RING_CENTER_OFFSET + FOCUS_RING_WIDTH / 2;
const FULL_CIRCLE = 360;

export interface FocusRingColors {
  ring: string;
  halo: string;
}

export interface FocusRingArc {
  x: number;
  y: number;
  innerRadius: number;
  outerRadius: number;
  startAngle: number;
  endAngle: number;
}

export interface FocusRingBounds {
  width: number;
  height: number;
}

interface CanvasEdge {
  angle: number;
  room: number;
}

interface FocusRingStroke {
  color: string;
  width: number;
  offset: number;
}

function getStrokes(colors: FocusRingColors): FocusRingStroke[] {
  return [
    { color: colors.halo, width: FOCUS_RING_HALO_WIDTH, offset: FOCUS_RING_HALO_CENTER_OFFSET },
    { color: colors.ring, width: FOCUS_RING_WIDTH, offset: FOCUS_RING_CENTER_OFFSET },
  ];
}

function getStrokeAttributes(stroke: FocusRingStroke): Record<string, string | number> {
  return { fill: 'none', stroke: stroke.color, 'stroke-width': stroke.width };
}

function keepInBounds(value: number, size: number, reach: number): number {
  return Math.min(Math.max(value, reach), size - reach);
}

export function fitFocusRingBox(box: BBox, bounds: FocusRingBounds): BBox {
  const left = keepInBounds(box.x, bounds.width, FOCUS_RING_LINE_OUTER_OFFSET);
  const top = keepInBounds(box.y, bounds.height, FOCUS_RING_LINE_OUTER_OFFSET);
  const right = keepInBounds(box.x + box.width, bounds.width, FOCUS_RING_LINE_OUTER_OFFSET);
  const bottom = keepInBounds(box.y + box.height, bounds.height, FOCUS_RING_LINE_OUTER_OFFSET);
  return {
    x: left, y: top, width: right - left, height: bottom - top,
  };
}

export function drawRectFocusRing(
  renderer: RendererInstance,
  group: SvgElementInstance,
  box: BBox,
  colors: FocusRingColors,
  cornerRadius = 0,
): void {
  getStrokes(colors).forEach((stroke) => {
    const outerOffset = stroke.offset + stroke.width / 2;
    renderer.rect(
      box.x - outerOffset,
      box.y - outerOffset,
      box.width + outerOffset * 2,
      box.height + outerOffset * 2,
    ).attr({
      ...getStrokeAttributes(stroke),
      rx: cornerRadius + stroke.offset,
      ry: cornerRadius + stroke.offset,
    }).append(group);
  });
}

export function drawCircleFocusRing(
  renderer: RendererInstance,
  group: SvgElementInstance,
  x: number,
  y: number,
  radius: number,
  colors: FocusRingColors,
): void {
  getStrokes(colors).forEach((stroke) => {
    renderer.circle(x, y, radius + stroke.offset)
      .attr(getStrokeAttributes(stroke))
      .append(group);
  });
}

function isAngleInArc(angle: number, arc: FocusRingArc): boolean {
  const span = normalizeAngle(arc.endAngle - arc.startAngle) || FULL_CIRCLE;
  return normalizeAngle(angle - arc.startAngle) <= span;
}

function getArcReach(arc: FocusRingArc, radius: number, angle: number): number {
  if (isAngleInArc(angle, arc)) {
    return radius;
  }
  return Math.max(
    radius * getCosAndSin(arc.startAngle - angle).cos,
    radius * getCosAndSin(arc.endAngle - angle).cos,
    0,
  );
}

function getCanvasEdges(arc: FocusRingArc, bounds: FocusRingBounds): CanvasEdge[] {
  return [
    { angle: 0, room: bounds.width - arc.x },
    { angle: 90, room: arc.y },
    { angle: 180, room: arc.x },
    { angle: 270, room: bounds.height - arc.y },
  ];
}

function getArcInwardShift(arc: FocusRingArc, bounds: FocusRingBounds): number {
  const lineReach = arc.outerRadius + FOCUS_RING_LINE_OUTER_OFFSET;
  const overflows = getCanvasEdges(arc, bounds)
    .map(({ angle, room }) => getArcReach(arc, lineReach, angle) - room);
  return Math.max(0, ...overflows);
}

export function drawArcFocusRing(
  renderer: RendererInstance,
  group: SvgElementInstance,
  arc: FocusRingArc,
  colors: FocusRingColors,
  bounds: FocusRingBounds,
): void {
  const inwardShift = getArcInwardShift(arc, bounds);
  getStrokes(colors).forEach((stroke) => {
    const innerRadius = arc.innerRadius > 0 ? Math.max(arc.innerRadius - stroke.offset, 0) : 0;
    renderer.arc(
      arc.x,
      arc.y,
      innerRadius,
      arc.outerRadius + stroke.offset - inwardShift,
      arc.startAngle,
      arc.endAngle,
    ).attr({ ...getStrokeAttributes(stroke), 'stroke-linejoin': 'round' }).append(group);
  });
}

type PolygonPoint = [number, number];

const SHARP_CORNER_MITER_LIMIT = 0.5;

function toPolygonPoints(coords: number[]): PolygonPoint[] {
  const points: PolygonPoint[] = [];
  for (let index = 0; index + 1 < coords.length; index += 2) {
    const point: PolygonPoint = [coords[index], coords[index + 1]];
    const previous = points[points.length - 1];
    if (!previous || previous[0] !== point[0] || previous[1] !== point[1]) {
      points.push(point);
    }
  }
  const [first] = points;
  const last = points[points.length - 1];
  if (points.length > 1 && first[0] === last[0] && first[1] === last[1]) {
    points.pop();
  }
  return points;
}

function getPolygonOrientation(points: PolygonPoint[]): number {
  const doubleArea = points.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = points[(index + 1) % points.length];
    return sum + x * nextY - nextX * y;
  }, 0);
  return doubleArea >= 0 ? 1 : -1;
}

function getOutwardNormal(
  from: PolygonPoint,
  to: PolygonPoint,
  orientation: number,
): PolygonPoint {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const dx = (to[0] - from[0]) / length;
  const dy = (to[1] - from[1]) / length;
  return [dy * orientation, -dx * orientation];
}

function offsetPolygon(coords: number[], distance: number): number[] {
  const points = toPolygonPoints(coords);
  const orientation = getPolygonOrientation(points);
  return points.flatMap((point, index) => {
    const previous = points[(index + points.length - 1) % points.length];
    const next = points[(index + 1) % points.length];
    const [n1x, n1y] = getOutwardNormal(previous, point, orientation);
    const [n2x, n2y] = getOutwardNormal(point, next, orientation);
    const miterDenominator = 1 + n1x * n2x + n1y * n2y;
    if (miterDenominator < SHARP_CORNER_MITER_LIMIT) {
      return [
        point[0] + n1x * distance, point[1] + n1y * distance,
        point[0] + n2x * distance, point[1] + n2y * distance,
      ];
    }
    return [
      point[0] + ((n1x + n2x) / miterDenominator) * distance,
      point[1] + ((n1y + n2y) / miterDenominator) * distance,
    ];
  });
}

export function drawPolygonFocusRing(
  renderer: RendererInstance,
  group: SvgElementInstance,
  coords: number[],
  colors: FocusRingColors,
  bounds: FocusRingBounds,
  edgeOffset = 0,
): void {
  const reach = edgeOffset + FOCUS_RING_LINE_OUTER_OFFSET;
  const coordsInBounds = coords.map((value, index) => keepInBounds(
    value,
    index % 2 === 0 ? bounds.width : bounds.height,
    reach,
  ));
  getStrokes(colors).forEach((stroke) => {
    renderer.path(offsetPolygon(coordsInBounds, edgeOffset + stroke.offset), 'area')
      .attr({ ...getStrokeAttributes(stroke), 'stroke-linejoin': 'round' })
      .append(group);
  });
}

export function drawOutlineFocusRing(
  renderer: RendererInstance,
  group: SvgElementInstance,
  outline: string,
  box: BBox,
  colors: FocusRingColors,
  edgeOffset = 0,
): SvgElementInstance {
  const margin = edgeOffset + FOCUS_RING_HALO_WIDTH + FOCUS_RING_OUTER_GAP;
  const left = box.x - margin;
  const top = box.y - margin;
  const right = box.x + box.width + margin;
  const bottom = box.y + box.height + margin;
  const outsideOfOutline = renderer.clipShape(renderer.path, [[], 'area']);
  outsideOfOutline.attr({
    d: `M ${left} ${top} H ${right} V ${bottom} H ${left} Z ${outline}`,
    'clip-rule': 'evenodd',
  });
  group.attr({ 'clip-path': outsideOfOutline.id });

  const bands = [
    { color: colors.halo, reach: FOCUS_RING_HALO_WIDTH },
    { color: colors.ring, reach: FOCUS_RING_LINE_OUTER_OFFSET },
    { color: colors.halo, reach: FOCUS_RING_GAP },
  ];
  bands.forEach(({ color, reach }) => {
    renderer.path([], 'area')
      .attr({
        d: outline,
        fill: 'none',
        stroke: color,
        'stroke-width': (edgeOffset + reach) * 2,
        'stroke-linejoin': 'round',
      })
      .append(group);
  });
  return outsideOfOutline;
}
