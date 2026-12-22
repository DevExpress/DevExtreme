export const UNITS_PER_EM = 1024;
export const ASCENT = 960;
export const DESCENT = -64;

export interface Version {
  major: number;
  minor: number;
}

export interface FontNames {
  family: string;
  copyright: string;
  manufacturer: string;
  description: string;
  vendorUrl: string;
  license: string;
  licenseUrl: string;
}

const uint16 = (value: number): Buffer => {
  const buffer = Buffer.alloc(2);

  buffer.writeUInt16BE(value);

  return buffer;
};

const uint32 = (value: number): Buffer => {
  const buffer = Buffer.alloc(4);

  buffer.writeUInt32BE(value);

  return buffer;
};

const pad4 = (data: Buffer): Buffer => (data.length % 4
  ? Buffer.concat([data, Buffer.alloc(4 - (data.length % 4))])
  : data);

const checksum = (data: Buffer): number => {
  const padded = pad4(data);
  let sum = 0;

  for (let offset = 0; offset < padded.length; offset += 4) {
    sum = (sum + padded.readUInt32BE(offset)) % 0x100000000;
  }

  return sum;
};

const encodeMacRoman = (text: string): Buffer => Buffer.from([...text].map((char) => {
  if (char === '©') {
    return 0xa9;
  }

  const code = char.charCodeAt(0);

  if (code > 0x7e) {
    throw new Error(`No Mac Roman mapping for ${JSON.stringify(char)} in ${JSON.stringify(text)}`);
  }

  return code;
}));

const encodeUtf16 = (text: string): Buffer => Buffer.from(text, 'utf16le').swap16();

const buildName = (names: FontNames, version: Version): Buffer => {
  const texts = new Map<number, string>([
    [0, names.copyright],
    [1, names.family],
    [2, 'Regular'],
    [3, names.family],
    [4, names.family],
    [5, `Version ${version.major}.${version.minor}`],
    [6, names.family],
    [8, names.manufacturer],
    [10, names.description],
    [11, names.vendorUrl],
    [13, names.license],
    [14, names.licenseUrl],
  ]);
  const records = [
    { platform: [1, 0, 0], encode: encodeMacRoman },
    { platform: [3, 1, 0x409], encode: encodeUtf16 },
  ].flatMap(({ platform, encode }) => [...texts].map(([nameId, text]) => ({
    header: [...platform, nameId], bytes: encode(text),
  })));
  let offset = 0;

  return Buffer.concat([
    uint16(0), uint16(records.length), uint16(6 + 12 * records.length),
    ...records.map(({ header, bytes }) => {
      const record = Buffer.concat([...header, bytes.length, offset].map(uint16));

      offset += bytes.length;

      return record;
    }),
    ...records.map(({ bytes }) => bytes),
  ]);
};

// The glyph of every character, from the format 12 subtable svg2ttf writes for all Unicode.
const readCharacterMap = (cmap: Buffer): [number, number][] => {
  const record = Array.from({ length: cmap.readUInt16BE(2) }, (_, index) => 4 + 8 * index)
    .find((offset) => cmap.readUInt16BE(offset) === 3 && cmap.readUInt16BE(offset + 2) === 10);
  const subtable = record === undefined ? undefined : cmap.subarray(cmap.readUInt32BE(record + 4));

  if (subtable?.readUInt16BE(0) !== 12) {
    throw new Error('svg2ttf wrote no format 12 cmap');
  }

  return Array.from({ length: subtable.readUInt32BE(12) }, (_, index) => 16 + 12 * index)
    .flatMap((group) => {
      const start = subtable.readUInt32BE(group);
      const count = subtable.readUInt32BE(group + 4) - start + 1;
      const glyph = subtable.readUInt32BE(group + 8);

      return Array.from(
        { length: count },
        (_, index): [number, number] => [start + index, glyph + index],
      );
    });
};

