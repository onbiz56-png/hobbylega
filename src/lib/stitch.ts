// Движок конвертации картинки в схему вышивания (median cut + привязка к палитре)

export interface PaletteColor {
  hex: string;
  count: number;
  symbol: string;
}

export interface SchemeData {
  width: number;
  height: number;
  colors: PaletteColor[];
  cells: Uint8Array; // индекс цвета палитры для каждой клетки (255 = пусто)
  filledTotal?: number; // клетки с вышивкой (у схем XSD есть пустые)
}

export const SYMBOLS = '✕▲●◆■✚◉❖★♦✱▣✢⬟'.split('');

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

  const colors: PaletteColor[] = palette
    .map((rgb, i) => ({ hex: rgbToHex(rgb), count: counts[i], symbol: SYMBOLS[i % SYMBOLS.length] }))
    .filter((c) => c.count > 0);

  return { width: gridWidth, height, colors, cells };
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
