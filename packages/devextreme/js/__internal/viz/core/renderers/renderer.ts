/* eslint-disable max-classes-per-file -- the SVG element classes and their renderer */
/* eslint-disable @typescript-eslint/prefer-optional-chain */
/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/no-use-before-define */

import type { Coordinates } from '@js/core/renderer';
import { domAdapter } from '@ts/core/dom_adapter';
import { renderer as $ } from '@ts/core/renderer';
import type { Renderer as CoreRenderer } from '@ts/core/renderer_base';
import { callOnce } from '@ts/core/utils/call_once';
import { getSvgMarkup } from '@ts/core/utils/svg';
import { isDefined } from '@ts/core/utils/type';
import { getWindow } from '@ts/core/utils/window';
import eventsEngine from '@ts/events/core/events_engine';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { Animation, AnimationOptions } from '@ts/viz/core/renderers/animation';
import { AnimationController } from '@ts/viz/core/renderers/animation';
import type { BBox } from '@ts/viz/core/types';
import type { ArcParams } from '@ts/viz/core/utils';
import {
  getNextDefsSvgId,
  normalizeArcParams,
  normalizeBBox,
  normalizeEnum,
  rotateBBox,
} from '@ts/viz/core/utils';

const window = getWindow();

const { max, round } = Math;

const SHARPING_CORRECTION = 0.5;
const ARC_COORD_PREC = 5;

const LIGHTENING_HASH = '@filter::lightening';

const pxAddingExceptions = {
  'column-count': true,
  'fill-opacity': true,
  'flex-grow': true,
  'flex-shrink': true,
  'font-weight': true,
  'line-height': true,
  opacity: true,
  order: true,
  orphans: true,
  widows: true,
  'z-index': true,
  zoom: true,
};

const KEY_TEXT = 'text';
const KEY_STROKE = 'stroke';
const KEY_STROKE_WIDTH = 'stroke-width';
const KEY_STROKE_OPACITY = 'stroke-opacity';
const KEY_FONT_SIZE = 'font-size';
const KEY_FONT_STYLE = 'font-style';
const KEY_FONT_WEIGHT = 'font-weight';
const KEY_TEXT_DECORATION = 'text-decoration';
const KEY_TEXTS_ALIGNMENT = 'textsAlignment';
const NONE = 'none';
const DEFAULT_FONT_SIZE = 12;
const ELLIPSIS = '...';

export type SvgAttributes = Record<string, ThemeValue>;

type PathSegment = (number | string)[];

type FuncIriCallback = (() => void) & { renderer?: RendererInstance };

interface FuncIriCallbacks {
  add: (fn: FuncIriCallback) => void;
  remove: (fn?: FuncIriCallback) => void;
  removeByRenderer: (renderer: RendererInstance) => void;
  fire: () => void;
}

interface FuncIriNode extends ChildNode {
  _fixFuncIri?: FuncIriCallback;
  readonly childNodes: NodeListOf<FuncIriNode>;
}

export interface SvgDomElement extends SVGElement {
  _fixFuncIri?: FuncIriCallback;
  cloneNode: (deep?: boolean) => SvgDomElement;
  getBBox?: () => DOMRect;
  offsetWidth?: number;
  offsetHeight?: number;
}

interface SvgTextDomElement extends SvgDomElement {
  textContent: string;
}

interface ElementContainer {
  element: Node;
}

interface LinkState {
  is: boolean;
  name: string;
  after?: string;
  i?: number;
}

interface ElementLink extends LinkState {
  to: SvgElementInstance;
  virtual?: undefined;
}

interface VirtualLink extends LinkState {
  virtual: true;
}

interface LinkedItem {
  _link: ElementLink | VirtualLink;
}

interface CssTarget {
  element: ElementCSSInlineStyle;
  _styles: SvgAttributes;
}

interface HatchingTarget {
  renderer: RendererInstance;
  _hatching?: string | null;
  _filter?: string | null;
}

interface TextItem {
  value: string;
  height?: ThemeValue;
  line?: number;
  style?: SvgAttributes;
  className?: string;
  inherits?: boolean;
  tspan?: ThemeValue;
  stroke?: ThemeValue;
  startBox?: ThemeValue;
  endBox?: ThemeValue;
  endIndex?: number;
  hasEllipsis?: boolean;
}

interface TextLine {
  commonLength: number;
  parts: TextItem[];
}

interface TextOverflowOptions {
  wordWrap?: string;
  textOverflow?: string;
  hideOverflowEllipsis?: boolean;
}

interface MaxSizeResult {
  rowCount: number;
  textChanged: boolean;
  textIsEmpty: boolean;
}

interface ElementAnimationOptions {
  [option: string]: ThemeValue;
  step?: (easedProgress: number, progress: number) => void;
  complete?: () => void;
}

interface RendererOptions {
  container: Element;
  cssClass?: string;
  pathModified?: boolean;
}

interface RendererSettings {
  rtl?: boolean;
  encodeHtml?: boolean;
  animation?: ThemeValue;
}

interface RendererAnimationOptions {
  [option: string]: ThemeValue;
  enabled: boolean;
  duration: number;
  easing: string;
}

interface GradientStop {
  offset: ThemeValue;
  'stop-color'?: string;
  color?: string;
  opacity?: ThemeValue;
}

interface Hatching {
  direction?: string;
  step?: number;
  width?: number;
  opacity?: number;
}

interface PatternTemplate {
  render: (options: { container: Element }) => void;
}

interface DefsStorageItem {
  pattern: SvgElementWithId;
  count: number;
}

interface DefsStorage {
  byHash: Map<string, DefsStorageItem>;
  refToHash: Map<string, string>;
  baseId: string;
  nextId: number;
}

const DEFAULTS = {
  scaleX: 1,
  scaleY: 1,
  'pointer-events': null,
};

export const getBackup = callOnce(() => {
  const backupContainer = domAdapter.createElement('div');
  const backupCounter = 0;
  backupContainer.style.left = '-9999px';
  backupContainer.style.position = 'absolute';

  return {
    backupContainer,
    backupCounter,
  };
});

function backupRoot(root: SvgElementInstance): void {
  if (getBackup().backupCounter === 0) {
    domAdapter.getBody().appendChild(getBackup().backupContainer);
  }
  getBackup().backupCounter += 1;
  root.append({ element: getBackup().backupContainer });
}

function restoreRoot(root: SvgElementInstance, container: Element): void {
  root.append({ element: container });
  getBackup().backupCounter -= 1;
  if (getBackup().backupCounter === 0) {
    domAdapter.getBody().removeChild(getBackup().backupContainer);
  }
}

function isObjectArgument(value: ThemeValue): value is SvgAttributes {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- description returned as is
  return value && (typeof value !== 'string');
}

function createElement(tagName: string): SvgDomElement {
  return domAdapter.createElementNS('http://www.w3.org/2000/svg', tagName) as SvgDomElement;
}

export function getFuncIri(id: string, pathModified?: boolean): string;
export function getFuncIri(id: string | null, pathModified?: boolean): string | null {
  return id !== null ? `url(${pathModified ? window.location.href.split('#')[0] : ''}#${id})` : id;
}

function extend(target: Record<string, ThemeValue>, source: ThemeValue): ThemeValue {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let key;
  // eslint-disable-next-line no-restricted-syntax, guard-for-in -- copies inherited fields too
  for (key in source) {
    target[key] = source[key];
  }
  return target;
}

const preserveAspectRatioMap = {
  full: NONE,
  // eslint-disable-next-line spellcheck/spell-checker
  lefttop: 'xMinYMin',
  // eslint-disable-next-line spellcheck/spell-checker
  leftcenter: 'xMinYMid',
  // eslint-disable-next-line spellcheck/spell-checker
  leftbottom: 'xMinYMax',
  // eslint-disable-next-line spellcheck/spell-checker
  centertop: 'xMidYMin',
  center: 'xMidYMid',
  // eslint-disable-next-line spellcheck/spell-checker
  centerbottom: 'xMidYMax',
  // eslint-disable-next-line spellcheck/spell-checker
  righttop: 'xMaxYMin',
  // eslint-disable-next-line spellcheck/spell-checker
  rightcenter: 'xMaxYMid',
  // eslint-disable-next-line spellcheck/spell-checker
  rightbottom: 'xMaxYMax',
};

export function processHatchingAttrs(element: HatchingTarget, attrs: SvgAttributes): SvgAttributes {
  let processedAttrs = attrs;
  if (processedAttrs.hatching && normalizeEnum(processedAttrs.hatching.direction) !== 'none') {
    processedAttrs = extend({}, processedAttrs);
    element._hatching = element.renderer.lockDefsElements({
      color: processedAttrs.fill,
      hatching: processedAttrs.hatching,
    }, element._hatching, 'pattern');
    processedAttrs.fill = element._hatching;
    delete processedAttrs.filter;
  } else if (element._hatching) {
    element.renderer.releaseDefsElements(element._hatching);
    element._hatching = null;
    delete processedAttrs.filter;
  } else if (processedAttrs.filter) {
    processedAttrs = extend({}, processedAttrs);
    element._filter = element.renderer.lockDefsElements({}, element._filter, 'filter');
    processedAttrs.filter = element._filter;
  } else if (element._filter) {
    element.renderer.releaseDefsElements(element._filter);
    element._filter = null;
  }
  delete processedAttrs.hatching;
  return processedAttrs;
}

//
// Build path segments
//

const buildArcPath: (...args: ArcParams) => string = function (
  x: number,
  y: number,
  innerR: number,
  outerR: number,
  startAngleCos: number,
  startAngleSin: number,
  endAngleCos: number,
  endAngleSin: number,
  isCircle: boolean | undefined,
  longFlag: string,
): string {
  return [
    'M',
    (x + outerR * startAngleCos).toFixed(ARC_COORD_PREC),
    (y - outerR * startAngleSin).toFixed(ARC_COORD_PREC),
    'A',
    outerR.toFixed(ARC_COORD_PREC),
    outerR.toFixed(ARC_COORD_PREC),
    0,
    longFlag,
    0,
    (x + outerR * endAngleCos).toFixed(ARC_COORD_PREC),
    (y - outerR * endAngleSin).toFixed(ARC_COORD_PREC),
    isCircle ? 'M' : 'L',
    (x + innerR * endAngleCos).toFixed(5),
    (y - innerR * endAngleSin).toFixed(ARC_COORD_PREC),
    'A',
    innerR.toFixed(ARC_COORD_PREC),
    innerR.toFixed(ARC_COORD_PREC),
    0,
    longFlag,
    1,
    (x + innerR * startAngleCos).toFixed(ARC_COORD_PREC),
    (y - innerR * startAngleSin).toFixed(ARC_COORD_PREC),
    'Z',
  ].join(' ');
};

