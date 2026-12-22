import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { join } from 'path';

import {
  buildIconFonts, buildTrueType, fontFileNames, fontPath, glyphPath, parseIconSvg,
} from '../tools/icon-fonts/icon-fonts';
import { stampFontVersion } from '../tools/icons/font-version';
import {
  readCharacterMap, readGlyphRight, readTable, readTableTags,
} from './font-tables';

const PACKAGE_ROOT = join(__dirname, '..');

const sha256 = (data: Buffer | undefined): string => (data ? createHash('sha256').update(data).digest('hex') : 'not built');

const icon = (paths: string[]): string => `<svg width="16" height="16" viewBox="0 0 1024 1024">${paths.map((d) => `<path d="${d}"/>`).join('')}</svg>`;

const drawing = (svgAttributes: string, pathAttributes: string): string => `<svg width="16" height="16" viewBox="0 0 1024 1024" ${svgAttributes}><path ${pathAttributes} d="M100 100h400v400h-400z"/></svg>`;

describe('Icon fonts build', () => {
  let built = new Map<string, Buffer>();

  beforeAll(async () => {
    const files = await buildIconFonts(PACKAGE_ROOT);

    built = new Map(files.map(({ fileName, data }) => [fileName, data]));
  });

  test.each(fontFileNames())('icons/%s is the build of images/icons (pnpm run icon-fonts:build)', (fileName) => {
    const committed = readFileSync(fontPath(PACKAGE_ROOT, fileName));

    expect(sha256(built.get(fileName))).toBe(sha256(committed));
  });

  test('stamping a new release into the committed fonts gives the build of that release', async () => {
    const release = await buildIconFonts(PACKAGE_ROOT, { major: 131, minor: 12 });

    release.forEach(({ fileName, data }) => {
      const stamped = stampFontVersion(readFileSync(fontPath(PACKAGE_ROOT, fileName)), '131.12');

      expect({ fileName, hash: sha256(stamped) }).toEqual({ fileName, hash: sha256(data) });
    });
  });
});

describe('Icon font tables', () => {
  const FONT = {
    fileName: 'test', family: 'test', theme: 'test', created: '2026-01-01T00:00:00Z',
  };
  const VERSION = { major: 26, minor: 2 };
  const SPACE = 0x20;

  const build = (icons: [number, number][]): Buffer => buildTrueType(
    FONT,
    icons.map(([code, right]) => ({
      code, name: `icon${code}`, d: `M100 100L100 500L${right} 500L${right} 100Z`,
    })),
    VERSION,
  );

  // svg2ttf stores equal drawings as one glyph, so the glyphs do not follow the characters.
  const ICONS: [number, number][] = [[0xf001, 500], [0xf002, 900], [0xf003, 500], [0xf010, 800]];
  const font = build(ICONS);

  test('every character draws its icon', () => {
    const characters = readCharacterMap(font).filter(([code]) => code !== SPACE);

    expect(new Set(characters.map(([, glyph]) => glyph)).size).toBe(3);
    expect(characters.map(([code, glyph]) => [code, readGlyphRight(font, glyph)])).toEqual(ICONS);
  });

  test('the font has only the tables a web font needs', () => {
    expect(readTableTags(font)).toEqual([
      'OS/2', 'cmap', 'gasp', 'glyf', 'head', 'hhea', 'hmtx', 'loca', 'maxp', 'name', 'post',
    ]);
  });

  test('the post table has no glyph names', () => {
    const post = readTable(font, 'post');

    expect([post.readUInt32BE(0), post.length]).toEqual([0x00030000, 32]);
  });

  test('a character outside the Basic Multilingual Plane is rejected', () => {
    expect(() => build([[0x1f600, 500]])).toThrow('outside the Basic Multilingual Plane');
  });
});

describe('Icon svg files', () => {
  test.each([
    ['a 16 px drawing', icon(['M100 100h400v400h-400z']), 'M100,860L500,860L500,460L100,460Z'],
    ['an 18 px drawing', '<svg width="18" height="18" viewBox="0 0 18 18"><path d="M0 17H18"/></svg>', 'M0,0L1024,0Z'],
    ['a 24 px drawing', '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M0 22H24"/></svg>', 'M0,0L1024,0Z'],
  ])('%s is scaled to the em square with the baseline on its pixel grid', (_, svg, d) => {
    expect(glyphPath(parseIconSvg(svg))).toBe(d);
  });

  test('overlapping paths drawn in opposite directions both turn clockwise', () => {
    expect(glyphPath(parseIconSvg(icon(['M100 100h400v400h-400z', 'M100 100v400h400v-400z']))))
      .toBe('M100,860L500,860L500,460L100,460ZM500,860L500,460L100,460L100,860Z');
  });

  test('a path keeps its holes when it turns clockwise', () => {
    expect(glyphPath(parseIconSvg(icon(['M100 100v800h800v-800zM300 300h400v400h-400z']))))
      .toBe('M900,860L900,60L100,60L100,860ZM300,260L700,260L700,660L300,660Z');
  });

  test('a curve that turns clockwise swaps its control points', () => {
    expect(glyphPath(parseIconSvg(icon(['M512 448v400c221 0 400-179 400-400z']))))
      .toBe('M912,512C912,291 733,112 512,112L512,512Z');
  });

  test('shapes other than paths are rejected', () => {
    expect(() => parseIconSvg('<svg width="16" height="16" viewBox="0 0 1024 1024"><circle r="5"/></svg>')).toThrow('only <path>');
  });

  test.each([
    ['a stroked path', drawing('', 'stroke="#000"'), 'strokes'],
    ['a path with fill="none"', drawing('', 'fill="none"'), 'fill="none"'],
    ['a path that takes fill="none" from the svg', drawing('fill="none"', ''), 'fill="none"'],
    ['a transparent path', drawing('', 'opacity="0.87"'), 'opacity'],
    ['a style attribute', drawing('', 'style="fill: none"'), 'style'],
    ['an evenodd path', drawing('', 'fill-rule="evenodd"'), 'evenodd'],
    ['a path that takes fill-rule="evenodd" from the svg', drawing('fill-rule="evenodd"', ''), 'evenodd'],
    ['a comment', `${icon([])}<!-- <path d="M0 0h9v9z"/> -->`, 'comments'],
    ['an attribute in single quotes', icon(['M100 100h400v400h-400z']).replace(/"(M[^"]*)"/, "'$1'"), 'single quotes'],
    ['a path without a drawing', drawing('', '').replace(/ d="[^"]*"/, ''), 'no d attribute'],
  ])('%s is rejected', (_, svg, message) => {
    expect(() => parseIconSvg(svg)).toThrow(message);
  });

  test('a path with its own fill under <svg fill="none"> is drawn', () => {
    expect(parseIconSvg(drawing('fill="none"', 'fill="#333"')).paths).toHaveLength(1);
  });
});
