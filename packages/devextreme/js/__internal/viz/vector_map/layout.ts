/* eslint-disable max-depth */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable consistent-return */
/* eslint-disable @typescript-eslint/no-use-before-define */

import { each } from '@ts/core/utils/iterator';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { Bounds } from '@ts/viz/core/types';

const _round = Math.round;
const _min = Math.min;
const _max = Math.max;
const _each = each;

const horizontalAlignmentMap: Record<string, number> = {
  left: 0,
  center: 1,
  right: 2,
};

const verticalAlignmentMap: Record<string, number> = {
  top: 0,
  bottom: 1,
};

interface LayoutCanvas {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface LayoutOptions {
  horizontalAlignment: string;
  verticalAlignment: string;
  width: number;
  height: number;
}

interface LayoutItem {
  resize: (size: LayoutCanvas | null) => void;
  getLayoutOptions: () => LayoutOptions | null;
  locate: (x: number, y: number) => void;
  updateLayout?: (() => void) | null;
  getTemplatesGroups?: () => ThemeValue;
  getTemplatesDef?: () => ThemeValue;
}

interface LayoutWidget {
  resolveItemsDeferred: (items: LayoutItem[]) => void;
}

interface CellItem {
  item: LayoutItem;
  width: number;
  height: number;
}

interface LayoutCell {
  rect: number[];
  center?: boolean | null;
  horInversion?: boolean;
  verInversion?: boolean;
  right?: boolean;
  items?: CellItem[] | null;
}

function getCellIndex(options: LayoutOptions): number {
  return (
    verticalAlignmentMap[options.verticalAlignment] * 3
    + horizontalAlignmentMap[options.horizontalAlignment]
  );
}

function createCells(canvas: Bounds, items: LayoutItem[]): LayoutCell[] {
  const hStep = (canvas.right - canvas.left) / 3;
  const vStep = (canvas.bottom - canvas.top) / 2;
  const h1 = canvas.left;
  const h2 = _round(h1 + hStep);
  const h3 = _round(h1 + hStep + hStep);
  const h4 = canvas.right;
  const v1 = canvas.top;
  const v2 = _round(v1 + vStep);
  const v3 = canvas.bottom;
  const cells: LayoutCell[] = [
    { rect: [h1, v1, h2, v2] },
    { rect: [h2, v1, h3, v2], center: true },
    { rect: [h3, v1, h4, v2], horInversion: true },
    { rect: [h1, v2, h2, v3], verInversion: true },
    { rect: [h2, v2, h3, v3], center: true, verInversion: true },
    { rect: [h3, v2, h4, v3], horInversion: true, verInversion: true },
  ];
  const itemsList: CellItem[][] = [[], [], [], [], [], []];

  _each(items, (_, item) => {
    const options = item.getLayoutOptions();
    if (options) {
      itemsList[getCellIndex(options)].push({ item, width: options.width, height: options.height });
    }
  });
  _each(cells, (i, cell) => {
    if (itemsList[i].length) {
      cell.items = itemsList[i];
    } else {
      if (cell.center) {
        const center = (cell.rect[0] + cell.rect[2]) / 2;
        cell.rect[0] = center;
        cell.rect[2] = center;
      } else {
        cell.rect[cell.horInversion ? 0 : 2] = cell.rect[cell.horInversion ? 2 : 0];
      }
      cell.rect[cell.verInversion ? 1 : 3] = cell.rect[cell.verInversion ? 3 : 1];
    }
  });
  return cells;
}

function adjustCellSizes(cells: LayoutCell[]): void {
  _each([0, 1, 2, 3, 4, 5], (_, index) => {
    const cell = cells[index];
    const otherCell = cells[(index + 3) % 6];
    if (cell.items) {
      if (!otherCell.items) {
        cell.rect[1] = _min(cell.rect[1], otherCell.rect[3]);
        cell.rect[3] = _max(cell.rect[3], otherCell.rect[1]);
      }
    }
  });
  _each([1, 4], (_, index) => {
    const cell = cells[index];
    const otherCell1 = cells[index - 1];
    const otherCell2 = cells[index + 1];
    let size1;
    let size2;
    if (cell.items) {
      if (!otherCell1.items && !otherCell2.items) {
        size1 = cell.rect[0] - otherCell1.rect[2];
        size2 = otherCell2.rect[0] - cell.rect[2];
        if (size1 > size2) {
          if (size1 / size2 >= 2) {
            cell.rect[0] -= size1;
            cell.right = true;
          } else {
            cell.rect[0] -= size2;
            cell.rect[2] += size2;
          }
        } else if (size2 / size1 >= 2) {
          cell.rect[2] += size2;
          cell.center = null;
        } else {
          cell.rect[0] -= size1;
          cell.rect[2] += size1;
        }
      }
    } else {
      if (otherCell1.items) {
        otherCell1.rect[2] = (cell.rect[0] + cell.rect[2]) / 2;
      }
      if (otherCell2.items) {
        otherCell2.rect[0] = (cell.rect[0] + cell.rect[2]) / 2;
      }
    }
  });
}

function adjustCellsAndApplyLayout(cells: LayoutCell[], forceMode?: boolean): boolean {
  let hasHiddenItems = false;
  adjustCellSizes(cells);
  _each(cells, (_, cell) => {
    if (cell.items) {
      hasHiddenItems = applyCellLayout(cell, forceMode) || hasHiddenItems;
    }
  });
  return hasHiddenItems;
}

function applyCellLayout(cell: LayoutCell, forceMode: boolean | undefined): boolean {
  const cellRect = cell.rect;
  const cellWidth = cellRect[2] - cellRect[0];
  const cellHeight = cellRect[3] - cellRect[1];
  let xOffset = 0;
  let yOffset = 0;
  let currentHeight = 0;
  let totalL = cellRect[2];
  let totalT = cellRect[3];
  let totalR = cellRect[0];
  let totalB = cellRect[1];
  const moves: (number[] | null)[] = [];
  let hasHiddenItems = false;

  // the each() callback returns false to break the loop
  // eslint-disable-next-line @typescript-eslint/no-invalid-void-type
  _each(cell.items, (_, item): boolean | void => {
    if (item.width > cellWidth || item.height > cellHeight) {
      moves.push(null);
      hasHiddenItems = true;
      return forceMode || false;
    }
    if (xOffset + item.width > cellWidth) {
      yOffset += currentHeight;
      xOffset = 0;
      currentHeight = 0;
    }
    if (yOffset + item.height > cellHeight) {
      moves.push(null);
      hasHiddenItems = true;
      return forceMode || false;
    }
    currentHeight = _max(currentHeight, item.height);
    const dx = cell.horInversion ? cellRect[2] - item.width - xOffset : cellRect[0] + xOffset;
    const dy = cell.verInversion ? cellRect[3] - item.height - yOffset : cellRect[1] + yOffset;
    xOffset += item.width;
    totalL = _min(totalL, dx);
    totalT = _min(totalT, dy);
    totalR = _max(totalR, dx + item.width);
    totalB = _max(totalB, dy + item.height);
    moves.push([dx, dy]);
  });

  if (forceMode || !hasHiddenItems) {
    xOffset = 0;
    if (cell.right) {
      xOffset = cellRect[2] - cellRect[0] - totalR + totalL;
    } else if (cell.center) {
      xOffset = _round((cellRect[2] - cellRect[0] - totalR + totalL) / 2);
    }
    _each(cell.items, (i, item) => {
      const move = moves[i];
      if (move) {
        item.item.locate(move[0] + xOffset, move[1]);
      } else {
        item.item.resize(null);
      }
    });
    cell.rect = [totalL, totalT, totalR, totalB];
    cell.items = null;
  }
  return hasHiddenItems;
}

function applyLayout(canvas: Bounds, items: LayoutItem[]): void {
  const cells = createCells(canvas, items);
  if (adjustCellsAndApplyLayout(cells)) {
    adjustCellsAndApplyLayout(cells, true);
  }
}

// eslint-disable-next-line import/no-mutable-exports -- description seam for tests
export let LayoutControl = class LayoutControl {
  declare _items: LayoutItem[];

  declare _suspended: number;

  declare _widget: LayoutWidget;

  declare _updateLayout: () => void;

  declare _canvas: LayoutCanvas;

  constructor(widget: LayoutWidget) {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
    const that = this;
    that._items = [];
    that._suspended = 0;
    that._widget = widget;
    that._updateLayout = function (): void {
      that._update();
    };
  }

  dispose(): void {
    // @ts-expect-error dispose releases the items and the update callback
    this._items = null;
    // @ts-expect-error dispose releases the items and the update callback
    this._updateLayout = null;
  }

  setSize(canvas: LayoutCanvas): void {
    this._canvas = canvas;
    this._update();
  }

  suspend(): void {
    this._suspended += 1;
  }

  resume(): void {
    this._suspended -= 1;
    if (this._suspended === 0) {
      this._update();
    }
  }

  // It should return callback (update trigger) instead of injecting the argument
  addItem(item: LayoutItem): void {
    this._items.push(item);
    item.updateLayout = this._updateLayout;
  }

  removeItem(item: LayoutItem): void {
    const index = this._items.indexOf(item);
    this._items.splice(index, 1);
    item.updateLayout = null;
  }

  _update(): void {
    let canvas;
    if (this._suspended === 0) {
      canvas = this._canvas;
      _each(this._items, (_, item) => {
        item.resize(canvas);
      });

      this._widget.resolveItemsDeferred(
        this._items.filter((el) => el.getTemplatesGroups && el.getTemplatesDef),
      );
      applyLayout(
        {
          left: canvas.left,
          top: canvas.top,
          right: canvas.width + canvas.left,
          bottom: canvas.height + canvas.top,
        },
        this._items,
      );
    }
  }
};

/// #DEBUG
export function DEBUG_set_LayoutControl(value: typeof LayoutControl): void {
  LayoutControl = value;
}
/// #ENDDEBUG
