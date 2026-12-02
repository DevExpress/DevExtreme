/* eslint-disable import/no-import-module-exports */
/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable @typescript-eslint/prefer-nullish-coalescing */
/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/naming-convention */
/* eslint-disable @typescript-eslint/no-use-before-define */
/* eslint-disable @typescript-eslint/no-unused-expressions */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import { extend } from '@ts/core/utils/extend';
import { isEmptyObject } from '@ts/core/utils/type';
import { current as getCurrentTheme } from '@ts/ui/themes';
import type {
  Theme, ThemeRegistration, ThemeSetting, ThemeValue,
} from '@ts/viz/core/base_theme_manager';
import fluentThemes from '@ts/viz/core/themes/fluent/index';
import fluentNextThemes from '@ts/viz/core/themes/fluent-next/index';
import carmineThemes from '@ts/viz/core/themes/generic/carmine';
import contrastThemes from '@ts/viz/core/themes/generic/contrast';
import darkThemes from '@ts/viz/core/themes/generic/dark';
import darkMoonThemes from '@ts/viz/core/themes/generic/darkmoon';
import darkVioletThemes from '@ts/viz/core/themes/generic/darkviolet';
import greenMistThemes from '@ts/viz/core/themes/generic/greenmist';
import lightThemes from '@ts/viz/core/themes/generic/light/index';
import softBlueThemes from '@ts/viz/core/themes/generic/softblue';
import materialThemes from '@ts/viz/core/themes/material/index';
import { normalizeEnum } from '@ts/viz/core/utils';

interface PlatformThemeName {
  platform: string;
  version?: string;
}

interface ThemeCacheItem {
  _cache?: number;
  refresh: () => unknown;
}

const themes: Record<string, Theme> = {};
const themesMapping: Record<string, string> = {};
const themesSchemeMapping: Record<string, string> = {};
const _extend = extend;
let currentThemeName: string | null = null;
let defaultTheme!: string;
let nextCacheUid = 0;
const widgetsCache: Record<string, ThemeCacheItem> = {};

export function getTheme(themeName?: ThemeSetting): Theme {
  const name = normalizeEnum(themeName);
  return themes[name] || themes[themesMapping[name] || currentTheme()];
}

function findThemeNameByName(name: string, scheme?: string): string | undefined {
  const fullThemeKey = `${name}.${scheme}`;

  return themesMapping[fullThemeKey] || themesSchemeMapping[fullThemeKey] || themesMapping[name];
}

function findThemeNameByPlatform(
  platform: string,
  version: string | undefined,
  scheme: string,
): string | undefined {
  return findThemeNameByName(platform + version, scheme) || findThemeNameByName(platform, scheme);
}

export function currentTheme(): string;
export function currentTheme(
  this: unknown,
  themeName: string | PlatformThemeName,
  colorScheme?: string,
): unknown;
export function currentTheme(
  this: unknown,
  themeName?: string | PlatformThemeName,
  colorScheme?: string,
): unknown {
  if (!arguments.length) {
    return currentThemeName || findThemeNameByName(getCurrentTheme()) || defaultTheme;
  }

  const scheme = normalizeEnum(colorScheme);
  currentThemeName = (isPlatformThemeName(themeName)
    ? findThemeNameByPlatform(normalizeEnum(themeName.platform), themeName.version, scheme)
    : findThemeNameByName(normalizeEnum(themeName), scheme)) || currentThemeName;
  // For chaining only
  return this;
}

function isPlatformThemeName(value: unknown): value is PlatformThemeName {
  return typeof value === 'object' && value !== null && 'platform' in value && !!value.platform;
}

function getThemeInfo(
  themeName: string,
  splitter: string,
): { name: string; scheme: string } | null {
  const k = themeName.indexOf(splitter);
  return k > 0 ? { name: themeName.substring(0, k), scheme: themeName.substring(k + 1) } : null;
}

function registerThemeName(themeName: string, targetThemeName: string): void {
  const themeInfo: { name: string; scheme?: string } = getThemeInfo(themeName, '.') || { name: themeName };
  const { name } = themeInfo;
  const { scheme } = themeInfo;
  if (scheme) {
    const fullThemeKey = `${name}.${scheme}`;

    themesMapping[name] = themesMapping[name] || targetThemeName;
    themesMapping[fullThemeKey] = targetThemeName;
  } else {
    themesMapping[name] = targetThemeName;
  }
}

