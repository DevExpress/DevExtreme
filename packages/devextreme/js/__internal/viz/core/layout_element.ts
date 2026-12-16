/* eslint-disable max-classes-per-file -- the wrapper and the static box are layout targets */

import { noop } from '@ts/core/utils/common';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { BBox } from '@ts/viz/core/types';

const defaultOffset = {
  horizontal: 0,
  vertical: 0,
};
const alignFactors = {
  center: 0.5,
  right: 1,
  bottom: 1,
  left: 0,
  top: 0,
};

export interface LayoutAlignment {
  horizontal: 'left' | 'center' | 'right';
  vertical: 'top' | 'center' | 'bottom';
}

export interface AlignedLayoutRect extends BBox {
  verticalAlignment?: string;
  horizontalAlignment?: string;
  cutLayoutSide?: string;
  cutSide?: string;
  position?: LayoutAlignment;
}

export interface LayoutBox {
  getLayoutOptions: () => BBox;
}

interface PositionedElement extends LayoutBox {
  shift: (x: number, y: number) => unknown;
}

interface PositionOptions {
  of: LayoutBox;
  my: LayoutAlignment;
  at: LayoutAlignment;
  offset?: ThemeValue;
}

interface LayoutRenderElement {
  getBBox: () => BBox;
  move: (x: number, y: number) => unknown;
}

class LayoutElement {
  declare _options: ThemeValue;

  constructor(options?: ThemeValue) {
    this._options = options;
  }

  position(this: PositionedElement, options: PositionOptions): void {
    const ofBBox = options.of.getLayoutOptions();
    const myBBox = this.getLayoutOptions();
    const { at } = options;
    const { my } = options;
    const offset = options.offset || defaultOffset;
    const shiftX = -alignFactors[my.horizontal] * myBBox.width
      + ofBBox.x
      + alignFactors[at.horizontal] * ofBBox.width
      + parseInt(offset.horizontal, 10);
    const shiftY = -alignFactors[my.vertical] * myBBox.height
      + ofBBox.y
      + alignFactors[at.vertical] * ofBBox.height
      + parseInt(offset.vertical, 10);

    this.shift(Math.round(shiftX), Math.round(shiftY));
  }
}

Object.assign(LayoutElement.prototype, {
  getLayoutOptions: noop,
});

class WrapperLayoutElement extends LayoutElement {
  declare _renderElement: LayoutRenderElement;

  declare _cacheBBox?: BBox;

  constructor(renderElement: LayoutRenderElement, bBox?: BBox) {
    super();
    this._renderElement = renderElement;
    this._cacheBBox = bBox;
  }

  getLayoutOptions(): BBox {
    return this._cacheBBox || this._renderElement.getBBox();
  }

  shift(shiftX: number, shiftY: number): void {
    const bBox = this.getLayoutOptions();
    this._renderElement.move(Math.round(shiftX - bBox.x), Math.round(shiftY - bBox.y));
  }
}

class StaticLayoutBox implements LayoutBox {
  declare _bBox: BBox;

  constructor(bBox: BBox) {
    this._bBox = bBox;
  }

  getLayoutOptions(): BBox {
    return this._bBox;
  }
}

export {
  LayoutElement,
  StaticLayoutBox,
  WrapperLayoutElement,
};
