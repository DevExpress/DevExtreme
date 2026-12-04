/* eslint-disable @stylistic/no-mixed-operators */
/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import type { PaletteColorSet } from '@js/common/charts';
import { Color } from '@ts/color';
import { extend } from '@ts/core/utils/extend';
import { isString } from '@ts/core/utils/type';
import { normalizeEnum } from '@ts/viz/core/utils';

export interface PaletteSet {
  readonly [index: number]: undefined;
  simpleSet?: string[];
  indicatingSet?: string[];
  gradientSet?: string[];
  accentColor?: string;
}

export type PaletteColors = string[] & { accentColor?: undefined };

export type PaletteSource = string | string[] | null | undefined;

export interface PaletteExtension {
  extensionMode?: string;
  keepLastColorInEnd?: boolean;
  useHighlight?: boolean;
}

export interface PaletteOptions extends PaletteExtension {
  type?: PaletteColorSet;
  count?: number;
}

export interface GenerationOptions extends PaletteOptions {
  baseColorSet?: PaletteColorSet;
  paletteExtensionMode?: string;
}

export interface GetPaletteParameters {
  type?: PaletteColorSet;
  themeDefault?: PaletteSource;
}

interface ExtensionStrategy {
  getColor: (this: ExtensionStrategy, index: number, count?: number) => string;
  generateColors: (this: ExtensionStrategy, count?: number, repeat?: boolean) => string[];
  reset: () => void;
}

export interface PaletteInstance {
  _extensionStrategy: ExtensionStrategy;
  _currentColor: number;
  dispose: (this: PaletteInstance) => void;
  getNextColor: (this: PaletteInstance, count?: number) => string;
  generateColors: (
    this: PaletteInstance,
    count?: number,
    parameters?: { repeat?: boolean },
  ) => string[];
  reset: (this: PaletteInstance) => PaletteInstance;
}

export interface ColorGetter<TArgument> {
  getColor: (argument: TArgument) => string | null;
}

const HIGHLIGHTING_STEP = 50;
const DEFAULT_PALETTE = 'material';

const officePalette = {
  simpleSet: ['#5f8b95', '#ba4d51', '#af8a53', '#955f71', '#859666', '#7e688c'],
  indicatingSet: ['#a3b97c', '#e1b676', '#ec7f83'],
  gradientSet: ['#5f8b95', '#ba4d51'],
  accentColor: '#ba4d51',
};

