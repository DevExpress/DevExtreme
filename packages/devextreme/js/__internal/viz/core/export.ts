import type { DeferredObj } from '@js/core/utils/deferred';
import {
  export as _export, image as imageExporter, pdf as pdfExporter, svg as svgExporter,
} from '@js/exporter';
import type { BaseWidgetExport } from '@js/viz/core/base_widget';
import type {
  exportFromMarkup as publicExportFromMarkup,
  exportWidgets as publicExportWidgets,
} from '@js/viz/export';
import { domAdapter } from '@ts/core/dom_adapter';
import messageLocalization from '@ts/core/localization/message';
import { renderer as $ } from '@ts/core/renderer';
import { logger } from '@ts/core/utils/console';
import { copyResolvedStyles, resolvedInScope } from '@ts/core/utils/css_variables';
import { extend } from '@ts/core/utils/extend';
import { getWidth } from '@ts/core/utils/size';
import { HIDDEN_FOR_EXPORT } from '@ts/core/utils/svg';
import { isDefined, isString } from '@ts/core/utils/type';
import { getWindow } from '@ts/core/utils/window';
import type { EngineEvent } from '@ts/events/core/events_engine';
import { end as hoverEventEnd, start as hoverEventStart } from '@ts/events/hover';
import pointerEvents from '@ts/events/pointer';
import { normalizeKeyName } from '@ts/events/utils/index';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type BaseWidget from '@ts/viz/core/base_widget';
import type { BaseWidgetInstance } from '@ts/viz/core/base_widget';
import type { IncidentOccurred } from '@ts/viz/core/base_widget.utils';
import { drawRectFocusRing, FOCUS_RING_GAP, FOCUS_RING_WIDTH } from '@ts/viz/core/focus_ring';
import type {
  RendererInstance,
  SvgDomElement,
  SvgElementInstance,
} from '@ts/viz/core/renderers/renderer';
import { Renderer } from '@ts/viz/core/renderers/renderer';
import type { BBox, Bounds } from '@ts/viz/core/types';
import { patchFontOptions } from '@ts/viz/core/utils';
import { getTheme } from '@ts/viz/themes';

const pointerActions = [pointerEvents.down, pointerEvents.move].join(' ');

const BUTTON_SIZE = 35;
const BUTTON_CORNER_RADIUS = 4;
const ICON_COORDS = [
  [9, 12, 26, 12, 26, 14, 9, 14],
  [9, 17, 26, 17, 26, 19, 9, 19],
  [9, 22, 26, 22, 26, 24, 9, 24],
];

const LIST_PADDING_TOP = 4;
const LIST_WIDTH = 120;
const VERTICAL_TEXT_MARGIN = 8;
const HORIZONTAL_TEXT_MARGIN = 15;
const MENU_ITEM_HEIGHT = 30;
const LIST_STROKE_WIDTH = 1;
const MARGIN = 10;
const SHADOW_OFFSET = 2;
const SHADOW_BLUR = 3;

const DEFAULT_EXPORT_FORMAT = 'PNG';
const ALLOWED_IMAGE_FORMATS = [DEFAULT_EXPORT_FORMAT, 'JPEG', 'GIF'];
const ALLOWED_EXTRA_FORMATS = ['PDF', 'SVG'];
const EXPORT_CSS_CLASS = 'dx-export-menu';
const FOCUS_RING_CSS_CLASS = `${EXPORT_CSS_CLASS}-focus-ring`;

const A4WidthCm = '21cm';

const EXPORT_DATA_KEY = 'export-element-type';
const FORMAT_DATA_KEY = 'export-element-format';

const GET_COLOR_REGEX = /data-backgroundcolor="([^"]*)"/;

type ExportDataCreator = (data: ThemeValue, options: ThemeValue) => ThemeValue;

type PrintOptions = Pick<ExportOptions, 'width' | '__test'> & { focusScope?: HTMLElement };

type ExportFromMarkupParams = Parameters<typeof publicExportFromMarkup>;

type ExportWidgetsParams = Parameters<typeof publicExportWidgets>;

interface ValidFormats {
  unsupported: string[];
  supported: string[];
}

interface MenuItemAttributes {
  rect: {
    width: number;
    height: number;
    x: number;
    y: number;
  };
  text: {
    x: number;
    y: number;
  };
  separator?: ThemeValue;
}

interface MenuItem {
  g: SvgElementInstance;
  rect: SvgElementInstance;
  format?: string;
  resetState: () => void;
  highlight: (showFocusRing: boolean) => void;
  fixPosition: () => void;
}

interface ExportMenuParams {
  renderer: RendererInstance;
  incidentOccurred: IncidentOccurred;
  print: () => DeferredObj<unknown>;
  exportTo: (format: string) => DeferredObj<unknown>;
}

interface ExportMenuLayoutOptions {
  width: number;
  height: number;
  cutSide: string;
  cutLayoutSide: string;
  position?: { vertical: string; horizontal: string };
  verticalAlignment?: string;
  horizontalAlignment?: string;
}

