import { useCallback, useState } from 'react';
import { base64ToBytes, bytesToBase64 } from './stitch';
import type { PaletteColor } from './stitch';

// ---------- Типы ----------

export interface UserProfile {
  name: string;
  joinedAt: number;
  photo?: string;
  telegram?: boolean;
}

export interface Scheme {
  id: string;
  name: string;
  width: number;
  height: number;
  colors: PaletteColor[];
  cells: string; // base64 Uint8Array — индексы палитры
  stitched: string; // base64 битовый массив: 1 = крестик вышит
  createdAt: number;
  filledTotal?: number; // клетки с вышивкой (у XSD есть пустые клетки)
}

// Общее количество крестиков работы (для схем из картинок = все клетки)
export function schemeTotal(s: Scheme): number {
  return s.filledTotal ?? s.width * s.height;
}

export interface TournamentState {
  joinedSchemeId: string | null;
  joinedAt: number | null;
}

// ---------- Хук локального хранилища (демо-режим) ----------

export function usePersistent<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  const set = useCallback(
    (v: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const next = typeof v === 'function' ? (v as (p: T) => T)(prev) : v;
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          // хранилище переполнено — молча пропускаем в демо
        }
        return next;
      });
    },
    [key]
  );
  return [value, set] as const;
}

// ---------- Битовые операции ----------

export function stitchedArray(scheme: Scheme): Uint8Array {
  const bytes = base64ToBytes(scheme.stitched);
  const total = scheme.width * scheme.height;
  return bytes.length * 8 >= total ? bytes : new Uint8Array(Math.ceil(total / 8));
}

export function cellsArray(scheme: Scheme): Uint8Array {
  return base64ToBytes(scheme.cells);
}

export function getBit(arr: Uint8Array, i: number): number {
  return (arr[i >> 3] >> (i & 7)) & 1;
}

export function setBit(arr: Uint8Array, i: number, v: boolean) {
  if (v) arr[i >> 3] |= 1 << (i & 7);
  else arr[i >> 3] &= ~(1 << (i & 7));
}

export function countStitched(scheme: Scheme): number {
  const arr = stitchedArray(scheme);
  let n = 0;
  const total = scheme.width * scheme.height;
  for (let i = 0; i < total; i++) if (getBit(arr, i)) n++;
  return n;
}

export function emptyStitched(scheme: Scheme): Uint8Array {
  return new Uint8Array(Math.ceil((scheme.width * scheme.height) / 8));
}

export { bytesToBase64 };

// ---------- Уровни карточки автора ----------

export interface LevelInfo {
  name: string;
  range: string;
  nextAt: number | null; // порог следующего уровня, null = максимум
  progress: number; // 0..1
  icon: string;
}

export function levelInfo(totalStitches: number): LevelInfo {
  if (totalStitches < 3000)
    return {
      name: 'Новичок',
      range: '0–3 000',
      nextAt: 3000,
      progress: totalStitches / 3000,
      icon: '🌱',
    };
  if (totalStitches < 15000)
    return {
      name: 'Мастер',
      range: '3 000–15 000',
      nextAt: 15000,
      progress: (totalStitches - 3000) / 12000,
      icon: '⚜️',
    };
  return { name: 'Легенда', range: '15 000+', nextAt: null, progress: 1, icon: '👑' };
}

export function makeId(): string {
  return Math.random().toString(36).slice(2, 10);
}