function buildPathSegments(points: ThemeValue, type: string): PathSegment[] {
  let list: PathSegment[] = [['M', 0, 0]];
  switch (type) {
    case 'line':
      list = buildLineSegments(points);
      break;
    case 'area':
      list = buildLineSegments(points, true);
      break;
    case 'bezier':
      list = buildCurveSegments(points);
      break;
    case 'bezierarea':
      list = buildCurveSegments(points, true);
      break;
    default:
      break;
  }
  return list;
}

function buildLineSegments(points: ThemeValue, close?: boolean): PathSegment[] {
  return buildSegments(points, buildSimpleLineSegment, close);
}

function buildCurveSegments(points: ThemeValue, close?: boolean): PathSegment[] {
  return buildSegments(points, buildSimpleCurveSegment, close);
}

function buildSegments(
  points: ThemeValue,
  buildSimpleSegment: (
    points: ThemeValue,
    close: boolean | undefined,
    list: PathSegment[],
  ) => PathSegment[],
  close: boolean | undefined,
): PathSegment[] {
  const list: PathSegment[] = [];
  if (points[0]?.length) {
    for (let i = 0, ii = points.length; i < ii; i += 1) {
      buildSimpleSegment(points[i], close, list);
    }
  } else {
    buildSimpleSegment(points, close, list);
  }
  return list;
}

function buildSimpleLineSegment(
  points: ThemeValue,
  close: boolean | undefined,
  list: PathSegment[],
): PathSegment[] {
  let i = 0;
  const k0 = list.length;
  let k = k0;
  const ii = (points || []).length;
  if (ii) {
    // backward compatibility
    if (points[0].x !== undefined) {
      for (; i < ii; i += 1) {
        list[k] = ['L', points[i].x, points[i].y];
        k += 1;
      }
    } else {
      for (; i < ii; i += 2) {
        list[k] = ['L', points[i], points[i + 1]];
        k += 1;
      }
    }
    list[k0][0] = 'M';
  } else {
    list[k] = ['M', 0, 0];
  }
  if (close) {
    list.push(['Z']);
  }
  return list;
}

function buildSimpleCurveSegment(
  points: ThemeValue,
  close: boolean | undefined,
  list: PathSegment[],
): PathSegment[] {
  let k = list.length;
  const ii = (points || []).length;
  if (ii) {
    // backward compatibility
    if (points[0].x !== undefined) {
      list[k] = ['M', points[0].x, points[0].y];
      k += 1;
      for (let i = 1; i < ii; i += 3) {
        list[k] = [
          'C',
          points[i].x,
          points[i].y,
          points[i + 1].x,
          points[i + 1].y,
          points[i + 2].x,
          points[i + 2].y,
        ];
        k += 1;
      }
    } else {
      list[k] = ['M', points[0], points[1]];
      k += 1;
      for (let i = 2; i < ii; i += 6) {
        list[k] = [
          'C',
          points[i],
          points[i + 1],
          points[i + 2],
          points[i + 3],
          points[i + 4],
          points[i + 5],
        ];
        k += 1;
      }
    }
  } else {
    list[k] = ['M', 0, 0];
  }
  if (close) {
    list.push(['Z']);
  }
  return list;
}

function combinePathParam(segments: PathSegment[]): string {
  const d: (number | string)[] = [];
  let k = 0;
  const ii = segments.length;
  for (let i = 0; i < ii; i += 1) {
    const segment = segments[i];
    for (let j = 0, jj = segment.length; j < jj; j += 1) {
      d[k] = segment[j];
      k += 1;
    }
  }
  return d.join(' ');
}

function compensateSegments(
  oldSegments: PathSegment[],
  newSegments: PathSegment[],
  type: string,
): PathSegment[] | undefined {
  const oldLength = oldSegments.length;
  const newLength = newSegments.length;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let originalNewSegments: PathSegment[] | undefined;
  // eslint-disable-next-line @typescript-eslint/prefer-includes
  const makeEqualSegments = type.indexOf('area') !== -1 ? makeEqualAreaSegments : makeEqualLineSegments;

  if (oldLength === 0) {
    for (let i = 0; i < newLength; i += 1) {
      oldSegments.push(newSegments[i].slice(0));
    }
  } else if (oldLength < newLength) {
    makeEqualSegments(oldSegments, newSegments, type);
  } else if (oldLength > newLength) {
    originalNewSegments = newSegments.slice(0);
    makeEqualSegments(newSegments, oldSegments, type);
  }
  return originalNewSegments;
}

function prepareConstSegment(constSeg: PathSegment, type: string): void {
  const x = constSeg[constSeg.length - 2];
  const y = constSeg[constSeg.length - 1];
  switch (type) {
    case 'line':
    case 'area':
      constSeg[0] = 'L';
      break;
    case 'bezier':
    case 'bezierarea':
      constSeg[0] = 'C';
      constSeg[1] = x;
      constSeg[3] = x;
      constSeg[5] = x;
      constSeg[2] = y;
      constSeg[4] = y;
      constSeg[6] = y;
      break;
    default:
      break;
  }
}

function makeEqualLineSegments(short: PathSegment[], long: PathSegment[], type: string): void {
  const constSeg = short[short.length - 1].slice();
  let i = short.length;
  prepareConstSegment(constSeg, type);
  for (; i < long.length; i += 1) {
    short[i] = constSeg.slice(0);
  }
}

function makeEqualAreaSegments(short: PathSegment[], long: PathSegment[], type: string): void {
  const shortLength = short.length;
  const longLength = long.length;

  if ((shortLength - 1) % 2 === 0 && (longLength - 1) % 2 === 0) {
    const i = (shortLength - 1) / 2 - 1;
    const head = short.slice(0, i + 1);
    const constsSeg1 = head[head.length - 1].slice(0);
    const constsSeg2 = short.slice(i + 1)[0].slice(0);
    prepareConstSegment(constsSeg1, type);
    prepareConstSegment(constsSeg2, type);
    for (let j = i; j < (longLength - 1) / 2 - 1; j += 1) {
      short.splice(j + 1, 0, constsSeg1);
      short.splice(j + 3, 0, constsSeg2);
    }
  }
}

function baseCss<T extends CssTarget>(that: T, styles?: SvgAttributes | null): T {
  const elemStyles = that._styles;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let key;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let value;

  const cssStyles = styles || {};
  // eslint-disable-next-line no-restricted-syntax, guard-for-in -- copies inherited fields too
  for (key in cssStyles) {
    value = cssStyles[key];
    if (isDefined(value)) {
      value += typeof value === 'number' && !pxAddingExceptions[key] ? 'px' : '';
      elemStyles[key] = value !== '' ? value : null;
    }
  }
  // NOTE: Seems that [].concat is not faster when there are only few entries in the `styles` (and
  // in most cases there are few of them)
  for (key of Object.keys(elemStyles)) {
    // The alternative is to *delete* entries in the previous cycle, but it is *delete*!
    value = elemStyles[key];
    if (value) {
      that.element.style[key] = value;
    } else if (value === null) {
      that.element.style[key] = '';
    }
  }
  return that;
}

function fixFuncIri(wrapper: SvgElementInstance, attribute: string): void {
  const { element } = wrapper;
  const id = wrapper.attr(attribute);

  if (id && id.indexOf('DevExpress') !== -1) {
    element.removeAttribute(attribute);
    element.setAttribute(attribute, getFuncIri(id, wrapper.renderer.pathModified));
  }
}

function baseAttr(that: SvgElementInstance, attrs?: string | SvgAttributes | null): ThemeValue {
  const attrsToSet = attrs || {};
  const settings = that._settings;
  const attributes = {};
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let key;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let value;
  const elem = that.element;
  const { renderer } = that;
  const { rtl } = renderer;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let hasTransformations;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let recalculateDashStyle;

  if (!isObjectArgument(attrsToSet)) {
    if (attrsToSet in settings) {
      return settings[attrsToSet];
    }
    if (attrsToSet in DEFAULTS) {
      return DEFAULTS[attrsToSet];
    }
    return 0;
  }

  extend(attributes, attrsToSet);

  for (key of Object.keys(attributes)) {
    value = attributes[key];
    if (value !== undefined) {
      settings[key] = value;
      // dashStyle and the transformations are applied after the loop
      let isElementAttribute = true;

      if (key === 'align') {
        key = 'text-anchor';
        value = { left: rtl ? 'end' : 'start', center: 'middle', right: rtl ? 'start' : 'end' }[value] || null;
      } else if (key === 'dashStyle') {
        recalculateDashStyle = true;
        isElementAttribute = false;
      } else if (key === KEY_STROKE_WIDTH) {
        recalculateDashStyle = true;
      } else if (value && (key === 'fill' || key === 'clip-path' || key === 'filter') && value.indexOf('DevExpress') === 0) {
        that._addFixIRICallback();
        value = getFuncIri(value, renderer.pathModified);
      } else if (/^(translate(X|Y)|rotate[XY]?|scale(X|Y)|sharp|sharpDirection)$/i.test(key)) {
        hasTransformations = true;
        isElementAttribute = false;
      } else if (/^(x|y|d)$/i.test(key)) {
        // TODO test it
        hasTransformations = true;
      }
      if (isElementAttribute && value === null) {
        elem.removeAttribute(key);
      } else if (isElementAttribute) {
        elem.setAttribute(key, value);
      }
    }
  }

  if (recalculateDashStyle && ('dashStyle' in settings)) {
    value = settings.dashStyle;
    const sw = ('_originalSW' in that ? that._originalSW : settings[KEY_STROKE_WIDTH]) || 1;
    key = 'stroke-dasharray';

    value = value === null ? '' : normalizeEnum(value);

    if (value === '' || value === 'solid' || value === NONE) {
      that.element.removeAttribute(key);
    } else {
      value = value.replace(/longdash/g, '8,3,').replace(/dash/g, '4,3,').replace(/dot/g, '1,3,').replace(/,$/, '')
        .split(',');
      let i = value.length;
      while (i > 0) {
        i -= 1;
        value[i] = parseInt(value[i], 10) * sw;
      }
      that.element.setAttribute(key, value.join(','));
    }
  }

  if (hasTransformations) {
    that._applyTransformation();
  }

  return that;
}

