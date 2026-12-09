// Движок конвертации картинки в схему вышивания (median cut + привязка к палитре)

import { matchDmcColor } from './dmc';

export interface ThreadBlendComponent {
  brand: string;
  number: string;
  strands: number;
  sourceBrand?: string;
  sourceNumber?: string;
  unmapped?: boolean;
}

export interface PaletteColor {
  hex: string;
  count: number;
  symbol: string;
  brand?: string;
  number?: string;
  name?: string;
  approximate?: boolean;
  blend?: ThreadBlendComponent[];
  strands?: number;
  sourceBrand?: string;
  sourceNumber?: string;
  conversionNote?: string;
  unmapped?: boolean;
}

export interface HalfStitch {
  x: number;
  y: number;
  color: number;
  strands: number;
}

export interface Backstitch {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: number; // индекс в colors
}

export interface Knot {
  x: number;
  y: number;
  color: number; // индекс в colors
  kind?: 'french-knot' | 'bead';
}

export interface SchemeData {
  width: number;
  height: number;
  colors: PaletteColor[];
  cells: Uint8Array; // индекс цвета палитры для каждой клетки (255 = пусто)
  filledTotal?: number; // клетки с вышивкой (у схем XSD есть пустые)
  halfStitches?: HalfStitch[];
  defaultFullStrands?: number;
  defaultHalfStrands?: number;
  backstitches: Backstitch[];
  knots: Knot[];
}

export const SYMBOLS = Array.from(
  '✕▲●◆■✚◉❖★♦✱▣✢⬟○△□☆♠♣♥♧♡♢※∞≋§¶@#$%&?!0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
);

type RGB = [number, number, number];

export function multiplierForColors(n: number): { mult: number; label: string } {
  if (n <= 20) return { mult: 1.0, label: 'до 20 цветов' };
  if (n <= 40) return { mult: 1.3, label: '21–40 цветов' };
  return { mult: 1.6, label: '41+ цветов' };
}

export async function imageToScheme(
  file: File,
  gridWidth: number,
  maxColors: number
): Promise<SchemeData> {
  const bmp = await createImageBitmap(file);
  const height = Math.max(1, Math.round((gridWidth * bmp.height) / bmp.width));
  const cv = document.createElement('canvas');
  cv.width = gridWidth;
  cv.height = height;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, gridWidth, height);
  bmp.close();

  const { data } = ctx.getImageData(0, 0, gridWidth, height);
  const pixels: RGB[] = [];
  for (let i = 0; i < data.length; i += 4) pixels.push([data[i], data[i + 1], data[i + 2]]);

  const palette = medianCut(pixels, maxColors);
  const cells = new Uint8Array(gridWidth * height);
  const counts = new Array<number>(palette.length).fill(0);
  pixels.forEach((p, i) => {
    const idx = nearestIndex(palette, p);
    cells[i] = idx;
    counts[idx]++;
  });

  // Удаляем цвета с нулевым счётчиком и переназначаем индексы в cells,
  // иначе после filter() индексы съезжают и схема красится не теми цветами.
  const remap = new Map<number, number>();
  const colors: PaletteColor[] = [];
  palette.forEach((rgb, i) => {
    if (counts[i] === 0) return;
    remap.set(i, colors.length);
    const hex = rgbToHex(rgb);
    const thread = matchDmcColor(hex);
    colors.push({
      hex,
      count: counts[i],
      symbol: SYMBOLS[colors.length % SYMBOLS.length],
      brand: 'DMC',
      number: thread.number,
      name: thread.name,
      approximate: true,
    });
  });
  for (let i = 0; i < cells.length; i++) {
    const ni = remap.get(cells[i]);
    cells[i] = ni === undefined ? 0 : ni;
  }

  return { width: gridWidth, height, colors, cells, backstitches: [], knots: [] };
}

function channelRange(box: RGB[], ch: 0 | 1 | 2): number {
  let min = 255, max = 0;
  for (const p of box) {
    if (p[ch] < min) min = p[ch];
    if (p[ch] > max) max = p[ch];
  }
  return max - min;
}

function widestChannel(box: RGB[]): 0 | 1 | 2 {
  const r = [channelRange(box, 0), channelRange(box, 1), channelRange(box, 2)];
  return (r[0] >= r[1] && r[0] >= r[2] ? 0 : r[1] >= r[2] ? 1 : 2) as 0 | 1 | 2;
}

