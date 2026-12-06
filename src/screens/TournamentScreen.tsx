import { useEffect, useMemo, useState } from 'react';
import {
  countBackDone,
  countKnotDone,
  schemeBackstitches,
  schemeKnots,
  schemeStitchScore,
  schemeWorkTotal,
} from '@/lib/store';
import type { Scheme, TournamentState } from '@/lib/store';
import { multiplierForColors } from '@/lib/stitch';

interface Props {
  schemes: Scheme[];
  tournament: TournamentState;
  setTournament: (v: TournamentState) => void;
  onOpenTracker: (id: string) => void;
}

interface Rival {
  name: string;
  scheme: string;
  colors: number;
  done: number;
  total: number;
}

const INITIAL_RIVALS: Rival[] = [
  { name: 'Марина В.', scheme: 'Зимний лес', colors: 18, done: 4120, total: 5600 },
  { name: 'Оксана П.', scheme: 'Совушка', colors: 26, done: 3350, total: 4800 },
  { name: 'Лена К.', scheme: 'Маки', colors: 12, done: 3010, total: 3600 },
  { name: 'Света Д.', scheme: 'Домик у реки', colors: 33, done: 2480, total: 6200 },
  { name: 'Настя Р.', scheme: 'Лисичка', colors: 21, done: 1905, total: 4200 },
  { name: 'Ира М.', scheme: 'Морская волна', colors: 44, done: 1240, total: 8100 },
  { name: 'Таня С.', scheme: 'Вишня', colors: 9, done: 860, total: 2800 },
];

const DEADLINE = Date.now() + 1000 * 60 * 60 * 26; // 26 часов до финиша (демо)

function score(r: { done: number; colors: number }): number {
  return Math.round(r.done * multiplierForColors(r.colors).mult);
}

