import { DMC_FLOSS } from './data/dmc-floss';

export interface ThreadColorInfo {
  hex: string;
  brand?: string;
  number?: string;
  name?: string;
  approximate?: boolean;
  blend?: { brand: string; number: string; strands: number }[];
  strands?: number;
}

export interface DmcColor {
  number: string;
  name: string;
  hex: string;
}

function hexToLab(hex: string): [number, number, number] {
  const raw = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => parseInt(raw.slice(i, i + 2), 16) / 255);
  const linear = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const x = (linear[0] * 0.4124564 + linear[1] * 0.3575761 + linear[2] * 0.1804375) / 0.95047;
  const y = linear[0] * 0.2126729 + linear[1] * 0.7151522 + linear[2] * 0.072175;
  const z = (linear[0] * 0.0193339 + linear[1] * 0.119192 + linear[2] * 0.9503041) / 1.08883;
  const f = (t: number) => (t > 0.008856451679 ? Math.cbrt(t) : 7.787037037 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

const DMC_LAB = DMC_FLOSS.map((color) => ({ color, lab: hexToLab(color.hex) }));
const MATCH_CACHE = new Map<string, DmcColor>();

/** Returns the nearest DMC floss shade by perceptual CIE Lab distance (approximate). */
export function matchDmcColor(hex: string): DmcColor {
  const key = hex.toUpperCase();
  const cached = MATCH_CACHE.get(key);
  if (cached) return cached;

  const [l, a, b] = hexToLab(key);
  let best = DMC_LAB[0];
  let bestDistance = Infinity;
  for (const candidate of DMC_LAB) {
    const dl = l - candidate.lab[0];
    const da = a - candidate.lab[1];
    const db = b - candidate.lab[2];
    const distance = dl * dl + da * da + db * db;
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  MATCH_CACHE.set(key, best.color);
  return best.color;
}

/** A display label for exact imported thread codes or an estimated DMC match. */
export function threadColorLabel(color: ThreadColorInfo): string {
  if (color.blend?.length) {
    if (color.blend.every((part) => part.brand === 'DMC')) {
      return `DMC ${color.blend.map((part) => part.number).join('+')}`;
    }
    return color.blend.map((part) => `${part.brand} ${part.number}`).join('+');
  }
  const info = color.number && color.brand
    ? { number: color.number, name: color.name, brand: color.brand, approximate: color.approximate }
    : { ...matchDmcColor(color.hex), brand: 'DMC', approximate: true };
  return `${info.approximate ? '≈ ' : ''}${info.brand} ${info.number}`;
}

export function threadStrandLabel(color: ThreadColorInfo): string {
  if (color.blend?.length) return color.blend.map((part) => part.strands).join('+');
  return String(color.strands ?? 2);
}