interface CombineMarkupsOptions {
  gridLayout?: boolean;
  verticalAlignment?: string;
  horizontalAlignment?: string;
}

interface ExportOptions {
  format: string;
  fileName: string;
  backgroundColor: ThemeValue;
  width: number;
  height: number;
  margin?: number;
  svgToCanvas: BaseWidgetExport['svgToCanvas'];
  exportingAction: ThemeValue;
  exportedAction: ThemeValue;
  fileSavingAction: ThemeValue;
  useBase64?: boolean;
  __test?: ThemeValue;
}

interface RendererWrapper {
  createGroup: () => SvgElementInstance;
  getRootContent: () => SvgDomElement;
  dispose: () => void;
}

interface ExportItem {
  node: Element;
  width: number;
  height: number;
  c: number;
  r: number;
  hOffset: number;
}

interface ExportRowInfo {
  items: ExportItem[];
  height: number;
  itemWidth: number;
  hOffset: number;
  width: number;
  backgroundColors: string[];
}

interface ExportItemsInfo {
  items: ExportItem[];
  rowOffsets: number[];
  rowHeights: number[];
  itemWidth: number;
  totalHeight: number;
  maxItemLen: number;
  totalWidth: number;
  backgroundColors: string[];
}

interface MarkupInfo {
  root: SvgDomElement;
  width: number;
  height: number;
}

function getRendererWrapper(
  width: number,
  height: number,
  backgroundColor: string,
): RendererWrapper {
  const rendererContainer = $('<div>').get(0);

  const renderer = new Renderer({
    container: rendererContainer,
  });

  renderer.resize(width, height);
  renderer.root.element.setAttribute('data-backgroundcolor', backgroundColor);

  return {
    createGroup(): SvgElementInstance {
      return renderer.g();
    },
    getRootContent(): SvgDomElement {
      return renderer.root.element.cloneNode(true);
    },
    dispose(): void {
      renderer.dispose();
      rendererContainer.remove();
    },
  };
}

function getValidFormats(): ValidFormats {
  const imageFormats = imageExporter.testFormats(ALLOWED_IMAGE_FORMATS);
  return {
    unsupported: imageFormats.unsupported,
    supported: imageFormats.supported.concat(ALLOWED_EXTRA_FORMATS),
  };
}

function validateFormat(
  format: string | undefined,
  incidentOccurred?: IncidentOccurred,
  validFormats?: ValidFormats,
): string | undefined {
  const formats = validFormats || getValidFormats();
  const upperFormat = String(format).toUpperCase();

  if (formats.supported.includes(upperFormat)) {
    return upperFormat;
  }
  if (formats.unsupported.includes(upperFormat)) {
    incidentOccurred?.('W2108', [upperFormat]);
  }

  return undefined;
}

function getCreatorFunc(format: string): ExportDataCreator {
  if (format === 'SVG') {
    return svgExporter.getData;
  } if (format === 'PDF') {
    return pdfExporter.getData;
  }
  return imageExporter.getData;
}

function calculatePrintPageWidth(iFrameBody: HTMLElement): number {
  iFrameBody.style.width = A4WidthCm;

  const width = getWidth(iFrameBody);

  iFrameBody.style.width = '';

  return width;
}

function setPrint(imageSrc: string, options: PrintOptions): (this: ThemeValue) => void {
  let printImageSrc = imageSrc;
  return function (this: ThemeValue): void {
    let window = this.contentWindow;
    let focusedBeforePrint: HTMLElement | null = null;
    const img = window.document.createElement('img');
    window.document.body.appendChild(img);

    const widthRatio = calculatePrintPageWidth(window.document.body) / options.width;

    /// #DEBUG
    const origImageSrc = printImageSrc;
    if (options.__test) {
      printImageSrc = options.__test.imageSrc;
      window = options.__test.mockWindow;
    }
    /// #ENDDEBUG

    if (widthRatio < 1) {
      window.document.body.style.transform = `scale(${widthRatio})`;
      window.document.body.style['transform-origin'] = '0 0';
    }

    const removeFrame = (): void => {
      /// #DEBUG
      options.__test?.checkAssertions();
      /// #ENDDEBUG
      this.parentElement.removeChild(this);
      focusedBeforePrint?.focus();
      /// #DEBUG
      options.__test?.deferred.resolve(origImageSrc, window?.document?.body?.style);
      /// #ENDDEBUG
    };

    img.addEventListener('load', () => {
      focusedBeforePrint = domAdapter.getActiveElement(options.focusScope)
        ?? domAdapter.getActiveElement(this);
      window.focus();
      window.print();
    });
    img.addEventListener('error', removeFrame);

    window.addEventListener('afterprint', () => { // T933486
      // eslint-disable-next-line no-restricted-globals -- Firefox needs the frame in afterprint
      setTimeout(removeFrame, 0);
    });

    img.src = printImageSrc;
  };
}