export function registerTheme(theme: Theme, baseThemeName?: string): void {
  const themeName = normalizeEnum(theme && theme.name);
  if (themeName) {
    theme.isDefault && (defaultTheme = themeName);
    registerThemeName(themeName, themeName);
    themes[themeName] = _extend(true, {}, getTheme(baseThemeName), patchTheme(theme));
  }
}

export function registerThemeSchemeAlias(from: string, to: string): void {
  themesSchemeMapping[from] = to;
}

function mergeScalar(
  target: Theme,
  field: string,
  source: Theme | null,
  sourceValue?: ThemeValue,
): void {
  const _value = source?.[field] ?? sourceValue;
  if (_value !== undefined && target[field] === undefined) {
    target[field] = _value;
  }
}

function mergeObject(
  target: Theme,
  field: string,
  source: Theme | null,
  sourceValue?: ThemeValue,
): void {
  const _value = source?.[field] ?? sourceValue;
  if (_value !== undefined) {
    target[field] = _extend(true, {}, _value, target[field]);
  }
}

// TODO: Font initialization should be done here
function patchTheme(theme: Theme): Theme {
  const patchedTheme: Theme = _extend(
    true,
    {
      loadingIndicator: { font: {} },
      export: { font: {} },
      legend: { font: {}, border: {} },
      title: { font: {} },
      tooltip: { font: {} },
      'chart:common': {},
      'chart:common:axis': {
        grid: {},
        minorGrid: {},
        tick: {},
        minorTick: {},
        title: { font: {} },
        label: { font: {} },
      },
      'chart:common:annotation': { font: {}, border: {} },
      chart: { commonSeriesSettings: { candlestick: {} } },
      pie: {},
      polar: {},
      gauge: { scale: { tick: {}, minorTick: {}, label: { font: {} } } },
      barGauge: {},
      funnel: {},
      sankey: {},
      map: { background: {} },
      treeMap: {
        tile: { selectionStyle: { border: {} } },
        group: { border: {}, selectionStyle: { border: {} }, label: { font: {} } },
      },
      rangeSelector: { scale: { tick: {}, minorTick: {}, label: { font: {} } }, chart: {} },
      sparkline: {},
      bullet: {},
    },
    theme,
  );

  mergeScalar(patchedTheme.loadingIndicator, 'backgroundColor', patchedTheme);
  mergeScalar(patchedTheme.chart.commonSeriesSettings.candlestick, 'innerColor', null, patchedTheme.backgroundColor);
  mergeScalar(patchedTheme.map.background, 'color', null, patchedTheme.backgroundColor);
  mergeScalar(patchedTheme.title.font, 'color', null, patchedTheme.primaryTitleColor);
  mergeObject(patchedTheme.title, 'subtitle', null, patchedTheme.title);
  mergeScalar(patchedTheme.legend.font, 'color', null, patchedTheme.secondaryTitleColor);
  mergeScalar(patchedTheme.legend.border, 'color', null, patchedTheme.gridColor);
  patchAxes(patchedTheme);
  ['chart', 'pie', 'polar', 'gauge', 'barGauge', 'map', 'treeMap', 'funnel', 'rangeSelector', 'sparkline', 'bullet', 'sankey'].forEach((section) => {
    mergeScalar(patchedTheme[section], 'redrawOnResize', patchedTheme);
    mergeScalar(patchedTheme[section], 'containerBackgroundColor', null, patchedTheme.backgroundColor);
    mergeObject(patchedTheme[section], 'tooltip', patchedTheme);
    mergeObject(patchedTheme[section], 'export', patchedTheme);
  });
  ['chart', 'pie', 'polar', 'gauge', 'barGauge', 'map', 'treeMap', 'funnel', 'rangeSelector', 'sankey'].forEach((section) => {
    mergeObject(patchedTheme[section], 'loadingIndicator', patchedTheme);
    mergeObject(patchedTheme[section], 'legend', patchedTheme);
    mergeObject(patchedTheme[section], 'title', patchedTheme);
  });

  ['chart', 'pie', 'polar'].forEach((section) => {
    mergeObject(patchedTheme, section, null, patchedTheme['chart:common']);
  });
  ['chart', 'polar'].forEach((section) => {
    patchedTheme[section] = patchedTheme[section] || {};
    mergeObject(patchedTheme[section], 'commonAxisSettings', null, patchedTheme['chart:common:axis']);
  });
  ['chart', 'polar', 'map', 'pie'].forEach((section) => {
    patchedTheme[section] = patchedTheme[section] || {};
    mergeObject(patchedTheme[section], 'commonAnnotationSettings', null, patchedTheme['chart:common:annotation']);
  });
  mergeObject(patchedTheme.rangeSelector.chart, 'commonSeriesSettings', patchedTheme.chart);
  mergeObject(patchedTheme.rangeSelector.chart, 'dataPrepareSettings', patchedTheme.chart);

  mergeScalar(patchedTheme.treeMap.group.border, 'color', null, patchedTheme.gridColor);
  mergeScalar(patchedTheme.treeMap.tile.selectionStyle.border, 'color', null, patchedTheme.primaryTitleColor);
  mergeScalar(patchedTheme.treeMap.group.selectionStyle.border, 'color', null, patchedTheme.primaryTitleColor);

  mergeScalar(patchedTheme.map.legend, 'backgroundColor', patchedTheme);
  patchMapLayers(patchedTheme);

  return patchedTheme;
}