export function TournamentScreen({ schemes, tournament, setTournament, onOpenTracker }: Props) {
  const [rivals, setRivals] = useState(INITIAL_RIVALS);

  // соперницы понемногу вышивают (демо-оживление таблицы)
  useEffect(() => {
    const t = setInterval(() => {
      setRivals((prev) =>
        prev.map((r) =>
          r.done < r.total
            ? { ...r, done: Math.min(r.total, r.done + Math.floor(Math.random() * 12)) }
            : r
        )
      );
    }, 2500);
    return () => clearInterval(t);
  }, []);

  const myScheme = schemes.find((s) => s.id === tournament.joinedSchemeId);
  const myDone = myScheme ? schemeStitchScore(myScheme) : 0;
  const myTotal = myScheme ? schemeWorkTotal(myScheme) : 0;

  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, DEADLINE - now);
  const hh = Math.floor(left / 3600000);
  const mm = Math.floor((left % 3600000) / 60000);
  const ss = Math.floor((left % 60000) / 1000);

  const table = useMemo(() => {
    const rows = rivals.map((r, i) => ({ key: `r${i}`, name: r.name, scheme: r.scheme, colors: r.colors, done: r.done, total: r.total, me: false }));
    if (myScheme) {
      rows.push({
        key: 'me',
        name: 'Ты',
        scheme: myScheme.name,
        colors: myScheme.colors.length,
        done: myDone,
        total: myTotal,
        me: true,
      });
    }
    rows.sort((a, b) => score(b) - score(a));
    return rows;
  }, [rivals, myScheme, myDone, myTotal]);

  return (
    <div className="px-4 pt-6 pb-28 max-w-md mx-auto">
      {/* Баннер турнира */}
      <div className="bg-primary text-primary-foreground rounded-3xl p-5 mb-5">
        <div className="text-xs opacity-80 uppercase tracking-wide">Серия · ВышиБаттл</div>
        <h2 className="font-display text-2xl mt-1">Спринт №1</h2>
        <p className="text-sm opacity-90 mt-2">
          Короткие схемы, честный зачёт: побеждает больше всех вышитых крестиков с учётом
          множителя цветов.
        </p>
        <div className="flex gap-6 mt-4 text-sm">
          <div>
            <div className="font-display text-xl">
              {String(hh).padStart(2, '0')}:{String(mm).padStart(2, '0')}:
              {String(ss).padStart(2, '0')}
            </div>
            <div className="opacity-80 text-xs">до финиша</div>
          </div>
          <div>
            <div className="font-display text-xl">5 000 ₽</div>
            <div className="opacity-80 text-xs">призовой фонд</div>
          </div>
          <div>
            <div className="font-display text-xl">{table.length}</div>
            <div className="opacity-80 text-xs">участниц</div>
          </div>
        </div>
      </div>

      {/* Моё участие */}
      {myScheme ? (
        <div className="bg-card border rounded-3xl p-4 mb-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-muted-foreground">Твоя схема</div>
              <div className="font-bold truncate">{myScheme.name}</div>
              <div className="text-xs text-muted-foreground mt-1">
                {myDone.toLocaleString('ru-RU')} / {myTotal.toLocaleString('ru-RU')} экв. крестиков
                · ×{multiplierForColors(myScheme.colors.length).mult.toFixed(1)}
                {(schemeBackstitches(myScheme).length > 0 || schemeKnots(myScheme).length > 0) && (
                  <span className="block mt-1">
                    {schemeBackstitches(myScheme).length > 0 &&
                      `Бэкстич ${countBackDone(myScheme)}/${schemeBackstitches(myScheme).length}`}
                    {schemeBackstitches(myScheme).length > 0 && schemeKnots(myScheme).length > 0 && ' · '}
                    {schemeKnots(myScheme).length > 0 &&
                      `Узелки ${countKnotDone(myScheme)}/${schemeKnots(myScheme).length}`}
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={() => onOpenTracker(myScheme.id)}
              className="shrink-0 bg-foreground text-background font-bold text-sm px-4 py-2.5 rounded-full"
            >
              Вышивать
            </button>
          </div>
        </div>
      ) : schemes.length > 0 ? (
        <div className="bg-card border rounded-3xl p-4 mb-5">
          <div className="font-bold mb-3">Выбери схему для турнира</div>
          <div className="space-y-2">
            {schemes.map((s) => (
              <button
                key={s.id}
                onClick={() => setTournament({ joinedSchemeId: s.id, joinedAt: Date.now() })}
                className="w-full text-left border rounded-2xl px-4 py-3 transition hover:bg-muted"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm truncate">{s.name}</span>
                  <span className="text-xs text-muted-foreground shrink-0 ml-2">
                    {s.colors.length} цв. · ×
                    {multiplierForColors(s.colors.length).mult.toFixed(1)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-card border rounded-3xl p-4 mb-5 text-sm text-muted-foreground">
          Чтобы участвовать, сначала загрузи свою схему во вкладке «Мои схемы».
        </div>
      )}

      {/* Таблица */}
      <h3 className="font-display text-xl mb-3">Турнирная таблица</h3>
      <div className="space-y-2">
        {table.map((row, place) => (
          <div
            key={row.key}
            className={`rounded-2xl p-3 border ${
              row.me ? 'bg-primary/10 border-primary' : 'bg-card'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center font-display text-sm ${
                  place === 0
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {place + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-bold text-sm truncate">
                  {row.name} {row.me && '· это ты'}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  «{row.scheme}» · {row.colors} цв. ·{' '}
                  {row.done.toLocaleString('ru-RU')} экв. крестиков
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-display">{score(row).toLocaleString('ru-RU')}</div>
                <div className="text-[10px] text-muted-foreground">очков</div>
              </div>
            </div>
            <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${row.me ? 'bg-primary' : 'bg-secondary-foreground/40'}`}
                style={{ width: `${Math.min(100, (row.done / row.total) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <details className="mt-5 text-sm text-muted-foreground">
        <summary className="font-bold text-foreground cursor-pointer">
          Как считаются очки
        </summary>
        <p className="mt-2 leading-relaxed">
          Очки = крестики × множитель схемы. Множитель: до 20 цветов — ×1.0, 21–40 — ×1.3,
          41+ — ×1.6. Цвета считает приложение само, при загрузке схемы — обмануть нельзя.
          На платных турнирах добавляется фото-контроль работ.
        </p>
      </details>
    </div>
  );
}