function print(imageSrc: string, options: PrintOptions): void {
  const { document } = getWindow();
  const iFrame = document.createElement('iframe');
  iFrame.onload = setPrint(imageSrc, options);
  iFrame.style.position = 'fixed';
  iFrame.style.width = '0';
  iFrame.style.height = '0';
  iFrame.style.right = '0';
  iFrame.style.bottom = '0';
  document.body.appendChild(iFrame);
}

function getItemAttributes(
  options: ThemeValue,
  type: string,
  itemIndex: number,
): MenuItemAttributes {
  const x = BUTTON_SIZE - LIST_WIDTH;
  const y = BUTTON_SIZE + LIST_PADDING_TOP + LIST_STROKE_WIDTH + itemIndex * MENU_ITEM_HEIGHT;

  const attr: MenuItemAttributes = {
    rect: {
      width: LIST_WIDTH - LIST_STROKE_WIDTH * 2,
      height: MENU_ITEM_HEIGHT,
      x: x + LIST_STROKE_WIDTH,
      y,
    },
    text: {
      x: x + (options.rtl ? LIST_WIDTH - HORIZONTAL_TEXT_MARGIN : HORIZONTAL_TEXT_MARGIN),
      y: y + MENU_ITEM_HEIGHT - VERTICAL_TEXT_MARGIN,
    },
  };

  if (type === 'printing') {
    attr.separator = {
      stroke: options.button.default.borderColor,
      'stroke-width': LIST_STROKE_WIDTH,
      cursor: 'pointer',
      sharp: 'v',
      d:
        `M ${x} ${y + MENU_ITEM_HEIGHT - LIST_STROKE_WIDTH} `
        + `L ${x + LIST_WIDTH} ${y + MENU_ITEM_HEIGHT - LIST_STROKE_WIDTH}`,
    };
  }

  return attr;
}

function createMenuItem(
  renderer: RendererInstance,
  options: ThemeValue,
  settings: ThemeValue,
): MenuItem {
  const itemData = {};
  const { type } = settings;
  const { format } = settings;
  const attr = getItemAttributes(options, type, settings.itemIndex);
  const fontStyle = patchFontOptions(options.font);
  fontStyle['pointer-events'] = 'none';

  const menuItem: SvgElementInstance = renderer.g().attr({ class: `${EXPORT_CSS_CLASS}-list-item` });
  menuItem.attr({ role: 'menuitem', tabindex: -1, 'aria-label': settings.text }).css({ outline: 'none' });

  itemData[EXPORT_DATA_KEY] = type;
  if (format) {
    itemData[FORMAT_DATA_KEY] = format;
  }

  const rect: SvgElementInstance = renderer.rect();
  rect.attr(attr.rect)
    .css({
      cursor: 'pointer',
      'pointer-events': 'all',
    })
    .data(itemData);

  rect.on(`${hoverEventStart}.export`, () => rect.attr({ fill: options.button.hover.backgroundColor }))
    .on(`${hoverEventEnd}.export`, () => rect.attr({ fill: null }));

  rect.append(menuItem);

  const text = renderer.text(settings.text).css(fontStyle)
    .attr(attr.text)
    .append(menuItem);

  if (type === 'printing') {
    renderer.path(null, 'line')
      .attr(attr.separator)
      .append(menuItem);
  }

  const focusRing = renderer.rect(
    attr.rect.x + FOCUS_RING_GAP,
    attr.rect.y + FOCUS_RING_GAP,
    attr.rect.width - FOCUS_RING_GAP * 2,
    attr.rect.height - FOCUS_RING_GAP * 2,
  ).attr({
    class: FOCUS_RING_CSS_CLASS,
    fill: 'none',
    stroke: options.font.color,
    'stroke-width': FOCUS_RING_WIDTH,
    'pointer-events': 'none',
  });

  return {
    g: menuItem,
    rect,
    format,
    resetState: (): void => {
      rect.attr({ fill: null });
      focusRing.remove();
    },
    highlight: (showFocusRing: boolean): void => {
      rect.attr({ fill: options.button.hover.backgroundColor });
      if (showFocusRing) {
        focusRing.append(menuItem);
      }
    },
    fixPosition: (): void => {
      const textBBox = text.getBBox();
      text.move(attr.text.x - textBBox.x - (options.rtl ? textBBox.width : 0));
    },
  };
}

function createMenuItems(renderer: RendererInstance, options: ThemeValue): MenuItem[] {
  let items: MenuItem[] = [];

  if (options.printingEnabled) {
    items.push(createMenuItem(renderer, options, {
      type: 'printing',
      text: messageLocalization.format('vizExport-printingButtonText'),
      itemIndex: items.length,
    }));
  }
  items = options.formats.reduce((r: MenuItem[], format: string) => {
    r.push(createMenuItem(renderer, options, {
      type: 'exporting',
      text: messageLocalization.getFormatter('vizExport-exportButtonText')(format),
      format,
      itemIndex: r.length,
    }));
    return r;
  }, items);

  return items;
}