function orderHtmlTree(
  list: TextItem[],
  line: number,
  node: ThemeValue,
  parentStyle: SvgAttributes,
  parentClassName: string,
): number {
  let lineIndex = line;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let style;

  if (node.wholeText !== undefined) {
    list.push({
      value: node.wholeText,
      style: parentStyle,
      className: parentClassName /* EXPERIMENTAL */,
      line: lineIndex,
      height: parentStyle[KEY_FONT_SIZE] || 0,
    });
  } else if (node.tagName === 'BR') {
    lineIndex += 1;
  } else if (domAdapter.isElementNode(node)) {
    extend((style = {}), parentStyle);
    switch (node.tagName) {
      case 'B':
      case 'STRONG':
        style[KEY_FONT_WEIGHT] = 'bold';
        break;
      case 'I':
      case 'EM':
        style[KEY_FONT_STYLE] = 'italic';
        break;
      case 'U':
        style[KEY_TEXT_DECORATION] = 'underline';
        break;
      default:
        break;
    }
    const realStyle = node.style;
    if (realStyle.color) {
      style.fill = realStyle.color;
    }
    if (realStyle.fontSize) {
      style[KEY_FONT_SIZE] = realStyle.fontSize;
    }
    if (realStyle.fontStyle) {
      style[KEY_FONT_STYLE] = realStyle.fontStyle;
    }
    if (realStyle.fontWeight) {
      style[KEY_FONT_WEIGHT] = realStyle.fontWeight;
    }
    if (realStyle.textDecoration) {
      style[KEY_TEXT_DECORATION] = realStyle.textDecoration;
    }
    for (let i = 0, nodes = node.childNodes, ii = nodes.length; i < ii; i += 1) {
      lineIndex = orderHtmlTree(
        list,
        lineIndex,
        nodes[i],
        style,
        node.className || parentClassName,
      );
    }
  }
  return lineIndex;
}

function adjustLineHeights(items: TextItem[]): void {
  let currentItem = items[0];
  for (let i = 1, ii = items.length; i < ii; i += 1) {
    const item = items[i];
    if (item.line === currentItem.line) {
      // T177039
      currentItem.height = maxLengthFontSize(currentItem.height, item.height);
      currentItem.inherits = currentItem.inherits || parseFloat(item.height) === 0;
      item.height = NaN;
    } else {
      currentItem = item;
    }
  }
}

