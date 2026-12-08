import type { PaletteColorSet } from '@js/common/charts';
import { isPlainObject } from '@js/core/utils/type';
import { getWindow, hasWindow } from '@js/core/utils/window';
import domAdapter from '@ts/core/dom_adapter';
import {
  asRgb, fallbackOf, isCssVariableReference, portableColor, resolvedInScope,
} from '@ts/core/utils/css_variables';
import type {
  ColorGetter,
  GenerationOptions,
  GetPaletteParameters,
  PaletteColors,
  PaletteInstance,
  PaletteOptions,
  PaletteSet,
  PaletteSource,
} from '@ts/viz/palette';
import * as raw from '@ts/viz/palette';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const LEFT_TO_THE_BROWSER = /var\(|color-mix\(|\(from /;
const PLAIN_NUMBER = /^-?(?:\d+\.?\d*|\.\d+)$/;

type Page = HTMLElement | undefined;

type Resolved = Map<string, string | number | undefined>;

interface Source {
  source: PaletteSource;
  page?: HTMLElement;
}

function isLeftToTheBrowser(value: unknown): value is string {
  return typeof value === 'string' && LEFT_TO_THE_BROWSER.test(value);
}

export function paintingPage(): Page {
  return hasWindow() && typeof getWindow().getComputedStyle === 'function'
    ? domAdapter.getDocumentElement()
    : undefined;
}

function paintedOn(page: HTMLElement, values: string[]): (string | undefined)[] {
  const probe = domAdapter.createElementNS(SVG_NAMESPACE, 'svg') as SVGElement;
  const swatchOf = (fill: string): SVGElement => {
    const swatch = domAdapter.createElementNS(SVG_NAMESPACE, 'rect') as SVGElement;

    swatch.style.setProperty('fill', fill);
    probe.appendChild(swatch);

    return swatch;
  };
  const swatches = values.map((value) => [swatchOf(value), swatchOf(asRgb(value))]);

  probe.style.setProperty('display', 'none');
  probe.style.setProperty('fill', 'none');
  page.appendChild(probe);

  const painted = swatches.map((pair) => pair
    .map((swatch) => portableColor(getWindow().getComputedStyle(swatch).fill))
    .find((color) => color !== undefined));

  probe.remove();

  return painted;
}

function literalOf(value: string, page: Page): string | number | undefined {
  const literal = value.startsWith('var(') ? resolvedInScope(value, page) : fallbackOf(value);

  if (isCssVariableReference(literal)) {
    return undefined;
  }

  return PLAIN_NUMBER.test(literal) ? Number(literal) : literal;
}

function collectNames(value: unknown, names: Set<string>): Set<string> {
  if (isLeftToTheBrowser(value)) {
    names.add(value);
  } else if (Array.isArray(value)) {
    value.forEach((item) => collectNames(item, names));
  } else if (isPlainObject(value)) {
    Object.values(value).forEach((item) => collectNames(item, names));
  }

  return names;
}

function rebuilt(value: unknown, resolved: Resolved): unknown {
  if (typeof value === 'string') {
    return resolved.has(value) ? resolved.get(value) : value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => rebuilt(item, resolved));
  }

  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, rebuilt(item, resolved)]),
    );
  }

  return value;
}

export function handedOut<T>(value: T, page: Page): T {
  const names = Array.from(collectNames(value, new Set()));

  if (!names.length) {
    return value;
  }

  const painted = page ? paintedOn(page, names) : [];
  const resolved: Resolved = new Map(
    names.map((name, index) => [name, painted[index] ?? literalOf(name, page)]),
  );

  return rebuilt(value, resolved) as T;
}

function paletteSource(
  source: PaletteSource,
  set: PaletteColorSet | undefined,
  themeDefault: PaletteSource,
): Source {
  /* eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing --
     an empty name falls back too */
  const colors = raw.getPalette(source, { type: set || 'simpleSet', themeDefault });
  const names = colors.filter(isLeftToTheBrowser);

  if (!names.length) {
    return { source };
  }

  const page = paintingPage();

  if (page && paintedOn(page, names).some((painted) => painted !== undefined)) {
    return { source, page };
  }

  return { source: handedOut(colors, undefined) };
}

export function getPalette(
  palette: PaletteSource,
  parameters?: GetPaletteParameters,
): PaletteColors | PaletteSet {
  return handedOut(raw.getPalette(palette, parameters), paintingPage());
}

export function getAccentColor(
  palette: PaletteSource,
  themeDefault?: PaletteSource,
): string | undefined {
  return handedOut(raw.getAccentColor(palette, themeDefault), paintingPage());
}

export function generateColors(
  palette: PaletteSource,
  count: number,
  options?: GenerationOptions,
): string[] {
  const { source, page } = paletteSource(palette, options?.baseColorSet, undefined);
  const generated = raw.generateColors(source, count, options);

  return handedOut(generated, page);
}

export function createPalette(
  palette: PaletteSource,
  parameters?: PaletteOptions,
  themeDefaultPalette?: PaletteSource,
): PaletteInstance {
  const { source, page } = paletteSource(palette, parameters?.type, themeDefaultPalette);
  const created = raw.createPalette(source, parameters, themeDefaultPalette);

  if (!page) {
    return created;
  }

  const { getNextColor, generateColors: generate } = created;

  created.getNextColor = (count): string => handedOut(getNextColor.call(created, count), page);
  created.generateColors = (count, options): string[] => handedOut(
    generate.call(created, count, options),
    page,
  );

  return created;
}

export function getDiscretePalette(
  source: PaletteSource,
  size: number,
  themeDefaultPalette?: PaletteSource,
): ColorGetter<number> {
  const input: Source = size > 0 ? paletteSource(source, 'gradientSet', themeDefaultPalette) : { source };
  const discrete = raw.getDiscretePalette(input.source, size, themeDefaultPalette);

  return input.page
    ? { getColor: (index): string | null => handedOut(discrete.getColor(index), input.page) }
    : discrete;
}

export function getGradientPalette(
  source: PaletteSource,
  themeDefaultPalette?: PaletteSource,
): ColorGetter<number> {
  const { source: input, page } = paletteSource(source, 'gradientSet', themeDefaultPalette);
  const gradient = raw.getGradientPalette(input, themeDefaultPalette);

  return page
    ? { getColor: (ratio): string | null => handedOut(gradient.getColor(ratio), page) }
    : gradient;
}