function medianCut(pixels: RGB[], maxColors: number): RGB[] {
  let boxes: RGB[][] = [pixels];
  while (boxes.length < maxColors) {
    let best = -1;
    let bestRange = -1;
    boxes.forEach((box, i) => {
      const r = channelRange(box, widestChannel(box));
      if (box.length > 1 && r > bestRange) {
        bestRange = r;
        best = i;
      }
    });
    if (best === -1) break;
    const box = boxes.splice(best, 1)[0];
    const ch = widestChannel(box);
    box.sort((a, b) => a[ch] - b[ch]);
    const mid = box.length >> 1 || 1;
    boxes.push(box.slice(0, mid), box.slice(mid));
  }
  return boxes.map((box) => {
    const n = box.length;
    return [
      Math.round(box.reduce((s, p) => s + p[0], 0) / n),
      Math.round(box.reduce((s, p) => s + p[1], 0) / n),
      Math.round(box.reduce((s, p) => s + p[2], 0) / n),
    ] as RGB;
  });
}

function nearestIndex(palette: RGB[], p: RGB): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const c = palette[i];
    const d = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function rgbToHex([r, g, b]: RGB): string {
  const h = (v: number) => v.toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

// --- сериализация Uint8Array в base64 для localStorage ---

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// --- Демо-схема «Сердце» (порт из прототипа трекера) ---
// Позволяет сразу попробовать трекер без загрузки файла: крестики, бэкстич и узелки.

export function demoSchemeData(): SchemeData {
  const W = 60;
  const H = 44;
  const PAL = [
    { c: '#c92a2a', s: '●' },
    { c: '#f783ac', s: '▲' },
    { c: '#2f9e44', s: '■' },
    { c: '#f59f00', s: '✚' },
    { c: '#1c3d6e', s: '◆' },
  ];
  const cell = new Int8Array(W * H).fill(-1);
  const put = (x: number, y: number, c: number) => {
    if (x >= 0 && y >= 0 && x < W && y < H) cell[y * W + x] = c;
  };
  const heart = (u: number, v: number) =>
    Math.pow(u * u + v * v - 1, 3) - u * u * v * v * v <= 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const u = (x - W / 2 + 0.5) / 15;
      const v = -(y - 23 + 0.5) / 15;
      if (heart(u, v)) cell[y * W + x] = heart(u / 0.55, (v - 0.1) / 0.55) ? 1 : 0;
    }
  for (let i = 1; i < W - 1; i++)
    for (const y of [1, H - 2]) if ((i + y) % 2 === 0) put(i, y, 4);
  for (let j = 1; j < H - 1; j++)
    for (const x of [1, W - 2]) if ((j + x) % 2 === 0) put(x, j, 4);
  for (const [cx, cy] of [
    [8, 8],
    [51, 36],
  ] as const)
    for (let d = -2; d <= 2; d++) {
      put(cx + d, cy, 3);
      put(cx, cy + d, 3);
    }
  for (const [cx, cy] of [
    [51, 8],
    [8, 36],
  ] as const)
    for (let y = -3; y <= 3; y++)
      for (let x = -3; x <= 3; x++)
        if (Math.abs(x) + Math.abs(y) <= 3) put(cx + x, cy + y, 2);

  const bs: Backstitch[] = [];
  const seg = (x1: number, y1: number, x2: number, y2: number, n: number) => {
    const dx = Math.sign(x2 - x1);
    const dy = Math.sign(y2 - y1);
    const L = Math.abs(x2 - x1) + Math.abs(y2 - y1);
    for (let a = 0; a < L; a += n) {
      const b = Math.min(a + n, L);
      bs.push({ x1: x1 + dx * a, y1: y1 + dy * a, x2: x1 + dx * b, y2: y1 + dy * b, color: 4 });
    }
  };
  seg(3, 3, W - 3, 3, 6);
  seg(W - 3, 3, W - 3, H - 3, 6);
  seg(W - 3, H - 3, 3, H - 3, 6);
  seg(3, H - 3, 3, 3, 6);

  const kn: Knot[] = [
    [24, 16],
    [36, 16],
    [30, 27],
    [27, 22],
    [33, 22],
  ].map(([x, y]) => ({ x, y, color: 3 }));

  const cells = new Uint8Array(W * H);
  const counts = PAL.map(() => 0);
  for (let i = 0; i < W * H; i++) {
    if (cell[i] >= 0) {
      cells[i] = cell[i];
      counts[cell[i]]++;
    } else {
      cells[i] = 255;
    }
  }
  const colors: PaletteColor[] = PAL.map((p, i) => ({ hex: p.c, count: counts[i], symbol: p.s }));
  return { width: W, height: H, colors, cells, backstitches: bs, knots: kn };
}
