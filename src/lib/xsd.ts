// Парсер файлов XSD (Pattern Maker v4) — схем для вышивания крестиком.
// Формат бинарный и шифрованный; структура восстановлена реверс-инжинирингом
// (порт логики открытого парсера Embroiderly, GPL-3.0).

import { SYMBOLS } from './stitch';
import { convertJpCoatsBlend, convertJpCoatsNumber, isJpCoatsBrand } from './threadConverter';

export interface XsdSchemeColor {
  hex: string;
  symbol: string;
  count: number;
  brand?: string;
  number?: string;
  name?: string;
  approximate?: boolean;
  blend?: { brand: string; number: string; strands: number }[];
  strands?: number;
  sourceBrand?: string;
  sourceNumber?: string;
  conversionNote?: string;
  unmapped?: boolean;
}

// Преобразует распарсенный XSD во внутренний формат схемы приложения.
// Оставляет только реально используемые цвета, пустые клетки = 255.
// Цвета бэкстича/узелков тоже попадают в палитру, даже если в клетках не встречаются.
export function xsdToSchemeData(x: XsdScheme): {
  width: number;
  height: number;
  filledTotal: number;
  colors: XsdSchemeColor[];
  cells: Uint8Array;
  backstitches: { x1: number; y1: number; x2: number; y2: number; color: number }[];
  knots: { x: number; y: number; color: number; kind?: 'french-knot' | 'bead' }[];
  halfStitches: { x: number; y: number; color: number; strands: number }[];
  defaultFullStrands: number;
  defaultHalfStrands: number;
} {
  const remap = new Map<number, number>();
  const colors: XsdSchemeColor[] = [];
  const counts: number[] = [];
  let fallbackSymbol = 0;

  const ensureColor = (oldIdx: number): number => {
    let ni = remap.get(oldIdx);
    if (ni === undefined) {
      ni = colors.length;
      remap.set(oldIdx, ni);
      const src = x.colors[oldIdx];
      // Коды символов из XSD — это индексы в фирменном шрифте Pattern Maker,
      // которого нет на телефонах (рендерятся пустотой). Всегда ставим свои символы.
      // Pattern Maker often stores a glyph index from a private font; its raw
      // Unicode character can render as an unrelated punctuation mark here.
      // Assign a stable, printable symbol from our own chart palette instead.
      const symbol = SYMBOLS[fallbackSymbol++ % SYMBOLS.length];
      const isJpCoats = isJpCoatsBrand(src?.brand ?? '');
      const converted = isJpCoats && src?.number ? convertJpCoatsNumber(src.number) : null;
      const convertedBlend = src?.blend ? convertJpCoatsBlend(src.blend) : undefined;
      colors.push({
        hex: src?.hex ?? '#999999', symbol, count: 0,
        brand: converted && !converted.unmapped ? 'DMC' : src?.brand,
        number: converted && !converted.unmapped ? converted.number : src?.number,
        name: converted && !converted.unmapped ? (converted.number === 'Blanc' ? 'Blanc' : converted.number === 'Ecru' ? 'Ecru' : src?.name) : src?.name,
        blend: convertedBlend ?? src?.blend,
        strands: src?.strands,
        conversionNote: converted ? (converted.unmapped ? 'нет замены' : 'рекомендательный перевод') : convertedBlend?.some((part) => part.sourceBrand && !part.unmapped) ? 'рекомендательный перевод' : undefined,
        sourceBrand: converted ? src?.brand : undefined,
        sourceNumber: converted ? src?.number : undefined,
        unmapped: converted?.unmapped,
      });
      counts.push(0);
    }
    return ni;
  };

  const cells = new Uint8Array(x.cells.length);
  let filledTotal = 0;
  for (let i = 0; i < x.cells.length; i++) {
    const c = x.cells[i];
    if (c === 255) {
      cells[i] = 255;
      continue;
    }
    const ni = ensureColor(c);
    counts[ni]++;
    cells[i] = ni;
  }
  colors.forEach((col, i) => (col.count = counts[i]));
  filledTotal = cells.reduce((sum, color) => sum + (color === 255 ? 0 : 1), 0);
  const halfStitches = (x.halfStitches ?? []).filter((stitch) => stitch.color >= 0 && stitch.color < x.colors.length).map((stitch) => {
    const color = ensureColor(stitch.color);
    colors[color].count++;
    return { ...stitch, color };
  });

  const backstitches = (x.backstitches ?? [])
    .filter((b) => b.color >= 0 && b.color < x.colors.length)
    .map((b) => ({ x1: b.x1, y1: b.y1, x2: b.x2, y2: b.y2, color: ensureColor(b.color) }));
  const knots = (x.knots ?? [])
    .filter((k) => k.color >= 0 && k.color < x.colors.length)
    .map((k) => ({ x: k.x, y: k.y, color: ensureColor(k.color), kind: k.kind }));

  return { width: x.width, height: x.height, filledTotal, colors, cells, backstitches, knots, halfStitches, defaultFullStrands: x.defaultFullStrands, defaultHalfStrands: x.defaultHalfStrands };
}