function removeExtraAttrs(html: string): string {
  const findTagAttrs = /(?:(<[a-z0-9]+\s*))([\s\S]*?)(>|\/>)/gi;
  const findStyleAndClassAttrs = /(style|class)\s*=\s*(["'])(?:(?!\2).)*\2\s?/gi;

  return html.replace(findTagAttrs, (allTagAttrs, p1: string, p2: string, p3: string) => {
    const styleAndClassAttrs = ((p2 && p2.match(findStyleAndClassAttrs)) || []).map((str: string) => str).join(' ');

    return p1 + styleAndClassAttrs + p3;
  });
}

function parseHTML(text: string): TextItem[] {
  const items: TextItem[] = [];
  const div = domAdapter.createElement('div');
  div.innerHTML = text.replace(/\r/g, '').replace(/\n/g, '<br/>').replace(/style=/g, 'data-style=');
  div.querySelectorAll('[data-style]').forEach((element) => {
    // @ts-expect-error querySelectorAll types the matches as Element, which has no style; a string
    // sets the inline style text
    element.style = element.getAttribute('data-style');
    element.removeAttribute('data-style');
  });
  orderHtmlTree(items, 0, div, {}, '');
  adjustLineHeights(items);
  return items;
}

function parseMultiline(text: string): TextItem[] {
  const texts = text.replace(/\r/g, '').split(/\n/g);
  let i = 0;
  const items: TextItem[] = [];
  for (; i < texts.length; i += 1) {
    items.push({ value: texts[i].trim(), height: 0, line: i });
  }
  return items;
}

function createTspans(items: TextItem[], element: Node, fieldName: 'tspan' | 'stroke'): void {
  for (let i = 0, ii = items.length; i < ii; i += 1) {
    const item = items[i];
    item[fieldName] = createElement('tspan');
    item[fieldName].appendChild(domAdapter.createTextNode(item.value));
    if (item.style) {
      baseCss({ element: item[fieldName], _styles: {} }, item.style);
    }
    if (item.className) {
      item[fieldName].setAttribute('class', item.className);
    } // EXPERIMENTAL
    element.appendChild(item[fieldName]);
  }
}

function cloneAndRemoveAttrs(node: ThemeValue): ThemeValue {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let clone;
  if (node) {
    clone = node.cloneNode();
    clone.removeAttribute('y');
    clone.removeAttribute('x');
  }
  return clone || node;
}

function detachTitleElements(element: Element): NodeListOf<Element> {
  const titleElements = domAdapter.querySelectorAll(element, 'title');

  for (const titleElement of titleElements) {
    element.removeChild(titleElement);
  }

  return titleElements;
}

function detachAndStoreTitleElements(element: Element): () => void {
  const titleElements = detachTitleElements(element);

  return () => {
    for (const titleElement of titleElements) {
      element.appendChild(titleElement);
    }
  };
}

function getIndexForEllipsis(
  text: TextItem,
  maxWidth: number,
  startBox: number,
  endBox: number,
): number | undefined {
  if (startBox <= maxWidth && endBox > maxWidth) {
    for (let k = 1, kk = text.value.length; k <= kk; k += 1) {
      if (startBox + text.tspan.getSubStringLength(0, k) > maxWidth) {
        return k - 1;
      }
    }
  }

  return undefined;
}

function getTextWidth(text: TextItem): number {
  return text.value.length
    ? (text.tspan as SVGTextContentElement).getSubStringLength(0, text.value.length)
    : 0;
}

function prepareLines(
  element: SvgTextDomElement,
  texts: TextItem[] | null,
  maxWidth: number,
): TextLine[] {
  let lines: TextLine[] = [];
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let text;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let startBox;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let endBox;

  if (texts) {
    for (let i = 0, ii = texts.length; i < ii; i += 1) {
      text = texts[i];
      if (!lines[text.line]) {
        text.startBox = 0;
        startBox = 0;
        lines.push({ commonLength: text.value.length, parts: [text] });
      } else {
        text.startBox = startBox;
        lines[text.line].parts.push(text);
        lines[text.line].commonLength += text.value.length;
      }
      endBox = startBox + text.tspan.getSubStringLength(0, text.value.length);
      text.endIndex = getIndexForEllipsis(text, maxWidth, startBox, endBox);
      startBox = endBox;
    }
  } else {
    text = { value: element.textContent, tspan: element };
    text.startBox = 0;
    startBox = 0;
    endBox = startBox + getTextWidth(text);
    text.endIndex = getIndexForEllipsis(text, maxWidth, startBox, endBox);
    lines = [{ commonLength: element.textContent.length, parts: [text] }];
  }
  return lines;
}

function getSpaceBreakIndex(text: TextItem, maxWidth: number): number {
  const initialIndices = text.startBox > 0 ? [0] : [];
  const spaceIndices = text.value.split('').reduce((indices, char, index) => {
    if (char === ' ') {
      indices.push(index);
    }
    return indices;
  }, initialIndices);

  let spaceIndex = 0;
  while (
    spaceIndices[spaceIndex + 1] !== undefined
    && text.startBox + text.tspan.getSubStringLength(0, spaceIndices[spaceIndex + 1]) < maxWidth
  ) {
    spaceIndex += 1;
  }

  return spaceIndices[spaceIndex];
}

function getWordBreakIndex(text: TextItem, maxWidth: number): number | undefined {
  for (let i = 0; i < text.value.length - 1; i += 1) {
    if (text.startBox + text.tspan.getSubStringLength(0, i + 1) > maxWidth) {
      return i;
    }
  }

  return undefined;
}

function getEllipsisString(
  ellipsisMaxWidth: number,
  { hideOverflowEllipsis }: TextOverflowOptions,
): string {
  return hideOverflowEllipsis && ellipsisMaxWidth === 0 ? '' : ELLIPSIS;
}

function setEllipsis(text: TextItem, ellipsisMaxWidth: number, options: TextOverflowOptions): void {
  const ellipsis = getEllipsisString(ellipsisMaxWidth, options);
  if (text.value.length && text.tspan.parentNode) {
    for (let i = text.value.length - 1; i >= 1; i -= 1) {
      if (text.startBox + text.tspan.getSubStringLength(0, i) < ellipsisMaxWidth) {
        setNewText(text, i, ellipsis);
        break;
      } else if (i === 1) {
        setNewText(text, 0, ellipsis);
      }
    }
  }
}

function wordWrap(
  text: TextItem,
  maxWidth: number,
  ellipsisMaxWidth: number,
  options: TextOverflowOptions,
  lastStepBreakIndex?: number,
): TextLine[] {
  const wholeText = text.value;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let breakIndex;
  if (options.wordWrap !== 'none') {
    breakIndex = options.wordWrap === 'normal' ? getSpaceBreakIndex(text, maxWidth) : getWordBreakIndex(text, maxWidth);
  }

  let restLines: TextLine[] = [];
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let restText;

  if (isFinite(breakIndex) && !(lastStepBreakIndex === 0 && breakIndex === 0)) {
    setNewText(text, breakIndex, '');

    const newTextOffset = wholeText[breakIndex] === ' ' ? 1 : 0;

    const restString = wholeText.slice(breakIndex + newTextOffset);
    if (restString.length) {
      const restTspan = cloneAndRemoveAttrs(text.tspan);

      restTspan.textContent = restString;

      text.tspan.parentNode.appendChild(restTspan);

      restText = extend(extend({}, text), {
        value: restString,
        startBox: 0,
        height: 0,
        tspan: restTspan,
        stroke: cloneAndRemoveAttrs(text.stroke),
        endBox: restTspan.getSubStringLength(0, restString.length),
      });

      if (restText.stroke) {
        restText.stroke.textContent = restString;
      }

      if (restText.endBox > maxWidth) {
        restLines = wordWrap(restText, maxWidth, ellipsisMaxWidth, options, breakIndex);
        // eslint-disable-next-line max-depth -- the nested steps share the loop state
        if (!restLines.length) {
          return [];
        }
      }
    }
  }

  if (text.value.length) {
    if (options.textOverflow === 'ellipsis' && text.tspan.getSubStringLength(0, text.value.length) > maxWidth) {
      setEllipsis(text, ellipsisMaxWidth, options);
    }

    if (options.textOverflow === 'hide' && text.tspan.getSubStringLength(0, text.value.length) > maxWidth) {
      return [];
    }
  } else {
    text.tspan.parentNode.removeChild(text.tspan);
  }

  const parts: TextItem[] = [];

  if (restText) {
    parts.push(restText);
  }

  return [{ commonLength: wholeText.length, parts }].concat(restLines);
}

function calculateLineHeight(line: TextLine, lineHeight: number): number {
  return line.parts.reduce((height, text) => max(height, getItemLineHeight(text, lineHeight)), 0);
}

function setMaxHeight(
  lines: TextLine[],
  ellipsisMaxWidth: number,
  options: TextOverflowOptions,
  maxHeight: number | undefined,
  lineHeight: number,
): TextLine[] {
  const { textOverflow } = options;
  if (maxHeight === undefined || !isFinite(maxHeight) || Number(maxHeight) === 0 || textOverflow === 'none') {
    return lines;
  }
  const result = lines.reduce<[TextLine[], number]>(
    ([keptLines, commonHeight], l, index, arr) => {
      let totalHeight = commonHeight;
      const height = calculateLineHeight(l, lineHeight);
      totalHeight += height;
      if (totalHeight < maxHeight) {
        keptLines.push(l);
      } else {
        l.parts.forEach((item) => {
          removeTextSpan(item);
        });
        const prevLine = arr[index - 1];
        if (textOverflow === 'ellipsis' && prevLine) {
          const text = prevLine.parts[prevLine.parts.length - 1];
          if (!text.hasEllipsis && (ellipsisMaxWidth === 0 || text.endBox < ellipsisMaxWidth)) {
            setNewText(text, text.value.length, getEllipsisString(ellipsisMaxWidth, options));
          } else if (!text.hasEllipsis) {
            setEllipsis(text, ellipsisMaxWidth, options);
          }
        }
      }
      return [keptLines, totalHeight];
    },
    [[], 0],
  );

  if (textOverflow === 'hide' && result[1] > maxHeight) {
    result[0].forEach((l) => {
      l.parts.forEach((item) => {
        removeTextSpan(item);
      });
    });
    return [];
  }

  return result[0];
}

function applyOverflowRules(
  element: SvgTextDomElement,
  texts: TextItem[] | null,
  maxWidth: number | undefined,
  ellipsisMaxWidth: number,
  options: TextOverflowOptions,
): TextLine[] {
  let textItems = texts;
  if (!textItems) {
    const textValue = element.textContent;
    const text = { value: textValue, height: 0, line: 0 };
    element.textContent = '';
    createTspans([text], element, 'tspan');

    textItems = [text];
  }

  return textItems.reduce<[TextLine[], number, number, boolean, number?]>(
    ([lines, startBox, endBox, stop, lineNumber], text) => {
      let wrappedLines = lines;
      let lineStartBox = startBox;
      let isStopped = stop;
      const line = wrappedLines[wrappedLines.length - 1];
      if (isStopped) {
        return [wrappedLines, lineStartBox, endBox, isStopped];
      }
      if (!line || text.line !== lineNumber) {
        text.startBox = 0;
        lineStartBox = 0;
        wrappedLines.push({ commonLength: text.value.length, parts: [text] });
      } else {
        text.startBox = lineStartBox;
        if (
          lineStartBox > ellipsisMaxWidth
          && options.wordWrap === 'none'
          && options.textOverflow === 'ellipsis'
        ) {
          removeTextSpan(text);
          return [wrappedLines, lineStartBox, endBox, isStopped, lineNumber];
        }
        line.parts.push(text);

        line.commonLength += text.value.length;
      }
      const lineEndBox = lineStartBox + getTextWidth(text);
      text.endBox = lineEndBox;

      lineStartBox = lineEndBox;

      if (isDefined(maxWidth) && lineEndBox > maxWidth) {
        const wordWrapLines = wordWrap(text, maxWidth, ellipsisMaxWidth, options);
        if (!wordWrapLines.length) {
          wrappedLines = [];
          isStopped = true;
        } else {
          wrappedLines = wrappedLines.concat(wordWrapLines.filter((l) => l.parts.length > 0));
        }
      }

      return [wrappedLines, lineStartBox, lineEndBox, isStopped, text.line];
    },
    [[], 0, 0, false, 0],
  )[0];
}

function setNewText(text: TextItem, index: number, insertString = ELLIPSIS): void {
  const newText = text.value.substr(0, index) + insertString;
  text.value = newText;
  text.tspan.textContent = newText;
  if (text.stroke) {
    text.stroke.textContent = newText;
  }
  if (insertString === ELLIPSIS) {
    text.hasEllipsis = true;
  }
}

function removeTextSpan(text: TextItem): void {
  if (text.tspan.parentNode) {
    text.tspan.parentNode.removeChild(text.tspan);
  }
  if (text.stroke && text.stroke.parentNode) {
    text.stroke.parentNode.removeChild(text.stroke);
  }
}

function createTextNodes(
  wrapper: TextSvgElementInstance,
  text: ThemeValue,
  isStroked: boolean,
): void {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let items;

  wrapper._texts = null;
  wrapper.clear();

  if (text === null) return;

  const textValue = `${text}`;
  if (!wrapper.renderer.encodeHtml && (/<[a-z][\s\S]*>/i.test(textValue) || textValue.includes('&'))) {
    const parsedHtml = removeExtraAttrs(textValue);
    items = parseHTML(parsedHtml);
    /// #DEBUG
    wrapper.DEBUG_parsedHtml = parsedHtml;
    /// #ENDDEBUG
  } else if (/\n/g.test(textValue)) {
    items = parseMultiline(textValue);
  } else if (isStroked) {
    items = [{ value: textValue.trim(), height: 0 }];
  }
  if (items) {
    if (items.length) {
      // T227388
      wrapper._texts = items;
      if (isStroked) {
        createTspans(items, wrapper.element, KEY_STROKE);
      }
      createTspans(items, wrapper.element, 'tspan');
    }
  } else {
    wrapper.element.appendChild(domAdapter.createTextNode(textValue));
  }
}

function setTextNodeAttribute(item: TextItem, name: string, value: ThemeValue): void {
  item.tspan.setAttribute(name, value);
  if (item.stroke) {
    item.stroke.setAttribute(name, value);
  }
}

function getItemLineHeight(item: TextItem, defaultValue: ThemeValue): ThemeValue {
  return item.inherits ? maxLengthFontSize(item.height, defaultValue) : item.height || defaultValue;
}

function locateTextNodes(wrapper: TextSvgElementInstance): void {
  if (!wrapper._texts) return;
  const items = wrapper._texts;
  const { x } = wrapper._settings;
  const lineHeight = wrapper._getLineHeight();
  let item = items[0];
  setTextNodeAttribute(item, 'x', x);
  setTextNodeAttribute(item, 'y', wrapper._settings.y);
  for (let i = 1, ii = items.length; i < ii; i += 1) {
    item = items[i];
    if (parseFloat(item.height) >= 0) {
      setTextNodeAttribute(item, 'x', x);
      const height = getItemLineHeight(item, lineHeight);
      setTextNodeAttribute(item, 'dy', height); // T177039
    }
  }
}

function alignTextNodes(wrapper: TextSvgElementInstance, alignment: string): void {
  if (!wrapper._texts || alignment === 'center') {
    return;
  }

  const items = wrapper._texts;
  const direction = alignment === 'left' ? -1 : 1;
  const maxTextWidth = Math.max(...items.map((t) => getTextWidth(t)));

  for (const item of items) {
    const textWidth = getTextWidth(item);
    if (maxTextWidth !== 0 && maxTextWidth !== textWidth) {
      setTextNodeAttribute(item, 'dx', (direction * round(((maxTextWidth - textWidth) / 2) * 10)) / 10);
    }
  }
}

function maxLengthFontSize(fontSize1: ThemeValue, fontSize2: ThemeValue): ThemeValue {
  const parsedHeight1 = parseFloat(fontSize1);
  const parsedHeight2 = parseFloat(fontSize2);
  const height1 = parsedHeight1 || DEFAULT_FONT_SIZE;
  const height2 = parsedHeight2 || DEFAULT_FONT_SIZE;

  if (height1 > height2) {
    return !isNaN(parsedHeight1) ? fontSize1 : height1;
  }
  return !isNaN(parsedHeight2) ? fontSize2 : height2;
}

function strokeTextNodes(wrapper: TextSvgElementInstance): void {
  if (!wrapper._texts) return;
  const items = wrapper._texts;
  const stroke = wrapper._settings[KEY_STROKE];
  const strokeWidth = wrapper._settings[KEY_STROKE_WIDTH];
  const strokeOpacity = wrapper._settings[KEY_STROKE_OPACITY] || 1;
  for (let i = 0, ii = items.length; i < ii; i += 1) {
    const tspan = items[i].stroke;
    tspan.setAttribute(KEY_STROKE, stroke);
    tspan.setAttribute(KEY_STROKE_WIDTH, strokeWidth);
    tspan.setAttribute(KEY_STROKE_OPACITY, strokeOpacity);
    tspan.setAttribute('stroke-linejoin', 'round');
  }
}

function baseAnimate<T extends SvgElementInstance>(
  that: T,
  params: SvgAttributes,
  options?: ElementAnimationOptions,
  complete?: () => void,
): T {
  const animationOptions = options || {};
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let key;
  const { renderer } = that;
  const settings = that._settings;
  const animationParams: SvgAttributes = {};

  const defaults = {
    translateX: 0,
    translateY: 0,
    scaleX: 1,
    scaleY: 1,
    rotate: 0,
    rotateX: 0,
    rotateY: 0,
  };

  if (complete) {
    animationOptions.complete = complete;
  }

  if (renderer.animationEnabled()) {
    // eslint-disable-next-line no-restricted-syntax, guard-for-in -- copies inherited fields too
    for (key in params) {
      const value = params[key];
      if (/^(translate(X|Y)|rotate[XY]?|scale(X|Y))$/i.test(key)) {
        animationParams.transform = animationParams.transform || { from: {}, to: {} };
        animationParams.transform.from[key] = key in settings
          ? Number(settings[key].toFixed(3))
          : defaults[key]; // T338486
        animationParams.transform.to[key] = value;
      } else if (key === 'arc' || key === 'segments') {
        animationParams[key] = value;
      } else {
        animationParams[key] = {
          from: key in settings ? settings[key] : parseFloat(that.element.getAttribute(key) || '0'),
          to: value,
        };
      }
    }
    renderer.animateElement(
      that,
      animationParams,
      extend(extend({}, renderer._animation), animationOptions),
    );
  } else {
    if (animationOptions.step) {
      animationOptions.step.call(that, 1, 1);
    }
    if (animationOptions.complete) {
      animationOptions.complete.call(that);
    }

    that.attr(params);
  }
  return that;
}

function buildLink(target: SvgElementInstance, parameters: ThemeValue): ElementLink;
function buildLink(target: null, parameters: ThemeValue): VirtualLink;
function buildLink(
  target: SvgElementInstance | null,
  parameters: ThemeValue,
): ElementLink | VirtualLink {
  const name = parameters.name || parameters;
  const { after } = parameters;
  if (target) {
    return {
      is: false, name, after, to: target,
    };
  }
  return {
    is: false, name, after, virtual: true,
  };
}

// SvgElement
// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let SvgElement = class SvgElement {
  declare renderer: RendererInstance;

  declare element: SvgDomElement;

  declare _settings: SvgAttributes;

  declare _styles: SvgAttributes;

  declare type?: string;

  declare _$element?: CoreRenderer;

  declare _links: LinkedItem[];

  declare _link: ElementLink;

  declare _linkAfter?: string;

  declare _hatching?: string | null;

  declare _filter?: string | null;

  declare _originalSW?: number;

  declare animation?: Animation;

  declare id?: string;

  declare clipPath?: SvgElementInstance;

  declare rect?: SvgElementInstance;

  declare path?: SvgElementInstance;

  declare gaussianBlur?: SvgElementInstance;

  declare offset?: SvgElementInstance;

  declare flood?: SvgElementInstance;

  declare composite?: SvgElementInstance;

  declare finalComposite?: SvgElementInstance;

  constructor(renderer: RendererInstance, tagName: string, type?: string) {
    this.renderer = renderer;
    this.element = createElement(tagName);
    this._settings = {};
    this._styles = {};

    if (tagName === 'path') {
      this.type = type || 'line';
    }
  }

  _getJQElement(): CoreRenderer {
    if (!this._$element) {
      this._$element = $(this.element);
    }
    return this._$element;
  }

  _addFixIRICallback(): void {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
    const that = this;
    const fn = function (): void {
      fixFuncIri(that, 'fill');
      fixFuncIri(that, 'clip-path');
      fixFuncIri(that, 'filter');
    };

    that.element._fixFuncIri = fn;
    fn.renderer = that.renderer;
    fixFuncIriCallbacks.add(fn);
    that._addFixIRICallback = function (): void {};
  }

  _clearChildrenFuncIri(): void {
    const clearChildren = function (element: FuncIriNode): void {
      /* eslint-disable-next-line @typescript-eslint/prefer-for-of --
         not every server DOM iterates DOM collections */
      for (let i = 0; i < element.childNodes.length; i += 1) {
        removeFuncIriCallback(element.childNodes[i]._fixFuncIri);
        clearChildren(element.childNodes[i]);
      }
    };

    clearChildren(this.element);
  }

  dispose(): this {
    removeFuncIriCallback(this.element._fixFuncIri);
    this._clearChildrenFuncIri();
    this._getJQElement().remove();
    return this;
  }

  append(parent?: ElementContainer | null): this {
    (parent || this.renderer.root).element.appendChild(this.element);
    return this;
  }

  remove(): this {
    const { element } = this;
    if (element.parentNode) {
      element.parentNode.removeChild(element);
    }
    return this;
  }

  // NOTE: Though it is not actually required I think it would be better to explicitly declare usage
  // of link mechanism
  enableLinks(): this {
    this._links = [];
    return this;
  }

  /// #DEBUG
  checkLinks(): void {
    let count = 0;
    const links = this._links;
    const ii = links.length;
    for (let i = 0; i < ii; i += 1) {
      if (!links[i]._link.virtual) {
        count += 1;
      }
    }
    if (count > 0) {
      throw new Error('There are non disposed links!');
    }
  }
  /// #ENDDEBUG

  virtualLink(parameters: ThemeValue): this {
    linkItem({ _link: buildLink(null, parameters) }, this);
    return this;
  }

  linkAfter(name?: string): this {
    this._linkAfter = name;
    return this;
  }

  linkOn(target: SvgElementInstance, parameters: ThemeValue): this {
    this._link = buildLink(target, parameters);
    linkItem(this, target);
    return this;
  }

  linkOff(): this {
    unlinkItem(this);
    // @ts-expect-error linkOff() drops the link
    this._link = null;
    return this;
  }

  // It might be better to traverse list to start (not to end) as widget components more likely will
  // be rendered in the same order as they were created
  linkAppend(): this {
    const link = this._link;
    const items = link.to._links;
    let i = Number(link.i) + 1;
    /* eslint-disable-next-line @typescript-eslint/init-declarations --
       the links are typed without elements */
    let next;
    next = items[i];
    while (next && !next._link.is) {
      i += 1;
      next = items[i];
    }
    this._insert(link.to, next);
    link.is = true;
    return this;
  }

  // The method exists only for being overridden in vml
  _insert(parent: ElementContainer, next?: ElementContainer): void {
    parent.element.insertBefore(this.element, next ? next.element : null);
  }

  linkRemove(): this {
    this.remove();
    this._link.is = false;
    return this;
  }

  clear(): this {
    this._clearChildrenFuncIri();// T711457
    this._getJQElement().empty();
    return this;
  }

  toBackground(): this {
    const elem = this.element;
    const parent = elem.parentNode;
    parent?.insertBefore(elem, parent.firstChild);
    return this;
  }

  toForeground(): this {
    const elem = this.element;
    const parent = elem.parentNode;
    parent?.appendChild(elem);
    return this;
  }

  attr(name: string): ThemeValue;
  attr(attrs?: SvgAttributes | null): this;
  attr(attrs?: ThemeValue): ThemeValue {
    return baseAttr(this, attrs);
  }

  smartAttr(attrs: SvgAttributes): this {
    return this.attr(processHatchingAttrs(this, attrs));
  }

  css(styles?: SvgAttributes | null): this {
    return baseCss(this, styles);
  }

  animate(params: SvgAttributes, options?: ElementAnimationOptions, complete?: () => void): this {
    return baseAnimate(this, params, options, complete);
  }

  sharp(pos?: string | boolean, sharpDirection?: number): this {
    return this.attr({ sharp: pos || true, sharpDirection });
  }

  _applyTransformation(): void {
    const tr = this._settings;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let rotateX;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let rotateY;
    const transformations: string[] = [];
    const sharpMode = tr.sharp;
    const trDirection = tr.sharpDirection || 1;
    const strokeOdd = tr[KEY_STROKE_WIDTH] % 2;
    const correctionX = strokeOdd && (sharpMode === 'h' || sharpMode === true) ? SHARPING_CORRECTION * trDirection : 0;
    const correctionY = strokeOdd && (sharpMode === 'v' || sharpMode === true) ? SHARPING_CORRECTION * trDirection : 0;
    transformations.push(`translate(${(tr.translateX || 0) + correctionX},${(tr.translateY || 0) + correctionY})`);

    if (tr.rotate) {
      if ('rotateX' in tr) {
        rotateX = tr.rotateX;
      } else {
        rotateX = tr.x;
      }

      if ('rotateY' in tr) {
        rotateY = tr.rotateY;
      } else {
        rotateY = tr.y;
      }
      transformations.push(`rotate(${tr.rotate},${rotateX || 0},${rotateY || 0})`);
    }
    const scaleXDefined = isDefined(tr.scaleX);
    const scaleYDefined = isDefined(tr.scaleY);
    if (scaleXDefined || scaleYDefined) {
      transformations.push(`scale(${scaleXDefined ? tr.scaleX : 1},${scaleYDefined ? tr.scaleY : 1})`);
    }

    if (transformations.length) {
      this.element.setAttribute('transform', transformations.join(' '));
    }
  }

  move(x?: number, y?: number, animate?: boolean, animOptions?: ElementAnimationOptions): this {
    const obj: SvgAttributes = {};
    if (isDefined(x)) {
      obj.translateX = x;
    }
    if (isDefined(y)) {
      obj.translateY = y;
    }

    if (!animate) {
      this.attr(obj);
    } else {
      this.animate(obj, animOptions);
    }
    return this;
  }

  rotate(
    angle: number,
    x?: number,
    y?: number,
    animate?: boolean,
    animOptions?: ElementAnimationOptions,
  ): this {
    const obj: SvgAttributes = {
      rotate: angle || 0,
    };
    if (isDefined(x)) {
      obj.rotateX = x;
    }
    if (isDefined(y)) {
      obj.rotateY = y;
    }

    if (!animate) {
      this.attr(obj);
    } else {
      this.animate(obj, animOptions);
    }
    return this;
  }

  _getElementBBox(): BBox {
    const elem = this.element;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the try block below
    let bBox: BBox | undefined;

    try {
      bBox = elem.getBBox && elem.getBBox();
    } catch (e) {
      // getBBox can throw for an element that is not rendered, the size fallback below is used
    }

    return bBox || {
      x: 0, y: 0, width: elem.offsetWidth || 0, height: elem.offsetHeight || 0,
    };
  }

  // TODO do we need to round results and consider rotation coordinates?
  getBBox(): BBox {
    const transformation = this._settings;
    let bBox = this._getElementBBox();

    if (transformation.rotate) {
      bBox = rotateBBox(bBox, [
        ('rotateX' in transformation ? transformation.rotateX : transformation.x) || 0,
        ('rotateY' in transformation ? transformation.rotateY : transformation.y) || 0,
      ], -transformation.rotate); // Angle is transformed from svg to right-handed cartesian space
    } else {
      bBox = normalizeBBox(bBox);
    }
    return bBox;
  }

  markup(): string {
    return getSvgMarkup(this.element);
  }

  getOffset(): Coordinates {
    return this._getJQElement().offset() as Coordinates;
  }

  stopAnimation(disableComplete?: boolean): this {
    const { animation } = this;
    animation?.stop(disableComplete);
    return this;
  }

  setTitle(text?: string): void {
    const titleElem = createElement('title');
    titleElem.textContent = text || '';
    this.element.appendChild(titleElem);
  }

  removeTitle(): void {
    detachTitleElements(this.element);
  }

  data(name: string, value: ThemeValue): this;
  data(values: SvgAttributes): this;
  data(obj: ThemeValue, val?: ThemeValue): this {
    const elem = this.element;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let key;
    if (val !== undefined) {
      elem[obj] = val;
    } else {
      // eslint-disable-next-line no-restricted-syntax, guard-for-in -- copies inherited fields too
      for (key in obj) {
        elem[key] = obj[key];
      }
    }
    return this;
  }

  on(...params: unknown[]): this {
    const args = [this._getJQElement(), ...params];
    Reflect.apply(eventsEngine.on, eventsEngine, args);
    return this;
  }

  off(...params: unknown[]): this {
    const args = [this._getJQElement(), ...params];
    Reflect.apply(eventsEngine.off, eventsEngine, args);
    return this;
  }

  trigger(...params: unknown[]): this {
    const args = [this._getJQElement(), ...params];
    Reflect.apply(eventsEngine.trigger, eventsEngine, args);
    return this;
  }
};

export type SvgElementInstance = InstanceType<typeof SvgElement>;

type ShadowFilterElement = SvgElementInstance
  & Required<Pick<SvgElementInstance, 'gaussianBlur' | 'offset' | 'flood'>>;

type SvgElementWithId = SvgElementInstance & Required<Pick<SvgElementInstance, 'id'>>;

function removeFuncIriCallback(callback?: FuncIriCallback): void {
  fixFuncIriCallbacks.remove(callback);
}
// SvgElement

// PathSvgElement
// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let PathSvgElement = class PathSvgElement extends SvgElement {
  declare type: string;

  declare segments?: PathSegment[];

  constructor(renderer: RendererInstance, type?: string) {
    super(renderer, 'path', type);
  }

  attr(name: string): ThemeValue;
  attr(attrs?: SvgAttributes | null): this;
  attr(attrs?: ThemeValue): ThemeValue {
    let newAttrs = attrs;

    if (isObjectArgument(newAttrs)) {
      newAttrs = extend({}, newAttrs);
      let { segments } = newAttrs;
      if ('points' in newAttrs) {
        segments = buildPathSegments(newAttrs.points, this.type);
        delete newAttrs.points;
      }
      if (segments) {
        newAttrs.d = combinePathParam(segments);
        this.segments = segments;
        delete newAttrs.segments;
      }
    }
    return baseAttr(this, newAttrs);
  }

  animate(params: SvgAttributes, options?: ElementAnimationOptions, complete?: () => void): this {
    const curSegments = this.segments || [];

    if (this.renderer.animationEnabled() && 'points' in params) {
      const newSegments = buildPathSegments(params.points, this.type);
      const endSegments = compensateSegments(curSegments, newSegments, this.type);

      params.segments = { from: curSegments, to: newSegments, end: endSegments };
      delete params.points;
    }

    return baseAnimate(this, params, options, complete);
  }
};

