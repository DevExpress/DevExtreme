import * as sass from 'sass-embedded';
import * as path from 'path';
import { pathToFileURL } from 'url';
import postcss from 'postcss';
import bootstrap5meta from '../data/bootstrap-metadata/bootstrap5-metadata';
import bootstrap6meta from '../data/bootstrap-metadata/bootstrap6-metadata';

type Tokens = Map<string, Record<string, string>>;
type Resolve = (value: string, scope: string, chain?: string[]) => string;

const ROOT = ':root';
const BOOTSTRAP_URL = /^(?:~|(?:\.{1,2}\/)*node_modules\/)?bootstrap(?:\/scss)?(?:\/(.+))?$/;
const LOAD_RULE = /@(?:use|forward)\s+["']([^"']+)["']/g;
const CSS_FUNCTION = /\b(var|light-dark|color-mix)\(/;
const WEIGHTED_COLOR = /^(.*?)\s+(\d*\.?\d+)%$/;

// DevExtreme's Sass color functions expect 8-bit sRGB, while Bootstrap 6 palettes are OKLCH.
const TO_LEGACY_COLOR = `@use "sass:color";
@use "sass:math";
@use "sass:meta";
@function dx-legacy($value) {
  @if meta.type-of($value) != color { @return $value; }
  $rgb: color.to-space(color.to-gamut($value, $space: rgb, $method: local-minde), rgb);
  @return color.change($rgb,
    $red: math.round(color.channel($rgb, "red")),
    $green: math.round(color.channel($rgb, "green")),
    $blue: math.round(color.channel($rgb, "blue")));
}`;

const parseMetaValue = (value: string): [string, string] => {
  const [token, scope] = value.split(' ').reverse();
  return [scope ?? ROOT, token];
};

const createImporter = (scssDir: string): sass.FileImporter<'async'> => ({
  findFileUrl: (url: string): URL => {
    const match = BOOTSTRAP_URL.exec(url);
    return match ? pathToFileURL(path.join(scssDir, match[1] ?? 'bootstrap')) : null;
  },
});

const usesBootstrap = (input: string): boolean => Array
  .from(input.matchAll(LOAD_RULE), ([, url]) => url)
  .some((url) => BOOTSTRAP_URL.test(url));

const collectTokens = (css: string): Tokens => {
  const scopes = Object.values(bootstrap6meta).map((value) => parseMetaValue(value)[0]);
  const tokens: Tokens = new Map(scopes.map((scope) => [scope, {}]));

  postcss.parse(css).walkRules((rule) => {
    const { parent } = rule;
    // Dark-mode and other conditional overrides must not replace the defaults.
    if (parent.type === 'atrule' && parent.name !== 'layer') return;

    rule.selectors.filter((selector) => tokens.has(selector)).forEach((scope) => {
      rule.walkDecls(/^--/, ({ prop, value }) => {
        // Sass output is unprefixed; plain CSS overrides use the distribution's --bs- prefix.
        tokens.get(scope)[prop.replace(/^--bs-/, '--')] = value.replace(/var\(\s*--bs-/g, 'var(--');
      });
    });
  });

  return tokens;
};

const createResolver = (tokens: Tokens, dark: boolean): Resolve => {
  const resolve: Resolve = (value, scope, chain = []) => {
    const match = CSS_FUNCTION.exec(value);
    if (!match) return value;

    const start = match.index + match[0].length;
    let end = start;
    for (let depth = 1; depth && end < value.length; end += 1) {
      if (value[end] === '(') depth += 1;
      if (value[end] === ')') depth -= 1;
    }

    const args = postcss.list.comma(value.slice(start, end - 1));
    const replace = (replacement: string): string => resolve(
      value.slice(0, match.index) + replacement + value.slice(end),
      scope,
      chain,
    );

    if (match[1] === 'light-dark') {
      return replace(resolve(args[dark ? 1 : 0], scope, chain));
    }

    if (match[1] === 'color-mix') {
      const space = args[0].startsWith('in ') ? args.shift().slice(3) : 'oklab';
      const [[color1, weight1], [color2, weight2]] = args.map((arg): [string, number] => {
        const [, color, weight] = WEIGHTED_COLOR.exec(arg) ?? [undefined, arg];
        return [resolve(color, scope, chain), weight === undefined ? undefined : Number(weight)];
      });
      const weight = weight1 !== undefined && weight2 !== undefined
        ? (100 * weight1) / (weight1 + weight2)
        : weight1 ?? 100 - (weight2 ?? 50);

      return replace(`color.mix(${color1}, ${color2}, ${weight}%, ${space})`);
    }

    const [name, fallback] = args;
    if (chain.includes(name)) {
      throw new Error(`Circular Bootstrap token: ${name}`);
    }

    // Like CSS inheritance: the component's own token first, then the :root one.
    const own = tokens.get(scope)[name];
    const token = own ?? tokens.get(ROOT)[name];
    if (token !== undefined) {
      return replace(resolve(token, own === undefined ? ROOT : scope, [...chain, name]));
    }
    if (fallback !== undefined) {
      return replace(resolve(fallback, scope, chain));
    }
    throw new Error(`Missing Bootstrap token: ${name}`);
  };

  return resolve;
};

export default async function extractBootstrap6(
  input: string,
  scssDir: string,
  dark: boolean,
): Promise<ConfigMetaItem[]> {
  const loadsBootstrap = usesBootstrap(input);
  const bootstrap5Variable = Object.values(bootstrap5meta)
    .find((name) => new RegExp(`^\\s*\\${name}\\s*:`, 'm').test(input));

  if (!loadsBootstrap && bootstrap5Variable) {
    throw new Error(`The file sets the Bootstrap 5 variable ${bootstrap5Variable}, which Bootstrap 6 does not read. `
      + 'Set bootstrapVersion to 5, or customize Bootstrap 6 with @use "bootstrap" with (...).');
  }

  const { css } = await sass.compileStringAsync(loadsBootstrap ? input : `@use "bootstrap";\n${input}`, {
    importers: [createImporter(scssDir)],
  });

  const resolve = createResolver(collectTokens(css), dark);
  const declarations = Object.entries(bootstrap6meta).map(([key, value]) => {
    const [scope, token] = parseMetaValue(value);
    return `${key}: dx-legacy((${resolve(`var(${token})`, scope)}));`;
  });

  const result = await sass.compileStringAsync(`${TO_LEGACY_COLOR}\ndx-tokens {${declarations.join('')}}`);
  const items: ConfigMetaItem[] = [];
  postcss.parse(result.css).walkDecls(({ prop, value }) => {
    items.push({ key: `$${prop}`, value });
  });

  return items;
}