export interface XsdColor {
  brand: string;
  number: string;
  name: string;
  hex: string;
  symbol: string | null; // символ из схемы (код из шрифта Pattern Maker)
  blend?: { brand: string; number: string; strands: number }[];
  strands?: number;
}

export interface XsdBackstitch {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: number; // индекс в colors (исходная палитра XSD)
}

export interface XsdKnot {
  x: number;
  y: number;
  color: number; // индекс в colors (исходная палитра XSD)
  kind?: 'french-knot' | 'bead';
}

export interface XsdScheme {
  title: string;
  author: string;
  width: number;
  height: number;
  colors: XsdColor[];
  cells: Uint8Array; // width*height, 255 = пустая клетка
  backstitches: XsdBackstitch[];
  knots: XsdKnot[];
  halfStitches: { x: number; y: number; color: number; strands: number }[];
  defaultFullStrands: number;
  defaultHalfStrands: number;
  stats: { full: number; partial: number; knots: number; backstitches: number };
}

// Таблица брендов ниток Pattern Maker (id → название)
const BRANDS: Record<number, string> = {
  0: 'DMC', 1: 'Anchor', 2: 'Madeira', 3: 'J&P Coats', 4: 'Caron Collection',
  6: 'Robison-Anton Rayon', 7: 'Sulky Rayon', 8: 'Brother, Satin', 9: 'Mayflower',
  10: 'Janome', 11: 'Riolis Wool', 12: 'DMC Machine Embroidery', 13: 'Mettler Silky Sheen',
  14: 'Mettler Poly Sheen', 15: 'Mettler Embroidery', 16: 'Madeira Poly Neon',
  17: 'Madeira Rayon', 18: 'Kreinik Blending Filament', 19: 'Kreinik Braid, Very Fine (#4)',
  20: 'Kreinik Cord', 21: 'Kreinik Cable', 22: 'Eterna Silk MiniTwist',
  23: 'Weeks Dye Works', 24: 'The Gentle Art, Sampler Threads', 25: 'Caron Collection, Wildflowers, HD',
  26: 'Caron Collection, Wildflowers, Solid', 27: 'Caron Collection, Impressions, HD',
  28: 'Caron Collection, Impressions, Solid', 29: 'Caron Collection, Watercolours',
  30: 'Caron Collection, Waterlilies', 31: 'Au Ver A Soie, Soie d\'Alger',
  32: 'Needle Necessities, Empress Silk', 43: 'The Gentle Art, Simply Shaker',
  44: 'Ginnie Thompson Flower Thread', 45: 'Kreinik Braid, Fine (#8)',
  49: 'Kreinik Ribbon, 1/8"', 55: 'Kreinik Silk Mori', 63: 'DMC Rayon',
  64: 'Caron Collection, Antica', 65: 'Caron Collection, Rachel', 66: 'ARC Polyester',
  67: 'ARC Rayon', 70: 'Danish Flower Thread', 71: 'Marathon Metallic', 72: 'Marathon Polyester',
  73: 'Marathon Rayon', 74: 'FUFU Rayon', 75: 'FUFU Polyester', 76: 'Kingstar Polyester (5K)',
  77: 'Kingstar Polyester (1K)', 78: 'Kingstar Metallic', 79: 'Olde Willow Stitchery',
  80: 'Brother, Country', 81: 'Rainbow Gallery, Splendor', 82: 'PixelHobby',
  83: 'Needlepoint Silk', 84: 'Painters Threads, Ribbon Floss Shimmer', 85: 'Coats Puppets',
  86: 'DMC Tapestry Wool', 87: 'Thread Gatherer Silk\'n Colors', 88: 'Crescent Colours',
  89: 'Anchor Marlitt', 90: 'Dinky Dyes Cotton', 91: 'Dinky Dies Silk', 92: 'Gamma',
  93: 'Gamma Nitka', 94: 'Rainbow Gallery, Encore', 95: 'Rainbow Gallery, Elegance',
  96: 'Durak Durafix', 100: 'Isafil', 101: 'Isalon', 102: 'Gutermann Cotton',
  103: 'Appleton Crewel Wool', 104: 'Appleton Tapestry Wool', 105: 'Paternayan Crewel',
  106: 'DMC Perle Cotton', 107: 'DMC Medici', 108: 'Finca Mouline', 109: 'Finca Perle Cotton',
  110: 'DMC Colour Variation', 111: 'DMC Light Effects', 112: 'DMC Cebelia Crochet',
  113: 'DMC Linen', 114: 'Stranded by the Sea', 115: 'Needlepaints', 116: 'Olympus',
  117: 'Paternayan Persian', 119: 'Carrie\'s Threads', 120: 'DMC Colbert',
  123: 'Sullivans', 124: 'Lecien Cosmo', 125: 'Lecien Seasons', 136: 'Rainbow Gallery',
  138: 'Balerina Mouline', 139: 'NCT Mouline', 140: 'NCT Norma', 141: 'Gamma Metallic',
  142: 'Ariadna Mouline', 143: 'PNK Kirova', 149: 'Dimensions', 150: 'DMC Cross',
  200: 'Mill Hill Glass Seed Bead', 201: 'Mill Hill Antique Glass Seed Bead',
  202: 'Mill Hill Petite Glass Seed Bead', 203: 'Mill Hill Frosted Glass Seed Bead',
  204: 'Mill Hill Crayon Seed Bead', 205: 'Mill Hill Pebble Glass Bead',
  206: 'Mill Hill Magnifica Glass Bead', 207: 'Preciosa Bead', 252: 'Blend',
  251: 'Generic Color',
};