function getBackgroundColorFromMarkup(markup: ExportFromMarkupParams[0]): string | undefined {
  if (!isString(markup)) {
    return $(markup).attr('data-backgroundcolor');
  }

  return GET_COLOR_REGEX.exec(markup)?.[1];
}

export const exportFromMarkup = function (
  markup: ExportFromMarkupParams[0],
  options: ExportFromMarkupParams[1]
  & Partial<Pick<ExportOptions, 'exportingAction' | 'exportedAction' | 'fileSavingAction'>>,
): void {
  options.format = validateFormat(options.format) || DEFAULT_EXPORT_FORMAT;
  options.fileName = options.fileName || 'file';

  options.exportingAction = options.onExporting;
  options.exportedAction = options.onExported;
  options.fileSavingAction = options.onFileSaving;
  options.margin = isDefined(options.margin) ? options.margin : MARGIN;
  options.backgroundColor = resolvedInScope(
    isDefined(options.backgroundColor)
      ? options.backgroundColor
      : getBackgroundColorFromMarkup(markup) || getTheme().backgroundColor,
    domAdapter.getDocumentElement(),
  );
  _export(markup, options as ExportOptions, getCreatorFunc(options.format));
};

function wrapItemsToElement(
  width: number,
  height: number,
  backgroundColor: string,
  { exportItems, options, compactView }: {
    exportItems: ExportItemsInfo;
    options: CombineMarkupsOptions;
    compactView: boolean;
  },
): SvgDomElement {
  const rendererWrapper = getRendererWrapper(width, height, backgroundColor);
  const getVOffset = (item: ExportItem): number => {
    const align = options.verticalAlignment;
    const dy = exportItems.rowHeights[item.r] - item.height;

    let alignOffset = 0;
    if (align === 'bottom') {
      alignOffset = dy;
    } else if (align === 'center') {
      alignOffset = dy / 2;
    }
    return exportItems.rowOffsets[item.r] + alignOffset;
  };
  const getHOffset = (item: ExportItem): number => {
    if (compactView) {
      return item.hOffset;
    }

    const align = options.horizontalAlignment;
    const colWidth = exportItems.itemWidth;
    const dx = colWidth - item.width;

    let alignOffset = 0;
    if (align === 'right') {
      alignOffset = dx;
    } else if (align === 'center') {
      alignOffset = dx / 2;
    }
    return item.c * colWidth + alignOffset;
  };

  exportItems.items.forEach((item) => {
    const container = rendererWrapper.createGroup();

    container.attr({
      translateX: getHOffset(item),
      translateY: getVOffset(item),
    });
    container.element.appendChild(item.node);
    container.append();
  });

  const result = rendererWrapper.getRootContent();

  rendererWrapper.dispose();

  return result;
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let combineMarkups = function (
  widgets: ThemeValue,
  options: CombineMarkupsOptions = { },
): MarkupInfo {
  let widgetRows = widgets;
  if (!Array.isArray(widgetRows)) {
    widgetRows = [[widgetRows]];
  } else if (!Array.isArray(widgetRows[0])) {
    widgetRows = widgetRows.map((item: BaseWidgetInstance) => [item]);
  }
  const compactView = !options.gridLayout;
  const exportItems: ExportItemsInfo = widgetRows.reduce((
    r: ExportItemsInfo,
    row: ThemeValue[],
    rowIndex: number,
  ) => {
    const rowInfo = row.reduce(
      (rowItems: ExportRowInfo, item, colIndex) => {
        const size = item.getSize();
        const container = $(item.element());
        const backgroundColor = resolvedInScope(
          item.option('backgroundColor') || getTheme(item.option('theme')).backgroundColor,
          container.get(0),
        );
        const source = container.find('svg').get(0);
        const node = source.cloneNode(true) as Element;

        copyResolvedStyles(source, node);

        if (backgroundColor
          && !rowItems.backgroundColors.includes(backgroundColor)) {
          rowItems.backgroundColors.push(backgroundColor);
        }

        rowItems.hOffset = rowItems.width;
        rowItems.width += size.width;
        rowItems.height = Math.max(rowItems.height, size.height);
        rowItems.itemWidth = Math.max(rowItems.itemWidth, size.width);
        rowItems.items.push({
          node,
          width: size.width,
          height: size.height,
          c: colIndex,
          r: rowIndex,
          hOffset: rowItems.hOffset,
        });

        return rowItems;
      },
      {
        items: [],
        height: 0,
        itemWidth: 0,
        hOffset: 0,
        width: 0,
        backgroundColors: r.backgroundColors,
      },
    );

    r.rowOffsets.push(r.totalHeight);
    r.rowHeights.push(rowInfo.height);
    r.totalHeight += rowInfo.height;
    r.items = r.items.concat(rowInfo.items);
    r.itemWidth = Math.max(r.itemWidth, rowInfo.itemWidth);
    r.maxItemLen = Math.max(r.maxItemLen, rowInfo.items.length);
    r.totalWidth = compactView ? Math.max(r.totalWidth, rowInfo.width) : r.maxItemLen * r.itemWidth;

    return r;
  }, {
    items: [],
    rowOffsets: [],
    rowHeights: [],
    itemWidth: 0,
    totalHeight: 0,
    maxItemLen: 0,
    totalWidth: 0,
    backgroundColors: [],
  });

  const backgroundColor = `${exportItems.backgroundColors.length === 1 ? exportItems.backgroundColors[0] : ''}`;
  const { totalWidth, totalHeight } = exportItems;

  const rootElement = wrapItemsToElement(
    totalWidth,
    totalHeight,
    backgroundColor,
    {
      options,
      exportItems,
      compactView,
    },
  );

  return {
    root: rootElement,
    width: totalWidth,
    height: totalHeight,
  };
};

export const getMarkup = (
  widgets: ExportWidgetsParams[0],
): string => combineMarkups(widgets).root.outerHTML;

export const exportWidgets = function (
  widgets: ExportWidgetsParams[0],
  options: ExportWidgetsParams[1] & Pick<ExportFromMarkupParams[1], 'width' | 'height'>,
): void {
  const exportOptions = options || {};
  const markupInfo = combineMarkups(widgets, {
    gridLayout: exportOptions.gridLayout,
    verticalAlignment: exportOptions.verticalAlignment,
    horizontalAlignment: exportOptions.horizontalAlignment,
  });
  exportOptions.width = markupInfo.width;
  exportOptions.height = markupInfo.height;
  exportFromMarkup(markupInfo.root, exportOptions);
};

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let ExportMenu = class ExportMenu {
  declare _renderer: RendererInstance;

  declare _incidentOccurred: IncidentOccurred;

  declare _exportTo: ExportMenuParams['exportTo'];

  declare _print: ExportMenuParams['print'];

  declare _shadow: SvgElementInstance;

  declare _group: SvgElementInstance;

  declare _buttonGroup: SvgElementInstance;

  declare _listGroup: SvgElementInstance;

  declare _overlay: SvgElementInstance;

  declare validFormats: ValidFormats;

  declare _hiddenDueToLayout: boolean;

  declare _options: ThemeValue;

  declare _listShown: boolean;

  declare _menuItems: MenuItem[];

  declare _button: SvgElementInstance;

  declare _icon: SvgElementInstance;

  declare _buttonFocusRing: SvgElementInstance | null;

  constructor(params: ExportMenuParams) {
    const { renderer } = params;
    this._renderer = renderer;
    this._incidentOccurred = params.incidentOccurred;
    this._exportTo = params.exportTo;
    this._print = params.print;

    this._shadow = renderer.shadowFilter('-50%', '-50%', '200%', '200%', SHADOW_OFFSET, 6, SHADOW_BLUR);
    this._shadow.attr({ opacity: 0.8 });
    this._group = renderer.g().attr({
      class: EXPORT_CSS_CLASS,
      [HIDDEN_FOR_EXPORT]: true,
    }).linkOn(renderer.root, { name: 'export-menu', after: 'peripheral' });
    this._buttonGroup = renderer.g().attr({ class: `${EXPORT_CSS_CLASS}-button` }).append(this._group);
    this._listGroup = renderer.g().attr({ class: `${EXPORT_CSS_CLASS}-list` }).append(this._group);
    this._listGroup.attr({ role: 'menu', 'aria-label': messageLocalization.format('vizExport-titleMenuText') });

    this._overlay = renderer.rect(
      -LIST_WIDTH + BUTTON_SIZE,
      BUTTON_SIZE + LIST_PADDING_TOP,
      LIST_WIDTH,
      0,
    );
    this._overlay.attr({
      'stroke-width': LIST_STROKE_WIDTH,
      cursor: 'pointer',
      rx: 4,
      ry: 4,
      filter: this._shadow.id,
    });
    this._overlay.data({ 'export-element-type': 'list' });
    this.validFormats = getValidFormats();

    this._subscribeEvents();
  }

  getLayoutOptions(): ExportMenuLayoutOptions {
    if (this._hiddenDueToLayout) {
      return {
        width: 0, height: 0, cutSide: 'vertical', cutLayoutSide: 'top',
      };
    }
    const bBox: BBox & Partial<ExportMenuLayoutOptions> = this._buttonGroup.getBBox();

    bBox.cutSide = 'vertical';
    bBox.cutLayoutSide = 'top';
    bBox.height += MARGIN;
    bBox.position = {
      vertical: 'top',
      horizontal: 'right',
    };

    bBox.verticalAlignment = 'top';
    bBox.horizontalAlignment = 'right';

    return bBox as ExportMenuLayoutOptions;
  }

  shift(_: number, y: number): void {
    this._group.attr({ translateY: this._group.attr('translateY') + y });
  }

  draw(width: number, height: number, canvas: { left: number }): this {
    this._group.move(
      width - BUTTON_SIZE - SHADOW_OFFSET - SHADOW_BLUR + canvas.left,
      Math.floor(height / 2 - BUTTON_SIZE / 2),
    );

    const layoutOptions = this.getLayoutOptions();
    if (layoutOptions.width > width || layoutOptions.height > height) {
      this.freeSpace();
    }

    return this;
  }

  show(): void {
    this._group.linkAppend();
  }

  hide(): void {
    this._group.linkRemove();
  }

  setOptions(options: ThemeValue): void {
    this._options = options;

    if (options.formats) {
      options.formats = options.formats.reduce((r: string[], format: string | undefined) => {
        const validFormat = validateFormat(format, this._incidentOccurred, this.validFormats);
        if (validFormat) {
          r.push(validFormat);
        }
        return r;
      }, []);
    } else {
      options.formats = this.validFormats.supported.slice();
    }

    options.printingEnabled = options.printingEnabled === undefined
      ? true
      : options.printingEnabled;

    if (options.enabled && (options.formats.length || options.printingEnabled)) {
      this.show();
      this._updateButton();
      this._updateList();
      this._hideList();
    } else {
      this.hide();
    }
  }

  dispose(): void {
    this._unsubscribeEvents();

    this._group.linkRemove().linkOff();
    this._group.dispose();
    this._shadow.dispose();
  }

  // BaseWidget_layout_implementation
  layoutOptions(): ThemeValue {
    return this._options.enabled && { horizontalAlignment: 'right', verticalAlignment: 'top', weak: true };
  }

  measure(): number[] {
    this._fillSpace();
    const { margin }: { margin: Bounds } = this._options.button;
    return [BUTTON_SIZE + margin.left + margin.right, BUTTON_SIZE + margin.top + margin.bottom];
  }

  move(rect: number[]): void {
    const { margin } = this._options.button;
    this._group.attr({
      translateX: Math.round(rect[0]) + margin.left,
      translateY: Math.round(rect[1]) + margin.top,
    });
  }

  _fillSpace(): void {
    this._hiddenDueToLayout = false;
    this.show();
  }

  freeSpace(): void {
    this._incidentOccurred('W2107');
    this._hiddenDueToLayout = true;
    this.hide();
  }
  // BaseWidget_layout_implementation

  _hideList(): void {
    this._listGroup.remove();
    this._listShown = false;
    this._buttonGroup.attr({ 'aria-expanded': 'false' });
    this._setButtonState('default');
    this._menuItems.forEach((item) => item.resetState());
  }

  _showList(): void {
    this._listGroup.append(this._group);
    this._listShown = true;
    this._buttonGroup.attr({ 'aria-expanded': 'true' });
    this._menuItems.forEach((item) => item.fixPosition());
  }

  _setButtonState(state: string): void {
    const style = this._options.button[state];

    this._button.attr({
      stroke: style.borderColor,
      fill: style.backgroundColor,
    });

    this._icon.attr({ fill: style.color });
  }

  _subscribeEvents(): void {
    this._renderer.root.on(`${pointerEvents.up}.export`, (e: { target: Record<string, string> }) => {
      const elementType = e.target[EXPORT_DATA_KEY];

      if (!elementType) {
        if (this._button) {
          this._hideList();
        }
        return;
      }

      if (elementType === 'button') {
        if (this._listShown) {
          this._setButtonState('default');
          this._hideList();
        } else {
          this._setButtonState('focus');
          this._showList();
        }
      } else if (elementType === 'printing') {
        this._print();
        this._hideList();
      } else if (elementType === 'exporting') {
        this._exportTo(e.target[FORMAT_DATA_KEY]);
        this._hideList();
      }
    });

    this._listGroup.on(pointerActions, (e: Event) => e.stopPropagation());

    this._buttonGroup.on(pointerEvents.enter, () => this._setButtonState('hover'));
    this._buttonGroup.on(pointerEvents.leave, () => this._setButtonState(this._listShown ? 'focus' : 'default'));
    this._buttonGroup.on(`${pointerEvents.down}.export`, () => this._setButtonState('active'));

    this._buttonGroup.on('keydown.export', (e: EngineEvent) => this._handleButtonKeyDown(e));
    this._listGroup.on('keydown.export', (e: EngineEvent) => this._handleListKeyDown(e));
    this._listGroup.on('focusin.export', (e: EngineEvent) => this._highlightMenuItem(e.target));
    this._buttonGroup.on('focusin.export', () => this._showButtonFocusRing());
    this._buttonGroup.on('focusout.export', () => this._hideButtonFocusRing());
  }

  _showButtonFocusRing(): void {
    this._hideButtonFocusRing();
    if (!(this._buttonGroup.element as SVGElement).matches(':focus-visible')) {
      return;
    }
    const options = this._options;
    const group = this._renderer.g()
      .attr({ class: FOCUS_RING_CSS_CLASS, 'pointer-events': 'none' })
      .append(this._group);
    drawRectFocusRing(
      this._renderer,
      group,
      {
        x: 0, y: 0, width: BUTTON_SIZE, height: BUTTON_SIZE,
      },
      { ring: options.font.color, halo: options.backgroundColor },
      BUTTON_CORNER_RADIUS,
    );
    this._buttonFocusRing = group;
  }

  _hideButtonFocusRing(): void {
    this._buttonFocusRing?.remove();
    this._buttonFocusRing = null;
  }

  _handleButtonKeyDown(e: EngineEvent): void {
    switch (normalizeKeyName(e as unknown as KeyboardEvent)) {
      case 'enter':
      case 'space':
      case 'downArrow':
        e.preventDefault();
        this._openListFromKeyboard(0);
        break;
      case 'upArrow':
        e.preventDefault();
        this._openListFromKeyboard(this._menuItems.length - 1);
        break;
      case 'escape':
        if (this._listShown) {
          e.preventDefault();
          this._hideList();
        }
        break;
      default:
        break;
    }
  }

  _handleListKeyDown(e: EngineEvent): void {
    const index = this._menuItems.findIndex((item) => item.g.element === e.target);
    if (index < 0) {
      return;
    }
    switch (normalizeKeyName(e as unknown as KeyboardEvent)) {
      case 'downArrow':
        e.preventDefault();
        this._focusMenuItem(index + 1);
        break;
      case 'upArrow':
        e.preventDefault();
        this._focusMenuItem(index - 1);
        break;
      case 'home':
        e.preventDefault();
        this._focusMenuItem(0);
        break;
      case 'end':
        e.preventDefault();
        this._focusMenuItem(this._menuItems.length - 1);
        break;
      case 'enter':
      case 'space':
        e.preventDefault();
        this._closeListToButton();
        this._activateMenuItem(this._menuItems[index]);
        break;
      case 'escape':
        e.preventDefault();
        this._closeListToButton();
        break;
      case 'tab':
        this._hideList();
        break;
      default:
        break;
    }
  }

  _openListFromKeyboard(index: number): void {
    this._setButtonState('focus');
    this._showList();
    this._focusMenuItem(index);
  }

  _focusMenuItem(index: number): void {
    const count = this._menuItems.length;
    const item = this._menuItems[(index + count) % count];
    (item.g.element as SVGElement).focus();
  }

  _highlightMenuItem(target: unknown): void {
    this._menuItems.forEach((item) => {
      if (item.g.element === target) {
        item.highlight((target as SVGElement).matches(':focus-visible'));
      } else {
        item.resetState();
      }
    });
  }

  _focusButton(): void {
    (this._buttonGroup.element as SVGElement).focus();
  }

  _closeListToButton(): void {
    this._focusButton();
    this._hideList();
  }

  _activateMenuItem(item: MenuItem): void {
    if (item.format) {
      this._exportTo(item.format);
    } else {
      this._print();
    }
    this._focusButton();
  }

  _unsubscribeEvents(): void {
    this._renderer.root.off('.export');
    this._listGroup.off();
    this._buttonGroup.off();
  }

  _updateButton(): void {
    const renderer = this._renderer;
    const options = this._options;
    const exportData = { 'export-element-type': 'button' };

    if (!this._button) {
      this._button = renderer.rect(0, 0, BUTTON_SIZE, BUTTON_SIZE).append(this._buttonGroup);
      this._button.attr({
        rx: BUTTON_CORNER_RADIUS,
        ry: BUTTON_CORNER_RADIUS,
        fill: options.button.default.backgroundColor,
        stroke: options.button.default.borderColor,
        'stroke-width': 1,
        cursor: 'pointer',
      });
      this._button.data(exportData);

      this._icon = renderer.path(ICON_COORDS).append(this._buttonGroup);
      this._icon.attr({
        fill: options.button.default.color,
        cursor: 'pointer',
      });
      this._icon.data(exportData);

      this._buttonGroup.setTitle(messageLocalization.format('vizExport-titleMenuText'));
      this._buttonGroup.attr({
        role: 'button',
        tabindex: 0,
        'aria-haspopup': 'menu',
        'aria-expanded': 'false',
        'aria-label': messageLocalization.format('vizExport-titleMenuText'),
      }).css({ outline: 'none' });
    }
  }

  _updateList(): void {
    const options = this._options;
    const buttonDefault = options.button.default;
    const listGroup = this._listGroup;
    const items = createMenuItems(this._renderer, options);

    this._shadow.attr({
      color: options.shadowColor,
    });

    this._overlay.attr({
      height: items.length * MENU_ITEM_HEIGHT + LIST_STROKE_WIDTH * 2,
      fill: buttonDefault.backgroundColor,
      stroke: buttonDefault.borderColor,
    });

    listGroup.clear();
    this._overlay.append(listGroup);
    items.forEach((item) => item.g.append(listGroup));

    this._menuItems = items;
  }
};

// BaseWidget.js
function getExportOptions(
  widget: BaseWidgetInstance,
  exportOptions: BaseWidgetExport & { format?: string; backgroundColor: string },
  fileName?: string,
  format?: string,
): ExportOptions {
  let exportFormat = format;
  if (exportFormat || exportOptions.format) {
    exportFormat = validateFormat(exportFormat || exportOptions.format, widget._incidentOccurred);
  }
  const { width, height } = widget.getSize();

  return {
    format: exportFormat || DEFAULT_EXPORT_FORMAT,
    fileName: fileName || exportOptions.fileName || 'file',
    backgroundColor: resolvedInScope(exportOptions.backgroundColor, $(widget.element()).get(0)),
    width,
    height,
    margin: exportOptions.margin,
    svgToCanvas: exportOptions.svgToCanvas,
    exportingAction: widget._createActionByOption('onExporting', {
      excludeValidators: ['disabled'],
    }),
    exportedAction: widget._createActionByOption('onExported', { excludeValidators: ['disabled'] }),
    fileSavingAction: widget._createActionByOption('onFileSaving', {
      excludeValidators: ['disabled'],
    }),
  };
}

type ExportHost = BaseWidgetInstance & {
  _exportMenu: InstanceType<typeof ExportMenu>;
  _getExportMenuOptions: () => ThemeValue;
  _disablePointerEvents: () => ThemeValue;
  exportTo: (fileName?: string, format?: string) => DeferredObj<unknown>;
  print: () => DeferredObj<unknown>;
};

export const plugin = {
  name: 'export',
  init(this: ExportHost): void {
    this._exportMenu = new ExportMenu({
      renderer: this._renderer,
      incidentOccurred: this._incidentOccurred,
      print: (): DeferredObj<unknown> => this.print(),
      exportTo: (format): DeferredObj<unknown> => this.exportTo(undefined, format),
    });
    this._layout.add(this._exportMenu);
  },
  dispose(this: ExportHost): void {
    this._exportMenu.dispose();
  },

  members: {
    _getExportMenuOptions(this: ExportHost): ThemeValue {
      return extend({}, this._getOption('export'), { rtl: this._getOption('rtlEnabled', true) });
    },

    _disablePointerEvents(this: ExportHost): ThemeValue {
      const pointerEventsValue = this._renderer.root.attr('pointer-events');

      this._renderer.root.attr({
        'pointer-events': 'none',
      });

      return pointerEventsValue;
    },

    exportTo(this: ExportHost, fileName?: string, format?: string): DeferredObj<unknown> {
      const menu = this._exportMenu;
      const options = getExportOptions(this, this._getOption('export') || {}, fileName, format);

      menu?.hide();

      const pointerEventsValue = this._disablePointerEvents();

      const promise = _export(this._renderer.root.element, options, getCreatorFunc(options.format))
        .fail(logger.error)
        .always(() => {
          this._renderer.root.attr({
            'pointer-events': pointerEventsValue,
          });
        });
      menu?.show();
      return promise;
    },
    print(this: ExportHost): DeferredObj<unknown> {
      const menu = this._exportMenu;
      const options = getExportOptions(this, this._getOption('export') || {});

      /// #DEBUG
      options.__test = this._getOption('export').__test;
      /// #ENDDEBUG

      options.exportingAction = null;
      options.exportedAction = null;
      options.margin = 0;
      options.format = 'PNG';
      options.useBase64 = true;
      options.fileSavingAction = (eventArgs: { data: string; cancel: boolean }): void => {
        print(`data:image/png;base64,${eventArgs.data}`, {
          width: options.width,
          __test: options.__test,
          focusScope: this.element(),
        });
        eventArgs.cancel = true;
      };

      const pointerEventsValue = this._disablePointerEvents();

      menu?.hide();
      const promise = _export(this._renderer.root.element, options, getCreatorFunc(options.format))
        .fail(logger.error)
        .always(() => {
          this._renderer.root.attr({
            'pointer-events': pointerEventsValue,
          });
        });
      menu?.show();
      return promise;
    },
  },
  customize(constructor: typeof BaseWidget): void {
    const proto = constructor.prototype;

    constructor.addChange({
      code: 'EXPORT',
      handler(this: ExportHost) {
        this._exportMenu.setOptions(this._getExportMenuOptions());
        this._change(['LAYOUT']);
      },
      isThemeDependent: true,
      isOptionChange: true,
      option: 'export',
    });

    // TODO: Event options change processing either should be done by the eventTrigger or shouldn't
    // be done at all
    proto._optionChangesMap.onExporting = 'EXPORT';
    proto._optionChangesMap.onExported = 'EXPORT';
    proto._optionChangesMap.onFileSaving = 'EXPORT';
  },
  fontFields: ['export.font'],
};

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_combineMarkups(value: typeof combineMarkups): void {
  combineMarkups = value;
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_ExportMenu(value: typeof ExportMenu): void {
  ExportMenu = value;
}
/// #ENDDEBUG