type PathSvgElementInstance = InstanceType<typeof PathSvgElement>;
// PathSvgElement

// ArcSvgElement
// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let ArcSvgElement = class ArcSvgElement extends SvgElement {
  constructor(renderer: RendererInstance) {
    super(renderer, 'path', 'arc');
  }

  attr(name: string): ThemeValue;
  attr(attrs?: SvgAttributes | null): this;
  attr(attrs?: ThemeValue): ThemeValue {
    let newAttrs = attrs;
    const settings = this._settings;

    if (isObjectArgument(newAttrs)) {
      newAttrs = extend({}, newAttrs);
      if ('x' in newAttrs || 'y' in newAttrs || 'innerRadius' in newAttrs || 'outerRadius' in newAttrs || 'startAngle' in newAttrs || 'endAngle' in newAttrs) {
        const x = 'x' in newAttrs ? newAttrs.x : settings.x;
        settings.x = x;
        delete newAttrs.x;
        const y = 'y' in newAttrs ? newAttrs.y : settings.y;
        settings.y = y;
        delete newAttrs.y;
        const innerRadius = 'innerRadius' in newAttrs ? newAttrs.innerRadius : settings.innerRadius;
        settings.innerRadius = innerRadius;
        delete newAttrs.innerRadius;
        const outerRadius = 'outerRadius' in newAttrs ? newAttrs.outerRadius : settings.outerRadius;
        settings.outerRadius = outerRadius;
        delete newAttrs.outerRadius;
        const startAngle = 'startAngle' in newAttrs ? newAttrs.startAngle : settings.startAngle;
        settings.startAngle = startAngle;
        delete newAttrs.startAngle;
        const endAngle = 'endAngle' in newAttrs ? newAttrs.endAngle : settings.endAngle;
        settings.endAngle = endAngle;
        delete newAttrs.endAngle;
        newAttrs.d = buildArcPath(
          ...normalizeArcParams(x, y, innerRadius, outerRadius, startAngle, endAngle),
        );
      }
    }
    return baseAttr(this, newAttrs);
  }

  animate(params: SvgAttributes, options?: ElementAnimationOptions, complete?: () => void): this {
    const settings = this._settings;
    const arcParams: { from: SvgAttributes; to: SvgAttributes } = { from: {}, to: {} };

    if (this.renderer.animationEnabled()
      && ('x' in params || 'y' in params || 'innerRadius' in params || 'outerRadius' in params || 'startAngle' in params || 'endAngle' in params)) {
      arcParams.from.x = settings.x || 0;
      arcParams.from.y = settings.y || 0;
      arcParams.from.innerRadius = settings.innerRadius || 0;
      arcParams.from.outerRadius = settings.outerRadius || 0;
      arcParams.from.startAngle = settings.startAngle || 0;
      arcParams.from.endAngle = settings.endAngle || 0;
      arcParams.to.x = 'x' in params ? params.x : settings.x; delete params.x;
      arcParams.to.y = 'y' in params ? params.y : settings.y; delete params.y;
      arcParams.to.innerRadius = 'innerRadius' in params ? params.innerRadius : settings.innerRadius; delete params.innerRadius;
      arcParams.to.outerRadius = 'outerRadius' in params ? params.outerRadius : settings.outerRadius; delete params.outerRadius;
      arcParams.to.startAngle = 'startAngle' in params ? params.startAngle : settings.startAngle; delete params.startAngle;
      arcParams.to.endAngle = 'endAngle' in params ? params.endAngle : settings.endAngle; delete params.endAngle;

      params.arc = arcParams;
    }

    return baseAnimate(this, params, options, complete);
  }
};