const VALID_SIGNATURE = 0x0510;
const COLOR_NUMBER_LENGTH = 10;
const COLOR_NAME_LENGTH = 40;
const BLEND_COLORS_NUMBER = 4;
const PATTERN_NAME_LENGTH = 40;
const AUTHOR_NAME_LENGTH = 40;
const COMPANY_NAME_LENGTH = 40;
const COPYRIGHT_LENGTH = 200;
const PATTERN_NOTES_LENGTH = 2048;
const FABRIC_COLOR_NAME_LENGTH = 40;
const FABRIC_KIND_NAME_LENGTH = 40;
const FONT_NAME_LENGTH = 32;
const FORMAT_LENGTH = 240; // максимальный размер палитры
const STITCH_TYPES_NUMBER = 9;

class Reader {
  pos = 0;
  private buf: Uint8Array;
  constructor(buf: Uint8Array) {
    this.buf = buf;
  }
  private dv() {
    return new DataView(this.buf.buffer, this.buf.byteOffset);
  }
  u8(): number {
    return this.buf[this.pos++];
  }
  u16(): number {
    const v = this.dv().getUint16(this.pos, true);
    this.pos += 2;
    return v;
  }
  i32(): number {
    const v = this.dv().getInt32(this.pos, true);
    this.pos += 4;
    return v;
  }
  u32(): number {
    const v = this.dv().getUint32(this.pos, true);
    this.pos += 4;
    return v;
  }
  skip(n: number): void {
    this.pos += n;
  }
  bytes(n: number): Uint8Array {
    const b = this.buf.subarray(this.pos, this.pos + n);
    this.pos += n;
    return b;
  }
  // C-строка: читается length+1 байт (с нулевым терминатором), UTF-8 или CP1251
  cstring(length: number): string {
    const raw = this.bytes(length + 1);
    let end = raw.indexOf(0);
    if (end < 0) end = raw.length;
    const data = raw.subarray(0, end);
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(data);
    } catch {
      return new TextDecoder('windows-1251').decode(data);
    }
  }
  hexColor(): string {
    const b = this.bytes(3);
    const h = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
    return `#${h(b[0])}${h(b[1])}${h(b[2])}`;
  }
}

