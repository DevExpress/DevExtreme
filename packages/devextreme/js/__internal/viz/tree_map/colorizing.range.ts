/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable func-names */

import type { BaseThemeManagerInstance } from '@ts/viz/core/base_theme_manager';
import type { ColorGetter, ColorizerOptions } from '@ts/viz/tree_map/colorizing';
import { addColorizer, createColorCodeGetter as _createColorCodeGetter } from '@ts/viz/tree_map/colorizing';

function getPaletteIndex(value: number, items: number[]): number {
  let start = 0;
  let end = items.length - 1;
  let middle;
  if (!(items[start] <= value && value <= items[end])) {
    return -1;
  }
  if (value === items[end]) {
    return end - 1;
  }
  while (end - start > 1) {
    middle = Math.floor((start + end) / 2);
    if (value < items[middle]) {
      end = middle;
    } else {
      start = middle;
    }
  }
  return start;
}

function rangeColorizer(
  options: ColorizerOptions,
  themeManager: BaseThemeManagerInstance,
): ColorGetter {
  const range = options.range || [];
  const palette = themeManager.createDiscretePalette(options.palette, range.length - 1);
  const getValue = _createColorCodeGetter(options);

  return function (node) {
    return palette.getColor(getPaletteIndex(getValue(node), range));
  };
}

addColorizer('range', rangeColorizer);
export default rangeColorizer;