const palettes: Record<string, PaletteSet> = {
  [DEFAULT_PALETTE]: {
    simpleSet: ['#1db2f5', '#f5564a', '#97c95c', '#ffc720', '#eb3573', '#a63db8'],
    indicatingSet: ['#97c95c', '#ffc720', '#f5564a'],
    gradientSet: ['#1db2f5', '#97c95c'],
    accentColor: '#1db2f5',
  },

  office: officePalette,

  'harmony light': {
    simpleSet: ['#fcb65e', '#679ec5', '#ad79ce', '#7abd5c', '#e18e92', '#b6d623', '#b7abea', '#85dbd5'],
    indicatingSet: ['#b6d623', '#fcb65e', '#e18e92'],
    gradientSet: ['#7abd5c', '#fcb65e'],
    accentColor: '#679ec5',
  },
  'soft pastel': {
    simpleSet: ['#60a69f', '#78b6d9', '#6682bb', '#a37182', '#eeba69', '#90ba58', '#456c68', '#7565a4'],
    indicatingSet: ['#90ba58', '#eeba69', '#a37182'],
    gradientSet: ['#78b6d9', '#eeba69'],
    accentColor: '#60a69f',
  },

  pastel: {
    simpleSet: ['#bb7862', '#70b3a1', '#bb626a', '#057d85', '#ab394b', '#dac599', '#153459', '#b1d2c6'],
    indicatingSet: ['#70b3a1', '#dac599', '#bb626a'],
    gradientSet: ['#bb7862', '#70b3a1'],
    accentColor: '#bb7862',
  },
  bright: {
    simpleSet: ['#70c92f', '#f8ca00', '#bd1550', '#e97f02', '#9d419c', '#7e4452', '#9ab57e', '#36a3a6'],
    indicatingSet: ['#70c92f', '#f8ca00', '#bd1550'],
    gradientSet: ['#e97f02', '#f8ca00'],
    accentColor: '#e97f02',
  },
  soft: {
    simpleSet: ['#cbc87b', '#9ab57e', '#e55253', '#7e4452', '#e8c267', '#565077', '#6babac', '#ad6082'],
    indicatingSet: ['#9ab57e', '#e8c267', '#e55253'],
    gradientSet: ['#9ab57e', '#e8c267'],
    accentColor: '#565077',
  },
  ocean: {
    simpleSet: ['#75c099', '#acc371', '#378a8a', '#5fa26a', '#064970', '#38c5d2', '#00a7c6', '#6f84bb'],
    indicatingSet: ['#c8e394', '#7bc59d', '#397c8b'],
    gradientSet: ['#acc371', '#38c5d2'],
    accentColor: '#378a8a',
  },
  vintage: {
    simpleSet: ['#dea484', '#efc59c', '#cb715e', '#eb9692', '#a85c4c', '#f2c0b5', '#c96374', '#dd956c'],
    indicatingSet: ['#ffe5c6', '#f4bb9d', '#e57660'],
    gradientSet: ['#efc59c', '#cb715e'],
    accentColor: '#cb715e',
  },
  violet: {
    simpleSet: ['#d1a1d1', '#eeacc5', '#7b5685', '#7e7cad', '#a13d73', '#5b41ab', '#e287e2', '#689cc1'],
    indicatingSet: ['#d8e2f6', '#d0b2da', '#d56a8a'],
    gradientSet: ['#eeacc5', '#7b5685'],
    accentColor: '#7b5685',
  },

  // generic color schemes related palettes
  carmine: {
    simpleSet: ['#fb7764', '#73d47f', '#fed85e', '#d47683', '#dde392', '#757ab2'],
    indicatingSet: ['#5cb85c', '#f0ad4e', '#d9534f'],
    gradientSet: ['#fb7764', '#73d47f'],
    accentColor: '#f05b41',
  },
  'dark moon': {
    simpleSet: ['#4ddac1', '#f4c99a', '#80dd9b', '#f998b3', '#4aaaa0', '#a5aef1'],
    indicatingSet: ['#59d8a4', '#f0ad4e', '#f9517e'],
    gradientSet: ['#4ddac1', '#f4c99a'],
    accentColor: '#3debd3',
  },
  'soft blue': {
    simpleSet: ['#7ab8eb', '#97da97', '#facb86', '#e78683', '#839bda', '#4db7be'],
    indicatingSet: ['#5cb85c', '#f0ad4e', '#d9534f'],
    gradientSet: ['#7ab8eb', '#97da97'],
    accentColor: '#7ab8eb',
  },
  'dark violet': {
    simpleSet: ['#9c63ff', '#64c064', '#eead51', '#d2504b', '#4b6bbf', '#2da7b0'],
    indicatingSet: ['#5cb85c', '#f0ad4e', '#d9534f'],
    gradientSet: ['#9c63ff', '#64c064'],
    accentColor: '#9c63ff',
  },
  'green mist': {
    simpleSet: ['#3cbab2', '#8ed962', '#5b9d95', '#efcc7c', '#f1929f', '#4d8dab'],
    indicatingSet: ['#72d63c', '#ffc852', '#f74a5e'],
    gradientSet: ['#3cbab2', '#8ed962'],
    accentColor: '#3cbab2',
  },
};

// eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
let currentPaletteName: string | undefined;

export function currentPalette(): string;
export function currentPalette(name: string): void;
export function currentPalette(name?: string): string | undefined {
  if (name === undefined) {
    return currentPaletteName || DEFAULT_PALETTE;
  }
  const paletteName = normalizeEnum(name);
  currentPaletteName = paletteName in palettes ? paletteName : undefined;
  return undefined;
}

export function getPalette(
  palette: PaletteSource,
  parameters: GetPaletteParameters & { type: PaletteColorSet },
): string[];
export function getPalette(
  palette: PaletteSource,
  parameters?: GetPaletteParameters,
): PaletteColors | PaletteSet;
export function getPalette(
  palette: PaletteSource,
  parameters?: GetPaletteParameters,
): PaletteColors | PaletteSet {
  const paletteParameters = parameters || {};
  const paletteColors = palette
    || (currentPaletteName === undefined ? paletteParameters.themeDefault : currentPalette());

  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let result: PaletteSet | undefined;
  const { type } = paletteParameters;
  if (Array.isArray(paletteColors)) {
    return paletteColors.slice(0);
  }
  if (isString(paletteColors)) {
    result = palettes[normalizeEnum(paletteColors)];
  }
  if (!result) {
    result = palettes[currentPalette()];
  }

  return type ? (result[type] as string[]).slice(0) : result;
}