function rotl32(x: number, n: number): number {
  if (n === 0) return x;
  return ((x << n) | (x >>> (32 - n))) | 0;
}

export function parseXsd(buffer: ArrayBuffer): XsdScheme {
  const r = new Reader(new Uint8Array(buffer));

  // --- Заголовок ---
  if (r.u16() !== VALID_SIGNATURE) throw new Error('Это не схема Pattern Maker v4 (XSD)');
  r.skip(4);
  r.skip(8); // версия Pattern Maker (4×u16)
  r.skip(727); // неизвестные данные

  const width = r.u16();
  const height = r.u16();
  const totalCells = width * height;
  const smallStitchesCount = r.u32();
  const jointsCount = r.u16();
  r.skip(4); // fabric count (spi.x), spi.y
  r.skip(6);

  // --- Палитра ---
  const paletteSize = r.u16();
  const palette: XsdColor[] = [];
  for (let i = 0; i < paletteSize; i++) palette.push(readPaletteItem(r));
  r.skip(paletteSize * 2); // позиции элементов палитры
  // заметки (9 видов стежков на каждый цвет)
  for (let i = 0; i < paletteSize; i++) {
    for (let t = 0; t < STITCH_TYPES_NUMBER; t++) {
      const len = r.u16();
      r.skip(len);
    }
  }
  // составы ниток (8×u16 на цвет)
  for (let i = 0; i < paletteSize; i++) r.skip(16);

  // --- Форматы отображения ---
  readSymbolFormats(r, paletteSize);
  readLineFormats(r, paletteSize); // backstitch
  r.skip(FORMAT_LENGTH * 4);
  readLineFormats(r, paletteSize); // special
  readLineFormats(r, paletteSize); // straight
  readNodeFormats(r, paletteSize); // french knot
  readNodeFormats(r, paletteSize); // bead
  readFontFormats(r, paletteSize);

  // --- Символы ---
  const symbols: (string | null)[] = [];
  for (let i = 0; i < paletteSize; i++) {
    const full = r.u16();
    r.skip(10); // petite, half, quarter, french_knot, bead
    symbols.push(full === 0xffff ? null : String.fromCharCode(full));
  }
  for (let i = 0; i < paletteSize; i++) {
    palette[i].symbol = symbols[i];
  }

  // --- Настройки схемы и печати ---
  r.skip(FONT_NAME_LENGTH + 1); // шрифт стежков по умолчанию
  r.skip(20);
  r.skip(FONT_NAME_LENGTH + 1); // шрифт печати
  r.skip(6); // size, weight, italic
  r.skip(10);
  r.skip(4); // view, zoom
  r.skip(8); // 4 флага показа
  r.skip(4);
  r.skip(2); // gaps
  r.skip(119 + 1); // header
  r.skip(119 + 1); // footer
  r.skip(12); // поля страницы
  r.skip(6); // номера страниц и т.п.
  r.skip(2);

  // --- Сетка ---
  r.skip(2); // major lines interval
  r.skip(2);
  for (let i = 0; i < 4; i++) r.skip(10); // стили линий сетки
  r.skip(12);

  // --- Ткань ---
  r.skip(FABRIC_COLOR_NAME_LENGTH + 1);
  r.skip(3); // цвет ткани
  r.skip(65);

  // --- Информация о схеме ---
  const title = r.cstring(PATTERN_NAME_LENGTH);
  const author = r.cstring(AUTHOR_NAME_LENGTH);
  r.skip(COMPANY_NAME_LENGTH + 1);
  r.skip(COPYRIGHT_LENGTH + 1);
  r.skip(PATTERN_NOTES_LENGTH + 1);
  r.skip(6);
  r.skip(FABRIC_KIND_NAME_LENGTH + 1); // тип ткани
  r.skip(206);

  // --- Настройки стежков и символов ---
  const defaultStrandCounts = Array.from({ length: 7 }, () => r.u16()); // full, petite, half, quarter, three-quarter, back, special
  r.skip(26); // display thickness (13×u16)
  r.skip(2); // outlined
  r.skip(2); // use outline color
  r.skip(2); // color percentage
  r.skip(4); // цвет обводки (указан или нет — 4 байта)
  r.skip(2); // thickness
  r.skip(32); // symbol settings

  // --- Библиотека и экспорт ---
  r.skip(16412);
  r.skip(512);

  // --- Сетка стежков (зашифрована) ---
  palette.forEach((color) => { if (!color.blend?.length) color.strands = Math.max(1, defaultStrandCounts[0] || 2); });

  const stitchesData = readStitchesData(r, totalCells);
  const smallBuffers: Uint8Array[] = [];
  for (let i = 0; i < smallStitchesCount; i++) smallBuffers.push(r.bytes(10));

  // --- Раскладка по клеткам ---
  const cells = new Uint8Array(totalCells).fill(255);
  const halfStitches: { x: number; y: number; color: number; strands: number }[] = [];
  let full = 0;
  let partial = 0;
  for (let i = 0; i < totalCells; i++) {
    const v = stitchesData[i];
    const b3 = (v >>> 24) & 0xff;
    if (b3 === 15) continue; // пустая клетка
    const b = new Uint8Array(4);
    new DataView(b.buffer).setInt32(0, v, true);
    if (b3 === 0) {
      cells[i] = b[2];
      full++;
      continue;
    }
    // мелкие стежки: petite (байт 1) и half/quarter (байт 0)
    const position = (v >> 16) & 0x7fff;
    const sb = position < smallBuffers.length ? smallBuffers[position] : null;
    if (!sb) continue;
    // Pattern Maker stores the two slash-oriented half-stitch slots in bits 0/1
    // of the partial-stitch record; keep each component with its own palette index.
    for (const [bit, palIdx] of [[1, 2], [2, 3]] as const) {
      if (sb[0] & bit) {
        const color = sb[palIdx];
        if (color < paletteSize) {
          partial++;
          const blendStrands = palette[color]?.blend?.reduce((sum, component) => sum + component.strands, 0);
          halfStitches.push({ x: i % width, y: Math.floor(i / width), color, strands: Math.max(1, blendStrands || defaultStrandCounts[2] || 2) });
        }
      }
    }

  }

  // --- Специальные стежки (модели) — пропускаем, но читаем, чтобы дойти до узлов ---
  skipSpecialStitchModels(r);

  // --- Узлы: французские узелки, бэкстич ---
  const joints = readJoints(r, jointsCount, paletteSize);
  const { backstitches, knots } = normalizeJoints(joints, width, height);

  return {
    title: title || 'Схема XSD',
    author,
    width,
    height,
    colors: palette,
    cells,
    backstitches,
    knots,
    halfStitches,
    defaultFullStrands: Math.max(1, defaultStrandCounts[0] || 2),
    defaultHalfStrands: Math.max(1, defaultStrandCounts[2] || 2),
    stats: { full, partial, knots: knots.length, backstitches: backstitches.length },
  };
}