type ArcSvgElementInstance = InstanceType<typeof ArcSvgElement>;
// ArcSvgElement

// RectSvgElement
// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let RectSvgElement = class RectSvgElement extends SvgElement {
  declare _originalX?: number;

  declare _originalY?: number;

  declare _originalWidth?: number;

  declare _originalHeight?: number;

  constructor(renderer: RendererInstance) {
    super(renderer, 'rect');
  }

  attr(name: string): ThemeValue;
  attr(attrs?: SvgAttributes | null): this;
  attr(attrs?: ThemeValue): ThemeValue {
    let newAttrs = attrs;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let x;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let y;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let width;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let height;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let sw;

    if (isObjectArgument(newAttrs)) {
      newAttrs = extend({}, newAttrs);
      if (newAttrs.x !== undefined
        || newAttrs.y !== undefined
        || newAttrs.width !== undefined
        || newAttrs.height !== undefined
        || newAttrs[KEY_STROKE_WIDTH] !== undefined) {
        if (newAttrs.x !== undefined) {
          x = newAttrs.x;
          this._originalX = x;
        } else {
          x = this._originalX || 0;
        }
        if (newAttrs.y !== undefined) {
          y = newAttrs.y;
          this._originalY = y;
        } else {
          y = this._originalY || 0;
        }
        if (newAttrs.width !== undefined) {
          width = newAttrs.width;
          this._originalWidth = width;
        } else {
          width = this._originalWidth || 0;
        }
        if (newAttrs.height !== undefined) {
          height = newAttrs.height;
          this._originalHeight = height;
        } else {
          height = this._originalHeight || 0;
        }
        if (newAttrs[KEY_STROKE_WIDTH] !== undefined) {
          sw = newAttrs[KEY_STROKE_WIDTH];
          this._originalSW = sw;
        } else {
          sw = this._originalSW;
        }

        // eslint-disable-next-line no-bitwise -- truncates and turns NaN into 0
        const maxSW = ~~((width < height ? width : height) / 2);
        const newSW = (sw || 0) < maxSW ? sw || 0 : maxSW;

        newAttrs.x = x + newSW / 2;
        newAttrs.y = y + newSW / 2;
        newAttrs.width = width - newSW;
        newAttrs.height = height - newSW;
        if ((sw || 0) !== newSW || !(newSW === 0 && sw === undefined)) {
          newAttrs[KEY_STROKE_WIDTH] = newSW;
        }
      }

      if ('sharp' in newAttrs) {
        delete newAttrs.sharp;
      }
    }
    return baseAttr(this, newAttrs);
  }
};

type RectSvgElementInstance = InstanceType<typeof RectSvgElement>;
// RectSvgElement

// TextSvgElement
// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let TextSvgElement = class TextSvgElement extends SvgElement {
  declare element: SvgTextDomElement;

  declare _texts: TextItem[] | null;

  declare _hasEllipsis: boolean;

  declare DEBUG_parsedHtml?: string;

  constructor(renderer: RendererInstance) {
    super(renderer, 'text');
    this.css({ 'white-space': 'pre' });
  }

  attr(name: string): ThemeValue;
  attr(attrs?: SvgAttributes | null): this;
  attr(attrs?: ThemeValue): ThemeValue {
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
    let isResetRequired;

    if (!isObjectArgument(attrs)) {
      return baseAttr(this, attrs);
    }

    const {
      [KEY_TEXT]: text,
      [KEY_STROKE]: stroke,
      [KEY_STROKE_WIDTH]: strokeWidth,
      [KEY_STROKE_OPACITY]: strokeOpacity,
      [KEY_TEXTS_ALIGNMENT]: textsAlignment,
      ...restAttrs
    } = extend({}, attrs);
    const newAttrs = restAttrs;
    const settings = this._settings;
    const wasStroked = isDefined(settings[KEY_STROKE]) && isDefined(settings[KEY_STROKE_WIDTH]);

    if (text !== undefined) {
      settings[KEY_TEXT] = text;
      isResetRequired = true;
    }
    if (stroke !== undefined) {
      settings[KEY_STROKE] = stroke;
    }
    if (strokeWidth !== undefined) {
      settings[KEY_STROKE_WIDTH] = strokeWidth;
    }
    if (strokeOpacity !== undefined) {
      settings[KEY_STROKE_OPACITY] = strokeOpacity;
    }
    if (textsAlignment !== undefined) {
      alignTextNodes(this, textsAlignment);
    }

    const isStroked = isDefined(settings[KEY_STROKE]) && isDefined(settings[KEY_STROKE_WIDTH]);
    baseAttr(this, newAttrs);
    isResetRequired = isResetRequired || (isStroked !== wasStroked && settings[KEY_TEXT]);
    if (isResetRequired) {
      createTextNodes(this, settings.text, isStroked);
      this._hasEllipsis = false;
    }
    if (isResetRequired || newAttrs.x !== undefined || newAttrs.y !== undefined) {
      locateTextNodes(this);
    }
    if (isStroked) {
      strokeTextNodes(this);
    }
    return this;
  }

  css(styles?: SvgAttributes | null): this {
    const cssStyles = styles || {};
    baseCss(this, cssStyles);
    if (KEY_FONT_SIZE in cssStyles) {
      locateTextNodes(this);
    }
    return this;
  }

  applyEllipsis(maxWidth: number): boolean {
    let availableWidth = maxWidth;
    let hasEllipsis = false;

    this.restoreText();

    const ellipsis = this.renderer.text(ELLIPSIS).attr(this._styles).append(this.renderer.root);
    const ellipsisWidth = ellipsis.getBBox().width;
    if (this._getElementBBox().width > availableWidth) {
      if (availableWidth - ellipsisWidth < 0) {
        availableWidth = 0;
      } else {
        availableWidth -= ellipsisWidth;
      }
      const lines = prepareLines(this.element, this._texts, availableWidth);

      /* eslint-disable max-depth -- the nested steps share the loop state */
      for (let i = 0, ii = lines.length; i < ii; i += 1) {
        const lineParts = lines[i].parts;
        if (lines[i].commonLength !== 1) {
          for (let j = 0, jj = lineParts.length; j < jj; j += 1) {
            const text = lineParts[j];
            if (isDefined(text.endIndex)) {
              setNewText(text, text.endIndex);
              hasEllipsis = true;
            } else if (text.startBox > availableWidth) {
              removeTextSpan(text);
            }
          }
        }
      }
      /* eslint-enable max-depth */
    }

    ellipsis.remove();
    this._hasEllipsis = hasEllipsis;

    return hasEllipsis;
  }

  setMaxSize(
    maxWidth: number | undefined,
    maxHeight?: number,
    options: TextOverflowOptions = {},
  ): MaxSizeResult {
    let lines: TextLine[] = [];
    let textChanged = false;
    let textIsEmpty = false;
    let ellipsisMaxWidth: number | undefined = maxWidth;

    this.restoreText();
    const restoreTitleElement = detachAndStoreTitleElements(this.element);

    const ellipsis = this.renderer.text(ELLIPSIS).attr(this._styles).append(this.renderer.root);
    const ellipsisWidth = ellipsis.getBBox().width;

    const { width, height } = this._getElementBBox();

    if ((width || height)
      && ((maxWidth !== undefined && width > maxWidth) || (maxHeight && height > maxHeight))) {
      if (maxWidth !== undefined && maxWidth - ellipsisWidth < 0) {
        ellipsisMaxWidth = 0;
      } else {
        ellipsisMaxWidth = Number(ellipsisMaxWidth) - ellipsisWidth;
      }

      lines = applyOverflowRules(this.element, this._texts, maxWidth, ellipsisMaxWidth, options);
      lines = setMaxHeight(
        lines,
        ellipsisMaxWidth,
        options,
        maxHeight,
        parseFloat(this._getLineHeight()),
      );
      this._texts = lines
        .reduce((texts: TextItem[], line) => texts.concat(line.parts), [])
        .filter((t) => t.value !== '')
        .map((t) => {
          if (t.stroke) {
            t.tspan.parentNode.appendChild(t.stroke);
          }
          return t;
        })
        .map((t) => {
          t.tspan.parentNode.appendChild(t.tspan);
          return t;
        });

      if (!this._texts.length) {
        this._texts = null;
      }

      textChanged = true;
      if (this._texts) {
        locateTextNodes(this);
      } else {
        this.element.textContent = '';
        textIsEmpty = true;
      }
    }

    ellipsis.remove();
    this._hasEllipsis = textChanged;
    restoreTitleElement();
    return { rowCount: lines.length, textChanged, textIsEmpty };
  }

  restoreText(): void {
    if (this._hasEllipsis) {
      this.attr({ text: this._settings.text });
    }
  }

  _getLineHeight(): ThemeValue {
    return !isNaN(parseFloat(this._styles[KEY_FONT_SIZE]))
      ? this._styles[KEY_FONT_SIZE]
      : DEFAULT_FONT_SIZE;
  }
};