// One format 4 subtable for the Unicode and the Windows platforms. A segment covers a run of
// characters whose glyphs follow in the same order, so the icons take a few segments.
const buildCmap = (characters: [number, number][]): Buffer => {
  const segments: { start: number; end: number; delta: number }[] = [];

  [...characters].sort(([a], [b]) => a - b).forEach(([code, glyph]) => {
    if (code >= 0xffff) {
      throw new Error(`\\${code.toString(16)} is outside the Basic Multilingual Plane`);
    }

    const delta = (glyph - code + 0x10000) % 0x10000;
    const last = segments[segments.length - 1];

    if (last?.end === code - 1 && last.delta === delta) {
      last.end = code;
    } else {
      segments.push({ start: code, end: code, delta });
    }
  });
  segments.push({ start: 0xffff, end: 0xffff, delta: 1 });

  const entrySelector = Math.floor(Math.log2(segments.length));
  const searchRange = 2 * 2 ** entrySelector;
  const subtable = [
    4, 16 + 8 * segments.length, 0,
    2 * segments.length, searchRange, entrySelector, 2 * segments.length - searchRange,
    ...segments.map(({ end }) => end), 0,
    ...segments.map(({ start }) => start),
    ...segments.map(({ delta }) => delta),
    ...segments.map(() => 0),
  ].map(uint16);
  const subtableOffset = 4 + 2 * 8;

  return Buffer.concat([
    uint16(0), uint16(2),
    uint16(0), uint16(3), uint32(subtableOffset),
    uint16(3), uint16(1), uint32(subtableOffset),
    ...subtable,
  ]);
};

const readTables = (font: Buffer): Map<string, Buffer> => new Map(
  Array.from({ length: font.readUInt16BE(4) }, (_, index) => {
    const entry = 12 + 16 * index;
    const offset = font.readUInt32BE(entry + 8);

    return [
      font.toString('latin1', entry, entry + 4),
      Buffer.from(font.subarray(offset, offset + font.readUInt32BE(entry + 12))),
    ];
  }),
);

const assembleFont = (tables: Map<string, Buffer>): Buffer => {
  const tags = [...tables.keys()].sort();
  const entrySelector = Math.floor(Math.log2(tags.length));
  const searchRange = 16 * 2 ** entrySelector;
  let offset = 12 + 16 * tags.length;
  const directory = tags.map((tag) => {
    const data = tables.get(tag) ?? Buffer.alloc(0);
    const entry = Buffer.concat([
      Buffer.from(tag, 'latin1'), uint32(checksum(data)), uint32(offset), uint32(data.length),
    ]);

    offset += pad4(data).length;

    return entry;
  });
  const font = Buffer.concat([
    uint32(0x00010000), uint16(tags.length),
    uint16(searchRange), uint16(entrySelector), uint16(tags.length * 16 - searchRange),
    ...directory,
    ...tags.map((tag) => pad4(tables.get(tag) ?? Buffer.alloc(0))),
  ]);
  const headOffset = directory[tags.indexOf('head')].readUInt32BE(8);

  font.writeUInt32BE((0xb1b0afba - checksum(font) + 0x100000000) % 0x100000000, headOffset + 8);

  return font;
};

// svg2ttf writes neither the license records ILScan requires nor an empty vendor ID, and its
// line metrics differ from the IcoMoon fonts. These tables keep the fonts as they were.
// It also spends a cmap entry and a glyph name on every icon, leaves glyph 0 without the .notdef
// name and adds a ligature table with no ligatures: the fonts get a compact cmap and a post table
// without glyph names instead, as web fonts do.
export const patchTrueType = (font: Buffer, names: FontNames, version: Version): Buffer => {
  const tables = readTables(font);
  const head = tables.get('head');
  const os2 = tables.get('OS/2');
  const cmap = tables.get('cmap');
  const post = tables.get('post');

  if (!head || !os2 || !cmap || !post) {
    throw new Error('svg2ttf wrote no head, OS/2, cmap or post table');
  }

  head.writeUInt32BE(0, 8); // checkSumAdjustment, set by assembleFont
  os2.fill(0, 58, 62); // achVendID
  os2.writeUInt16BE(0x40, 62); // fsSelection: regular, without USE_TYPO_METRICS
  os2.writeInt16BE(-DESCENT, 72); // sTypoLineGap
  os2.writeUInt16BE(ASCENT, 74); // usWinAscent
  os2.writeUInt16BE(-DESCENT, 76); // usWinDescent
  tables.set('cmap', buildCmap(readCharacterMap(cmap)));
  tables.set('post', Buffer.concat([uint32(0x00030000), post.subarray(4, 32)]));
  tables.delete('GSUB');
  tables.set('gasp', Buffer.concat([1, 1, 0xffff, 0x000f].map(uint16)));
  tables.set('name', buildName(names, version));

  return assembleFont(tables);
};