function readPaletteItem(r: Reader): XsdColor {
  r.skip(2);
  const brandId = r.u8();
  const brand = BRANDS[brandId] ?? 'Unknown';
  const number = r.cstring(COLOR_NUMBER_LENGTH);
  const name = r.cstring(COLOR_NAME_LENGTH);
  const hex = r.hexColor();
  r.skip(1);
  // Компоненты смешанной нити: бренд + номер для каждого цвета.
  const blendsCount = Math.min(r.u16(), BLEND_COLORS_NUMBER);
  const blend: { brand: string; number: string; strands: number }[] = [];
  for (let i = 0; i < blendsCount; i++) {
    const componentBrandId = r.u8();
    const componentNumber = r.cstring(COLOR_NUMBER_LENGTH);
    blend.push({
      brand: BRANDS[componentBrandId] ?? 'Unknown',
      number: componentNumber,
      strands: 0,
    });
  }
  r.skip((BLEND_COLORS_NUMBER - blendsCount) * 12);
  for (let i = 0; i < blendsCount; i++) blend[i].strands = r.u8();
  r.skip(BLEND_COLORS_NUMBER - blendsCount);
  const isBead = r.u32() === 1;
  if (isBead) r.skip(4);
  else r.skip(4);
  r.skip(2);
  return {
    brand,
    number,
    name,
    hex,
    symbol: null,
    blend: blend.length ? blend : undefined,
    strands: blend.length ? undefined : 2,
  };
}

