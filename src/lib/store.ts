import { useCallback, useState } from 'react';
import { base64ToBytes, bytesToBase64 } from './stitch';
import type { Backstitch, Knot, PaletteColor } from './stitch';

// ---------- Типы ----------

export interface UserProfile {
  name: string;
  joinedAt: number;
  photo?: string;
  telegram?: boolean;
}

export interface DailyProgress {
  date: string; // локальная дата YYYY-MM-DD
  crosses: number;
  backstitches: number;
  frenchKnots: number;
  beads: number;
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
  // Бэкстич и узелки (опционально для совместимости со старыми схемами)
  backstitches?: Backstitch[];
  knots?: Knot[];
  backDone?: string; // base64 битовый массив: 1 = сегмент бэкстича вышит
  knotDone?: string; // base64 битовый массив: 1 = узелок вышит
  dailyProgress?: DailyProgress[]; // положительные отметки по дням
}

// Прогресс вышивания схемы (крестики + бэкстич + узелки)
export interface SchemeProgress {
  stitched: string;
  backDone: string;
  knotDone: string;
}

// Общее количество крестиков работы (для схем из картинок = все клетки)
export function schemeTotal(s: Scheme): number {
  return s.filledTotal ?? s.width * s.height;
}

export interface TournamentState {
  joinedSchemeId: string | null;
  joinedAt: number | null;
}

export type HeroId = 'vyuna' | 'zlata' | 'yaroslava';
export type HeroStage = 1 | 2 | 3;

export interface HeroSelection {
  heroId: HeroId;
  stage: HeroStage;
}

export const defaultHeroSelection: HeroSelection = { heroId: 'vyuna', stage: 2 };

export interface CelebrationReward {
  id: string;
  text: string;
  icon?: string;
}

export interface HeroCelebrationPreview {
  title?: string;
  subtitle?: string;
  heroName: string;
  heroTitle: string;
  heroImage: string;
  transitionLabel?: string;
  stars?: number;
  rewards: CelebrationReward[];
}

// Preview payloads make the celebration flow testable until rewards are backed by a server inventory.
export const celebrationPreviews: Record<'stage' | 'workshop', HeroCelebrationPreview> = {
  stage: {
    heroName: 'Вьюна',
    heroTitle: 'Мастерица II',
    heroImage: '/heroes/vyuna-full.jpg',
    transitionLabel: 'I → II',
    stars: 5,
    rewards: [
      { id: 'stand', text: 'Настольный станок открыт', icon: '/icons/stand.png' },
      { id: 'league-bonus', text: 'Бонус к Очкам Лиги: +0.05%' },
      { id: 'craft-market', text: 'Доступна продажа изделий' },
    ],
  },
  workshop: {
    title: 'ПОЗДРАВЛЯЕМ!',
    subtitle: 'Новая мастерская готова',
    heroName: 'Вьюна',
    heroTitle: 'Мастерица II',
    heroImage: '/heroes/vyuna-full.jpg',
    stars: 5,
    rewards: [
      { id: 'workshop', text: 'Настольный станок собран', icon: '/icons/stand.png' },
      { id: 'league-bonus', text: 'Бонус к Очкам Лиги: +0.05%' },
      { id: 'craft-market', text: 'Мастерская готова к работе' },
    ],
  },
};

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

export function schemeBackstitches(s: Scheme): Backstitch[] {
  return s.backstitches ?? [];
}

export function schemeKnots(s: Scheme): Knot[] {
  return s.knots ?? [];
}

export function backDoneArray(s: Scheme): Uint8Array {
  const n = schemeBackstitches(s).length;
  const bytes = s.backDone ? base64ToBytes(s.backDone) : new Uint8Array(0);
  return bytes.length * 8 >= n ? bytes : new Uint8Array(Math.ceil(n / 8));
}

export function knotDoneArray(s: Scheme): Uint8Array {
  const n = schemeKnots(s).length;
  const bytes = s.knotDone ? base64ToBytes(s.knotDone) : new Uint8Array(0);
  return bytes.length * 8 >= n ? bytes : new Uint8Array(Math.ceil(n / 8));
}

export function countBackDone(s: Scheme): number {
  const arr = backDoneArray(s);
  let n = 0;
  for (let i = 0; i < schemeBackstitches(s).length; i++) if (getBit(arr, i)) n++;
  return n;
}

export function countKnotDone(s: Scheme): number {
  const arr = knotDoneArray(s);
  let n = 0;
  for (let i = 0; i < schemeKnots(s).length; i++) if (getBit(arr, i)) n++;
  return n;
}

export function knotsOfKind(s: Scheme, kind: 'french-knot' | 'bead'): Knot[] {
  return schemeKnots(s).filter((k) => (k.kind ?? 'french-knot') === kind);
}

export function countKnotsDoneOfKind(s: Scheme, kind: 'french-knot' | 'bead'): number {
  const arr = knotDoneArray(s);
  let n = 0;
  schemeKnots(s).forEach((k, i) => {
    if ((k.kind ?? 'french-knot') === kind && getBit(arr, i)) n++;
  });
  return n;
}

export function formatSchemeDate(timestamp: number): string {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return 'дата не указана';
  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(timestamp));
}

export function schemeStitchScore(s: Scheme): number {
  // One backstitch segment contributes half of a cross stitch to the score.
  return countStitched(s) + countBackDone(s) * 0.5 + countKnotDone(s);
}

export function schemeWorkTotal(s: Scheme): number {
  return schemeTotal(s) + schemeBackstitches(s).length * 0.5 + schemeKnots(s).length;
}

export function schemeWorkDone(s: Scheme): number {
  return schemeStitchScore(s);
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