export type TextSvgElementInstance = InstanceType<typeof TextSvgElement>;
// TextSvgElement

function updateIndexes(items: LinkedItem[], k: number): void {
  let i = k;
  let item = items[i];
  while (item) {
    item._link.i = i;
    i += 1;
    item = items[i];
  }
}

function linkItem(target: LinkedItem, container: SvgElementInstance): void {
  const items = container._links;
  const key = target._link.after || container._linkAfter;
  target._link.after = key;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let i;
  if (key) {
    i = 0;
    let item = items[i];
    while (item && item._link.name !== key) {
      i += 1;
      item = items[i];
    }
    if (item) {
      i += 1;
      item = items[i];
      while (item && item._link.after === key) {
        i += 1;
        item = items[i];
      }
    }
  } else {
    i = items.length;
  }
  items.splice(i, 0, target);
  updateIndexes(items, i);
}

function unlinkItem(target: SvgElementInstance): void {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let i;
  const items = target._link.to._links;
  for (i = 0; items[i] !== target; i += 1);
  items.splice(i, 1);
  updateIndexes(items, i);
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let Renderer = class Renderer {
  declare root: SvgElementInstance;

  declare pathModified: boolean;

  declare _$container: CoreRenderer;

  declare _locker: number;

  declare _backed: boolean;

  declare _defs: SvgElementInstance;

  declare _animationController: InstanceType<typeof AnimationController>;

  declare _animation: RendererAnimationOptions;

  declare rtl?: boolean;

  declare encodeHtml?: boolean;

  declare _grayScaleFilter?: SvgElementInstance;

  declare _defsElementsStorage: DefsStorage;

  constructor(options: RendererOptions) {
    this.root = this._createElement('svg', {
      xmlns: 'http://www.w3.org/2000/svg',
      version: '1.1',

      // Backward compatibility
      fill: NONE,
      stroke: NONE,
      'stroke-width': 0,
    }).attr({ class: options.cssClass }).css({
      'line-height': 'normal', // T179515
      'user-select': NONE,
      '-webkit-user-select': NONE,
      '-webkit-tap-highlight-color': 'rgba(0, 0, 0, 0)',
      display: 'block',
      overflow: 'hidden',
    });

    this._init();
    this.pathModified = !!options.pathModified;
    this._$container = $(options.container);
    this.root.append({ element: options.container });
    this._locker = 0;
    this._backed = false;
  }

  _init(): void {
    this._defs = this._createElement('defs').append(this.root);

    this._animationController = new AnimationController(this.root.element);
    this._animation = { enabled: true, duration: 1000, easing: 'easeOutCubic' };
  }

  setOptions(options: RendererSettings): this {
    this.rtl = !!options.rtl;
    this.encodeHtml = !!options.encodeHtml;

    this.updateAnimationOptions(options.animation || {});

    this.root.attr({ direction: this.rtl ? 'rtl' : 'ltr' });
    return this;
  }

  _createElement(tagName: string, attr?: SvgAttributes, type?: string): SvgElementInstance {
    const elem = new SvgElement(this, tagName, type);
    if (attr) {
      elem.attr(attr);
    }
    return elem;
  }

  lock(): this {
    if (this._locker === 0) {
      this._backed = !this._$container.is(':visible');
      if (this._backed) {
        backupRoot(this.root);
      }
    }
    this._locker += 1;
    return this;
  }

  unlock(): this {
    this._locker -= 1;
    if (this._locker === 0) {
      if (this._backed) {
        restoreRoot(this.root, this._$container[0]);
      }
      this._backed = false;
    }
    return this;
  }

  resize(width: number, height: number): this {
    if (width >= 0 && height >= 0) {
      this.root.attr({ width, height });
    }
    return this;
  }

  dispose(): this {
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
    let key;
    this.root.dispose();
    this._defs.dispose();
    this._animationController.dispose();

    fixFuncIriCallbacks.removeByRenderer(this);

    for (key of Object.keys(this)) {
      this[key] = null;
    }
    return this;
  }

  animationEnabled(): boolean {
    return !!this._animation.enabled;
  }

  updateAnimationOptions(newOptions: ThemeValue): this {
    extend(this._animation, newOptions);
    return this;
  }

  stopAllAnimations(lock?: boolean): this {
    this._animationController[lock ? 'lock' : 'stop']();
    return this;
  }

  animateElement(
    element: SvgElementInstance,
    params: SvgAttributes,
    options: AnimationOptions,
  ): this {
    this._animationController.animateElement(element, params, options);
    return this;
  }

  svg(): string {
    return this.root.markup();
  }

  getRootOffset(): Coordinates {
    return this.root.getOffset();
  }

  onEndAnimation(endAnimation: () => void): void {
    this._animationController.onEndAnimation(endAnimation);
  }

  rect(x?: number, y?: number, width?: number, height?: number): RectSvgElementInstance {
    const elem = new RectSvgElement(this);
    return elem.attr({
      x: x || 0, y: y || 0, width: width || 0, height: height || 0,
    });
  }

  simpleRect(): SvgElementInstance {
    return this._createElement('rect');
  }

  circle(x?: number, y?: number, r?: number): SvgElementInstance {
    return this._createElement('circle', { cx: x || 0, cy: y || 0, r: r || 0 });
  }

  g(): SvgElementInstance {
    return this._createElement('g');
  }

  image(
    x?: number,
    y?: number,
    w?: number,
    h?: number,
    href?: string,
    location?: string,
  ): SvgElementInstance {
    const image = this._createElement('image', {
      x: x || 0,
      y: y || 0,
      width: w || 0,
      height: h || 0,
      preserveAspectRatio: preserveAspectRatioMap[normalizeEnum(location)] || NONE,
    });

    image.element.setAttributeNS('http://www.w3.org/1999/xlink', 'href', href || '');
    return image;
  }

  // to combine different d attributes use helper methods
  path(points?: ThemeValue, type?: string): PathSvgElementInstance {
    const elem = new PathSvgElement(this, type);
    return elem.attr({ points: points || [] });
  }

  // TODO check B232257
  // TODO animate end angle special case
  arc(
    x?: number,
    y?: number,
    innerRadius?: number,
    outerRadius?: number,
    startAngle?: number,
    endAngle?: number,
  ): ArcSvgElementInstance {
    const elem = new ArcSvgElement(this);
    return elem.attr({
      x: x || 0,
      y: y || 0,
      innerRadius: innerRadius || 0,
      outerRadius: outerRadius || 0,
      startAngle: startAngle || 0,
      endAngle: endAngle || 0,
    });
  }

  text(text?: ThemeValue, x?: number, y?: number): TextSvgElementInstance {
    const elem = new TextSvgElement(this);
    return elem.attr({ text, x: x || 0, y: y || 0 });
  }

  linearGradient(
    stops: GradientStop[],
    id = getNextDefsSvgId(),
    rotationAngle?: number,
  ): SvgElementInstance {
    const gradient = this._createElement('linearGradient', {
      id,
      gradientTransform: `rotate(${rotationAngle || 0})`,
    }).append(this._defs);
    gradient.id = id;

    this._createGradientStops(stops, gradient);

    return gradient;
  }

  radialGradient(stops: GradientStop[], id: string): SvgElementInstance {
    const gradient = this._createElement('radialGradient', { id }).append(this._defs);

    this._createGradientStops(stops, gradient);

    return gradient;
  }

  _createGradientStops(stops: GradientStop[], group: SvgElementInstance): void {
    stops.forEach((stop) => {
      this._createElement('stop', {
        offset: stop.offset,
        'stop-color': stop['stop-color'] ?? stop.color,
        'stop-opacity': stop.opacity,
      }).append(group);
    });
  }

  // appended automatically
  pattern(color: string, hatching?: Hatching, _id?: string): SvgElementWithId {
    const hatchingOptions = hatching || {};

    const step = hatchingOptions.step || 6;
    const stepTo2 = step / 2;
    const stepBy15 = step * 1.5;
    const id = _id || getNextDefsSvgId();

    const d = normalizeEnum(hatchingOptions.direction) === 'right'
      ? `M ${stepTo2} ${-stepTo2} L ${-stepTo2} ${stepTo2} M 0 ${step} L ${step} 0 M ${stepBy15} ${stepTo2} L ${stepTo2} ${stepBy15}`
      : `M 0 0 L ${step} ${step} M ${-stepTo2} ${stepTo2} L ${stepTo2} ${stepBy15} M ${stepTo2} ${-stepTo2} L ${stepBy15} ${stepTo2}`;

    const pattern = Object.assign(this._createElement('pattern', {
      id, width: step, height: step, patternUnits: 'userSpaceOnUse',
    }).append(this._defs), { id });

    const rect = this.rect(0, 0, step, step)
      .attr({ fill: color, opacity: hatchingOptions.opacity })
      .append(pattern);
    const path = new PathSvgElement(this).attr({ d, 'stroke-width': hatchingOptions.width || 1, stroke: color }).append(pattern);

    /// #DEBUG
    pattern.rect = rect;
    pattern.path = path;
    /// #ENDDEBUG

    return pattern;
  }

  customPattern(
    id: string,
    template: PatternTemplate,
    width: number,
    height: number,
  ): SvgElementInstance {
    const option = {
      id,
      width,
      height,
      patternContentUnits: 'userSpaceOnUse',
      patternUnits: this._getPatternUnits(width, height),
    };
    const pattern = this._createElement('pattern', option).append(this._defs);

    template.render({ container: pattern.element });

    return pattern;
  }

  _getPatternUnits(width: number, height: number): string | undefined {
    if (Number(width) && Number(height)) {
      return 'userSpaceOnUse';
    }

    return undefined;
  }

  _getPointsWithYOffset(points: number[], offset: number): number[] {
    return points.map((point, index) => {
      if (index % 2 !== 0) {
        return point + offset;
      }
      return point;
    });
  }

  // appended automatically
  clipShape(
    method: (...args: ThemeValue[]) => SvgElementInstance,
    methodArgs: ThemeValue,
  ): SvgElementInstance {
    const id = getNextDefsSvgId();
    let clipPath = this._createElement('clipPath', { id }).append(this._defs);
    const shape = method.apply(this, methodArgs).append(clipPath);
    shape.id = id;

    /// #DEBUG
    shape.clipPath = clipPath;
    /// #ENDDEBUG

    shape.remove = function (): never { throw new Error('Not implemented'); };
    shape.dispose = function (this: SvgElementInstance): SvgElementInstance {
      clipPath.dispose();
      // @ts-expect-error dispose() drops the reference
      clipPath = null;
      return this;
    };
    return shape;
  }

  // appended automatically
  clipRect(x?: number, y?: number, width?: number, height?: number): SvgElementInstance {
    return this.clipShape(this.rect, [x, y, width, height]);
  }

  // appended automatically
  clipCircle(x?: number, y?: number, radius?: number): SvgElementInstance {
    return this.clipShape(this.circle, [x, y, radius]);
  }

  // appended automatically
  shadowFilter(
    x?: number | string,
    y?: number | string,
    width?: number | string,
    height?: number | string,
    offsetX?: number,
    offsetY?: number,
    blur?: number,
    color?: string,
    opacity?: number,
  ): SvgElementInstance {
    const id = getNextDefsSvgId();
    const filter = this._createElement('filter', {
      id, x: x || 0, y: y || 0, width: width || 0, height: height || 0,
    }).append(this._defs);
    const gaussianBlur = this._createElement('feGaussianBlur', { in: 'SourceGraphic', result: 'gaussianBlurResult', stdDeviation: blur || 0 }).append(filter);
    const offset = this._createElement('feOffset', {
      in: 'gaussianBlurResult', result: 'offsetResult', dx: offsetX || 0, dy: offsetY || 0,
    }).append(filter);
    const flood = this._createElement('feFlood', { result: 'floodResult', 'flood-color': color || '', 'flood-opacity': opacity }).append(filter);
    const composite = this._createElement('feComposite', {
      in: 'floodResult', in2: 'offsetResult', operator: 'in', result: 'compositeResult',
    }).append(filter);
    const finalComposite = this._createElement('feComposite', { in: 'SourceGraphic', in2: 'compositeResult', operator: 'over' }).append(filter);

    filter.id = id;
    filter.gaussianBlur = gaussianBlur;
    filter.offset = offset;
    filter.flood = flood;
    filter.composite = composite;
    filter.finalComposite = finalComposite;

    filter.attr = function (this: ShadowFilterElement, attrs: ThemeValue): SvgElementInstance {
      const filterAttrs: SvgAttributes = {};
      const offsetAttrs: SvgAttributes = {};
      const floodAttrs: SvgAttributes = {};
      if ('x' in attrs) {
        filterAttrs.x = attrs.x;
      }
      if ('y' in attrs) {
        filterAttrs.y = attrs.y;
      }
      if ('width' in attrs) {
        filterAttrs.width = attrs.width;
      }
      if ('height' in attrs) {
        filterAttrs.height = attrs.height;
      }
      baseAttr(this, filterAttrs);

      if ('blur' in attrs) {
        this.gaussianBlur.attr({ stdDeviation: attrs.blur });
      }
      if ('offsetX' in attrs) {
        offsetAttrs.dx = attrs.offsetX;
      }
      if ('offsetY' in attrs) {
        offsetAttrs.dy = attrs.offsetY;
      }
      this.offset.attr(offsetAttrs);

      if ('color' in attrs) {
        floodAttrs['flood-color'] = attrs.color;
      }
      if ('opacity' in attrs) {
        floodAttrs['flood-opacity'] = attrs.opacity;
      }
      this.flood.attr(floodAttrs);

      return this;
    };

    return filter;
  }

  brightFilter(type: string, slope: number): SvgElementInstance {
    const id = getNextDefsSvgId();
    const filter = this._createElement('filter', { id }).append(this._defs);
    const componentTransferElement = this._createElement('feComponentTransfer').append(filter);
    const attrs = {
      type,
      slope,
    };

    filter.id = id;
    this._createElement('feFuncR', attrs).append(componentTransferElement);
    this._createElement('feFuncG', attrs).append(componentTransferElement);
    this._createElement('feFuncB', attrs).append(componentTransferElement);
    return filter;
  }

  getGrayScaleFilter(): SvgElementInstance {
    if (this._grayScaleFilter) {
      return this._grayScaleFilter;
    }

    const id = getNextDefsSvgId();
    const filter = this._createElement('filter', { id }).append(this._defs);

    this._createElement('feColorMatrix')
      .attr({ type: 'matrix', values: '0.3333 0.3333 0.3333 0 0 0.3333 0.3333 0.3333 0 0 0.3333 0.3333 0.3333 0 0 0 0 0 0.6 0' })
      .append(filter);

    filter.id = id;
    this._grayScaleFilter = filter;

    return filter;
  }

  lightenFilter(id: string): SvgElementWithId {
    const coef = 1.3;
    const filter = this._createElement('filter', { id }).append(this._defs);

    this._createElement('feColorMatrix', {
      type: 'matrix',
      values: `${coef} 0 0 0 0 0 ${coef} 0 0 0 0 0 ${coef} 0 0 0 0 0 1 0`,
    }).append(filter);

    return Object.assign(filter, { id });
  }

  initDefsElements(): void {
    const storage = this._defsElementsStorage || {
      byHash: new Map(),
      baseId: getNextDefsSvgId(),
    };
    this._defsElementsStorage = storage;

    storage.byHash.forEach((item) => {
      item.pattern.dispose();
    });
    storage.byHash = new Map();
    storage.refToHash = new Map();
    storage.nextId = 0;
  }

  drawPattern(
    { color, hatching }: SvgAttributes,
    storageId: string,
    nextId: number,
  ): SvgElementWithId {
    return this.pattern(color, hatching, `${storageId}-hatching-${nextId}`);
  }

  drawFilter(_: SvgAttributes, storageId: string, nextId: number): SvgElementWithId {
    return this.lightenFilter(`${storageId}-lightening-${nextId}`);
  }

  lockDefsElements(attrs: SvgAttributes, ref: string | null | undefined, type: string): string {
    let patternRef = ref;
    const storage = this._defsElementsStorage;
    const hash = type === 'pattern' ? getHatchingHash(attrs) : LIGHTENING_HASH;
    const method = type === 'pattern' ? this.drawPattern : this.drawFilter;

    if (!patternRef || storage.refToHash.get(patternRef) !== hash) {
      if (patternRef) {
        this.releaseDefsElements(patternRef);
      }
      let storageItem: DefsStorageItem | undefined = storage.byHash.get(hash);
      if (!storageItem) {
        const { nextId } = storage;
        storage.nextId += 1;
        const pattern: SvgElementWithId = method.call(this, attrs, storage.baseId, nextId);
        storageItem = { pattern, count: 0 };
        storage.byHash.set(hash, storageItem);
        storage.refToHash.set(pattern.id, hash);
      }
      storageItem.count += 1;
      patternRef = storageItem.pattern.id;
    }
    return patternRef;
  }

  releaseDefsElements(ref: string): void {
    const storage = this._defsElementsStorage;
    const hash = storage.refToHash.get(ref);
    if (hash === undefined) {
      return;
    }
    const storageItem = storage.byHash.get(hash);

    if (storageItem) {
      storageItem.count -= 1;
      if (storageItem.count === 0) {
        storageItem.pattern.dispose();
        storage.byHash.delete(hash);
        storage.refToHash.delete(ref);
      }
    }
  }
};

export type RendererInstance = InstanceType<typeof Renderer>;

function getHatchingHash({ color, hatching }: SvgAttributes): string {
  return `@${color}::${hatching.step}:${hatching.width}:${hatching.opacity}:${hatching.direction}`;
}

// paths modifier
const fixFuncIriCallbacks = (function (): FuncIriCallbacks {
  let callbacks: FuncIriCallback[] = [];

  return {
    add(fn): void {
      callbacks.push(fn);
    },
    remove(fn): void {
      callbacks = callbacks.filter((el) => el !== fn);
    },
    removeByRenderer(renderer): void {
      callbacks = callbacks.filter((el) => el.renderer !== renderer);
    },
    fire(): void {
      callbacks.forEach((fn) => { fn(); });
    },
  };
}());

export const refreshPaths = function (): void {
  fixFuncIriCallbacks.fire();
};

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_SvgElement(value: typeof SvgElement): void {
  SvgElement = value;
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_RectSvgElement(value: typeof RectSvgElement): void {
  RectSvgElement = value;
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_PathSvgElement(value: typeof PathSvgElement): void {
  PathSvgElement = value;
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_ArcSvgElement(value: typeof ArcSvgElement): void {
  ArcSvgElement = value;
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_TextSvgElement(value: typeof TextSvgElement): void {
  TextSvgElement = value;
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_Renderer(value: typeof Renderer): void {
  Renderer = value;
}
/// #ENDDEBUG