function readSymbolFormats(r: Reader, paletteSize: number): void {
  for (let i = 0; i < paletteSize; i++) {
    r.skip(2); // use_alt_bg_color
    r.skip(3); // bg color
    r.skip(1);
    r.skip(3); // fg color
    r.skip(1);
  }
  r.skip((FORMAT_LENGTH - paletteSize) * 10);
}

function readLineFormats(r: Reader, paletteSize: number): void {
  for (let i = 0; i < paletteSize; i++) {
    r.skip(2); // use_alt_color
    r.skip(3); // color
    r.skip(1);
    r.skip(4); // style, thickness
  }
  r.skip((FORMAT_LENGTH - paletteSize) * 10);
}

function readNodeFormats(r: Reader, paletteSize: number): void {
  for (let i = 0; i < paletteSize; i++) r.skip(10);
  r.skip((FORMAT_LENGTH - paletteSize) * 10);
}

function readFontFormats(r: Reader, paletteSize: number): void {
  for (let i = 0; i < paletteSize; i++) {
    r.skip(FONT_NAME_LENGTH + 1); // font name
    r.skip(2);
    r.skip(2); // bold
    r.skip(1); // italic
    r.skip(11);
    r.skip(2); // stitch size
    r.skip(2); // small stitch size
  }
  r.skip((FORMAT_LENGTH - paletteSize) * 53);
}

function readStitchesData(r: Reader, totalCells: number): Int32Array {
  const rn = [r.i32(), r.i32(), r.i32(), r.i32()];

  // Ключ дешифрования (точный порт Rust-логики)
  const val1 = (rn[1] >>> 8) & 0xff;
  const val2 = rn[0] << 8;
  const val3 = (val2 | val1) << 8;
  const val4 = (rn[2] >>> 16) & 0xff;
  const val5 = (val4 | val3) << 8;
  const val6 = rn[3] & 0xff;
  let decodingKey = (val6 | val5) | 0;

  const decodingNumbers: number[] = [];
  for (let i = 0; i < 16; i++) {
    decodingNumbers[i] = (rn[i >> 2] >>> (i % 4)) % 32;
  }

  const out = new Int32Array(totalCells);
  let stitchIndex = 0;
  let decodingNumberIndex = 0;

  while (stitchIndex < totalCells) {
    const blockLength = r.u32();
    if (blockLength === 0) continue;

    const decoded: number[] = [];
    for (let j = 0; j < blockLength; j++) {
      const v = (r.i32() ^ decodingKey ^ rn[0]) | 0;
      decoded.push(v);
      decodingKey = rotl32(decodingKey, decodingNumbers[decodingNumberIndex]);
      rn[0] = (rn[0] + rn[1]) | 0;
      decodingNumberIndex = (decodingNumberIndex + 1) % 16;
    }

    // RLE-распаковка
    let i = 0;
    while (i < blockLength) {
      let copyCount = 1;
      const elem = decoded[i];
      // RLE-заголовок: бит 30 установлен, а бит 31 очищен.
      // Ссылки на маленькие стежки с номером >= 16384 тоже ставят бит 30 (часть 15-битного
      // номера буфера), поэтому по одному биту 30 их не отличить — PM 4.4 ставит им бит 31.
      if ((elem & 0xc0000000) === 0x40000000) {
        copyCount = (elem & 0x3fffffff) >> 16;
        i++;
      }
      while (copyCount > 0 && stitchIndex < totalCells) {
        out[stitchIndex++] = decoded[i];
        copyCount--;
      }
      i++;
    }
  }

  return out;
}