export function registerPalette(name: string, palette: string[] | PaletteSet | undefined): void {
  const item: PaletteSet = {};

  if (Array.isArray(palette)) {
    item.simpleSet = palette.slice(0);
  } else if (palette) {
    item.simpleSet = Array.isArray(palette.simpleSet) ? palette.simpleSet.slice(0) : undefined;
    item.indicatingSet = Array.isArray(palette.indicatingSet)
      ? palette.indicatingSet.slice(0)
      : undefined;
    item.gradientSet = Array.isArray(palette.gradientSet)
      ? palette.gradientSet.slice(0)
      : undefined;
    item.accentColor = palette.accentColor;
  }
  if (!item.accentColor) {
    item.accentColor = item.simpleSet && item.simpleSet[0];
  }
  if (item.simpleSet || item.indicatingSet || item.gradientSet) {
    const paletteName: string = normalizeEnum(name);
    extend(palettes[paletteName] = palettes[paletteName] || {}, item);
  }
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let getAccentColor = function (
  palette: PaletteSource,
  themeDefault?: PaletteSource,
): string | undefined {
  const colors = getPalette(palette, { themeDefault });
  return colors.accentColor || colors[0];
};

class RingBuf {
  declare next: (this: RingBuf) => number;

  declare reset: () => void;

  constructor(buf: number[]) {
    let ind = 0;
    this.next = function (this: RingBuf): number {
      const res = buf[ind];
      ind += 1;
      if (ind === buf.length) {
        this.reset();
      }
      return res;
    };
    this.reset = function (): void {
      ind = 0;
    };
  }
}

function getLightness(color: Color): number {
  return color.r * 0.3 + color.g * 0.59 + color.b * 0.11;
}

function getNewColor(currentColor: string, step: number): string {
  let newColor = new Color(currentColor).alter(step);
  const lightness = getLightness(newColor);
  if (lightness > 200 || lightness < 55) {
    newColor = new Color(currentColor).alter(-step / 2);
  }
  return newColor.toHex();
}

function getAlteredPalette(originalPalette: string[], step: number): string[] {
  const palette: string[] = [];
  const ii = originalPalette.length;
  for (let i = 0; i < ii; i += 1) {
    palette.push(getNewColor(originalPalette[i], step));
  }
  return palette;
}

function getAlternateColorsStrategy(
  palette: string[],
  parameters: PaletteOptions,
): ExtensionStrategy {
  const stepHighlight = parameters.useHighlight ? HIGHLIGHTING_STEP : 0;
  const paletteSteps = new RingBuf([0, stepHighlight, -stepHighlight]);
  let paletteColors: string[] = [];

  function reset(): void {
    const step = paletteSteps.next();
    paletteColors = step ? getAlteredPalette(palette, step) : palette.slice(0);
  }

  return {
    getColor(index): string {
      const color = paletteColors[index % palette.length];

      if (index % palette.length === palette.length - 1) {
        reset();
      }
      return color;
    },

    generateColors(this: ExtensionStrategy, count): string[] {
      const colors: string[] = [];
      const colorsCount = count || parameters.count;
      for (let i = 0; i < Number(colorsCount); i += 1) {
        colors.push(this.getColor(i));
      }

      return colors;
    },

    reset(): void {
      paletteSteps.reset();
      reset();
    },
  };
}

function getExtrapolateColorsStrategy(
  palette: string[],
  parameters: PaletteOptions,
): ExtensionStrategy {
  function convertColor(color: string, cycleIndex: number, cycleCount: number): string {
    const { hsl } = new Color(color);
    let l = hsl.l / 100;
    const diapason = cycleCount - 1 / cycleCount;
    let minL = l - diapason * 0.5;
    let maxL = l + diapason * 0.5;
    const cycleMiddle = (cycleCount - 1) / 2;
    const cycleDiff = cycleIndex - cycleMiddle;

    if (minL < Math.min(0.5, l * 0.9)) {
      minL = Math.min(0.5, l * 0.9);
    }

    if (maxL > Math.max(0.8, l + (1 - l) * 0.15)) {
      maxL = Math.max(0.8, l + (1 - l) * 0.15);
    }

    if (cycleDiff < 0) {
      l -= (minL - l) * cycleDiff / cycleMiddle;
    } else {
      l += (maxL - l) * (cycleDiff / cycleMiddle);
    }
    hsl.l = l * 100;

    return Color.fromHSL(hsl).toHex();
  }

  return {
    getColor(index, count): string {
      const paletteCount = palette.length;
      const cycles = Math.floor((Number(count) - 1) / paletteCount + 1);
      const color = palette[index % paletteCount];

      if (cycles > 1) {
        return convertColor(color, Math.floor(index / paletteCount), cycles);
      }

      return color;
    },

    generateColors(this: ExtensionStrategy, count): string[] {
      const colors: string[] = [];
      const colorsCount = count || parameters.count;
      for (let i = 0; i < Number(colorsCount); i += 1) colors.push(this.getColor(i, colorsCount));
      return colors;
    },

    reset(): void {

    },
  };
}

function getColorMixer(palette: string[], parameters: PaletteOptions): ExtensionStrategy {
  const paletteCount = palette.length;
  let extendedPalette: string[] = [];

  function distributeColors(
    count: number,
    colorsCount: number,
    startIndex: number,
    distribution: number[],
  ): number[] {
    const groupSize = Math.floor(count / colorsCount);
    let extraItems = count - colorsCount * groupSize;
    let i = startIndex;

    while (i < startIndex + count) {
      let size = groupSize;
      if (extraItems > 0) {
        size += 1;
        extraItems -= 1;
      }
      const middleIndex = size > 2 ? Math.floor(size / 2) : 0;

      distribution.push(i + middleIndex);
      i += size;
    }

    return distribution.sort((a, b) => a - b);
  }
  function getColorAndDistance(
    arr: string[],
    startIndex: number,
    count: number,
  ): [string, number] | undefined {
    const normalizedIndex = (count + startIndex) % count;

    let distance = 0;

    for (let i = normalizedIndex; i < count * 2; i += 1) {
      const index = (count + i) % count;
      if (arr[index]) {
        return [arr[index], distance];
      }
      distance += 1;
    }

    return undefined;
  }

  function blendColors(paletteWithEmptyColors: string[], paletteLength: number): string[] {
    for (let i = 0; i < paletteLength; i += 1) {
      const color = paletteWithEmptyColors[i];
      let color1: string | Color = paletteWithEmptyColors[i - 1];
      if (!color && color1) {
        const c2 = getColorAndDistance(
          paletteWithEmptyColors,
          i,
          paletteLength,
        ) as [string, number];
        const color2 = new Color(c2[0]);

        color1 = new Color(color1);
        for (let j = 0; j < c2[1]; j += 1, i += 1) {
          paletteWithEmptyColors[i] = color1.blend(color2, (j + 1) / (c2[1] + 1)).toHex();
        }
      }
    }

    return paletteWithEmptyColors;
  }

  function extendPalette(count: number): string[] {
    if (count <= paletteCount) {
      return palette;
    }

    let result: string[] = [];
    const colorInGroups = paletteCount - 2;
    let currentColorIndex = 0;
    let cleanColorIndices: number[] = [];

    if (parameters.keepLastColorInEnd) {
      cleanColorIndices = distributeColors(count - 2, colorInGroups, 1, [0, count - 1]);
    } else {
      cleanColorIndices = distributeColors(count - 1, paletteCount - 1, 1, [0]);
    }

    for (let i = 0; i < count; i += 1) {
      if (cleanColorIndices.includes(i)) {
        result[i] = palette[currentColorIndex];
        currentColorIndex += 1;
      }
    }

    result = blendColors(result, count);

    return result;
  }

  return {
    getColor(index, count): string {
      const colorsCount = count || parameters.count || paletteCount;

      if (extendedPalette.length !== colorsCount) {
        extendedPalette = extendPalette(colorsCount);
      }

      return extendedPalette[index % colorsCount];
    },

    generateColors(count, repeat): string[] {
      const colorsCount = count || parameters.count || paletteCount;
      if (repeat && colorsCount > paletteCount) {
        const colors = extendPalette(paletteCount);
        for (let i = 0; i < colorsCount - paletteCount; i += 1) {
          colors.push(colors[i]);
        }
        return colors;
      }
      return paletteCount > 0 ? extendPalette(colorsCount).slice(0, colorsCount) : [];
    },

    reset(): void {

    },
  };
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let createPalette = function (
  palette: PaletteSource,
  parameters?: PaletteOptions,
  themeDefaultPalette?: PaletteSource,
): PaletteInstance {
  const paletteParameters = parameters || {};

  const extensionMode = (paletteParameters.extensionMode || '').toLowerCase();
  const colors = getPalette(palette, { type: paletteParameters.type || 'simpleSet', themeDefault: themeDefaultPalette });
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
  let extensionStrategy: ExtensionStrategy;

  if (extensionMode === 'alternate') {
    extensionStrategy = getAlternateColorsStrategy(colors, paletteParameters);
  } else if (extensionMode === 'extrapolate') {
    extensionStrategy = getExtrapolateColorsStrategy(colors, paletteParameters);
  } else {
    extensionStrategy = getColorMixer(colors, paletteParameters);
  }

  const paletteObj: PaletteInstance = {
    dispose(this: PaletteInstance): void {
      // @ts-expect-error dispose() drops the reference
      this._extensionStrategy = null;
    },

    getNextColor(this: PaletteInstance, count): string {
      const colorIndex = this._currentColor;
      this._currentColor += 1;
      return this._extensionStrategy.getColor(colorIndex, count);
    },

    generateColors(this: PaletteInstance, count, generateOptions): string[] {
      return this._extensionStrategy.generateColors(count, (generateOptions || {}).repeat);
    },

    reset(this: PaletteInstance): PaletteInstance {
      this._currentColor = 0;
      this._extensionStrategy.reset();
      return this;
    },
    _extensionStrategy: extensionStrategy,
    _currentColor: 0,
  };

  paletteObj.reset();

  return paletteObj;
};

export function generateColors(
  palette: PaletteSource,
  count: number,
  options: GenerationOptions = { keepLastColorInEnd: false },
): string[] {
  options.type = options.baseColorSet;
  options.extensionMode = options.paletteExtensionMode;

  return createPalette(palette, options).generateColors(count);
}

function createDiscreteColors(source: string[], count: number): string[] {
  const colorCount = count - 1;
  const sourceCount = source.length - 1;
  const colors: Color[] = [];
  const gradient: string[] = [];

  function addColor(pos: number): void {
    const k = sourceCount * pos;
    const kl = Math.floor(k);
    const kr = Math.ceil(k);
    gradient.push(colors[kl].blend(colors[kr], k - kl).toHex());
  }

  for (let i = 0; i <= sourceCount; i += 1) {
    colors.push(new Color(source[i]));
  }
  if (colorCount > 0) {
    for (let i = 0; i <= colorCount; i += 1) {
      addColor(i / colorCount);
    }
  } else {
    addColor(0.5);
  }
  return gradient;
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let getDiscretePalette = function (
  source: PaletteSource,
  size: number,
  themeDefaultPalette?: PaletteSource,
): ColorGetter<number> {
  const palette = size > 0 ? createDiscreteColors(getPalette(source, { type: 'gradientSet', themeDefault: themeDefaultPalette }), size) : [];

  return {
    getColor(index): string | null {
      return palette[index] || null;
    },
  };
};

export function getGradientPalette(
  source: PaletteSource,
  themeDefaultPalette?: PaletteSource,
): ColorGetter<number> {
  // TODO: Looks like some new set is going to be added
  const palette = getPalette(source, { type: 'gradientSet', themeDefault: themeDefaultPalette });
  const color1 = new Color(palette[0]);
  const color2 = new Color(palette[1]);

  return {
    getColor(ratio): string | null {
      return ratio >= 0 && ratio <= 1 ? color1.blend(color2, ratio).toHex() : null;
    },
  };
}

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- name used by the tests
export const _DEBUG_palettes = palettes;
/// #ENDDEBUG

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_getAccentColor(value: typeof getAccentColor): void {
  getAccentColor = value;
}
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_createPalette(value: typeof createPalette): void {
  createPalette = value;
}
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_getDiscretePalette(value: typeof getDiscretePalette): void {
  getDiscretePalette = value;
}
/// #ENDDEBUG