function patchAxes(theme: Theme): void {
  const commonAxisSettings = theme['chart:common:axis'];
  const colorFieldName = 'color';
  [commonAxisSettings.grid, commonAxisSettings.minorGrid].forEach((obj) => {
    mergeScalar(obj, colorFieldName, null, theme.gridColor);
  });
  [
    commonAxisSettings,
    commonAxisSettings.tick,
    commonAxisSettings.minorTick,
    commonAxisSettings.label.font,
  ].forEach((obj) => {
    mergeScalar(obj, colorFieldName, null, theme.axisColor);
  });
  mergeScalar(commonAxisSettings.title.font, colorFieldName, null, theme.secondaryTitleColor);
  mergeScalar(theme.gauge.scale.label.font, colorFieldName, null, theme.axisColor);
  mergeScalar(theme.gauge.scale.tick, colorFieldName, null, theme.backgroundColor);
  mergeScalar(theme.gauge.scale.minorTick, colorFieldName, null, theme.backgroundColor);
  mergeScalar(theme.rangeSelector.scale.label.font, colorFieldName, null, theme.axisColor);
}

function patchMapLayers(theme: Theme): void {
  const { map } = theme;
  ['area', 'line', 'marker'].forEach((section) => {
    mergeObject(map, `layer:${section}`, null, map.layer);
  });
  ['dot', 'bubble', 'pie', 'image'].forEach((section) => {
    mergeObject(map, `layer:marker:${section}`, null, map['layer:marker']);
  });
}

export function addCacheItem(target: ThemeCacheItem): void {
  nextCacheUid += 1;
  const cacheUid = nextCacheUid;
  target._cache = cacheUid;
  widgetsCache[cacheUid] = target;
}

export function removeCacheItem(target: ThemeCacheItem): void {
  // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- tests read it as object
  delete widgetsCache[String(target._cache)];
}

export function refreshTheme(this: unknown): unknown {
  Object.keys(widgetsCache).forEach((key) => {
    widgetsCache[key].refresh();
  });
  // For chaining only
  return this;
}

// register themes
if (isEmptyObject(themes) && isEmptyObject(themesMapping) && !defaultTheme) {
  const registrations: ThemeRegistration[] = [];
  registrations.concat(
    lightThemes,
    carmineThemes,
    darkThemes,
    contrastThemes,
    darkMoonThemes,
    darkVioletThemes,
    greenMistThemes,
    softBlueThemes,
    materialThemes,
    fluentThemes,
    fluentNextThemes,
  ).forEach((t) => {
    registerTheme(t.theme, t.baseThemeName);
  });
}

/// #DEBUG
export {
  themes,
  themesMapping,
  themesSchemeMapping,
  widgetsCache,
};

exports.resetCurrentTheme = function (): void {
  currentThemeName = null;
};
/// #ENDDEBUG