function skipSpecialStitchModels(r: Reader): void {
  r.skip(2);
  const modelsCount = r.u16();
  for (let m = 0; m < modelsCount; m++) {
    if (r.u16() !== 4) continue;
    r.skip(2);
    const kind = new TextDecoder('ascii').decode(r.bytes(4));
    if (kind !== 'sps1') continue;
    r.skip(256 * 2);
    r.skip(2);
    for (let i = 0; i < 3; i++) {
      if (i === 0) r.skip(10);
      else r.skip(10);
      if (r.u16() !== VALID_SIGNATURE) break;
      const jointsCount = r.u16();
      if (jointsCount === 0) continue;
      readJoints(r, jointsCount, 240);
    }
  }
}

function readJoints(
  r: Reader,
  jointsCount: number,
  paletteSize: number
): { knots: XsdKnot[]; backstitches: XsdBackstitch[] } {
  const knots: XsdKnot[] = [];
  const backstitches: XsdBackstitch[] = [];
  const readPal = (): number => {
    const v = r.u16(); // palindex + reserved (младший байт — индекс)
    return v < paletteSize ? v : v & 0xff;
  };
  for (let j = 0; j < jointsCount; j++) {
    const kind = r.u16();
    switch (kind) {
      case 1: { // french knot
        r.skip(2);
        const x = r.u16();
        const y = r.u16();
        r.skip(4);
        const color = readPal();
        knots.push({ x, y, color, kind: 'french-knot' });
        break;
      }
      case 2: // back
      case 5: { // straight
        r.skip(2);
        const x1 = r.u16();
        const y1 = r.u16();
        const x2 = r.u16();
        const y2 = r.u16();
        const color = readPal();
        backstitches.push({ x1, y1, x2, y2, color });
        break;
      }
      case 3: { // curve: полилиния → несколько сегментов бэкстича
        const color = r.u8(); // младший байт заголовка — индекс цвета
        r.skip(2);
        const pointsCount = r.u16();
        const pts: [number, number][] = [];
        for (let p = 0; p < pointsCount; p++) pts.push([r.u16(), r.u16()]);
        for (let p = 0; p + 1 < pts.length; p++) {
          backstitches.push({
            x1: pts[p][0],
            y1: pts[p][1],
            x2: pts[p + 1][0],
            y2: pts[p + 1][1],
            color,
          });
        }
        break;
      }
      case 4: // special
        r.skip(23);
        break;
      case 6: { // bead
        r.skip(2);
        const x = r.u16();
        const y = r.u16();
        const color = readPal();
        r.skip(2); // rotation
        knots.push({ x, y, color, kind: 'bead' });
        break;
      }
      default:
        throw new Error(`Неизвестный тип узла в XSD: ${kind}`);
    }
  }
  return { knots, backstitches };
}

// Координаты узлов в XSD хранятся в целых единицах сетки, но разные версии
// Pattern Maker умножают их на 2/4/8/16. Определяем масштаб по максимуму
// координат и приводим к клеткам схемы.
function normalizeJoints(
  joints: { knots: XsdKnot[]; backstitches: XsdBackstitch[] },
  width: number,
  height: number
): { knots: XsdKnot[]; backstitches: XsdBackstitch[] } {
  let max = 0;
  for (const k of joints.knots) max = Math.max(max, k.x, k.y);
  for (const b of joints.backstitches) max = Math.max(max, b.x1, b.y1, b.x2, b.y2);
  const limit = Math.max(width, height) + 1;
  let scale = 1;
  while (max / scale > limit && scale < 64) scale *= 2;
  if (scale === 1) return joints;
  const div = (v: number) => Math.round(v / scale);
  return {
    knots: joints.knots.map((k) => ({ x: div(k.x), y: div(k.y), color: k.color, kind: k.kind })),
    backstitches: joints.backstitches.map((b) => ({
      x1: div(b.x1),
      y1: div(b.y1),
      x2: div(b.x2),
      y2: div(b.y2),
      color: b.color,
    })),
  };
}
