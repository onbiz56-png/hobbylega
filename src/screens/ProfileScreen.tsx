import {
  countBackDone,
  countKnotsDoneOfKind,
  countStitched,
  formatSchemeDate,
  knotsOfKind,
  levelInfo,
  schemeBackstitches,
  schemeStitchScore,
  schemeTotal,
  schemeWorkDone,
  schemeWorkTotal,
} from '@/lib/store';
import type { Scheme, TournamentState, UserProfile } from '@/lib/store';
import { multiplierForColors } from '@/lib/stitch';
import { Progress } from '@/components/ui/progress';

interface Props {
  user: UserProfile;
  schemes: Scheme[];
  tournament: TournamentState;
  onOpenTournament: () => void;
}

export function ProfileScreen({ user, schemes, tournament, onOpenTournament }: Props) {
  const totalStitches = schemes.reduce((s, sc) => s + schemeStitchScore(sc), 0);
  const totalWorkDone = schemes.reduce((s, sc) => s + schemeWorkDone(sc), 0);
  const totalWork = schemes.reduce((s, sc) => s + schemeWorkTotal(sc), 0);
  const level = levelInfo(totalStitches);
  const joinedScheme = schemes.find((s) => s.id === tournament.joinedSchemeId);
  const breakdown = schemes.reduce(
    (totals, scheme) => {
      totals.crossDone += countStitched(scheme);
      totals.crossTotal += schemeTotal(scheme);
      totals.backDone += countBackDone(scheme);
      totals.backTotal += schemeBackstitches(scheme).length;
      totals.frenchDone += countKnotsDoneOfKind(scheme, 'french-knot');
      totals.frenchTotal += knotsOfKind(scheme, 'french-knot').length;
      totals.beadDone += countKnotsDoneOfKind(scheme, 'bead');
      totals.beadTotal += knotsOfKind(scheme, 'bead').length;
      return totals;
    },
    { crossDone: 0, crossTotal: 0, backDone: 0, backTotal: 0, frenchDone: 0, frenchTotal: 0, beadDone: 0, beadTotal: 0 }
  );
  const dailyByDate = new Map<string, { date: string; crosses: number; backstitches: number; frenchKnots: number; beads: number }>();
  schemes.forEach((scheme) => {
    (scheme.dailyProgress ?? []).forEach((entry) => {
      const day = dailyByDate.get(entry.date) ?? {
        date: entry.date,
        crosses: 0,
        backstitches: 0,
        frenchKnots: 0,
        beads: 0,
      };
      day.crosses += entry.crosses;
      day.backstitches += entry.backstitches;
      day.frenchKnots += entry.frenchKnots;
      day.beads += entry.beads;
      dailyByDate.set(entry.date, day);
    });
  });
  const recentActivity = [...dailyByDate.values()]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 7);
  const overallPct = totalWork ? Math.round((totalWorkDone / totalWork) * 100) : 0;

  return (
    <div className="px-4 pt-6 pb-28 max-w-md mx-auto space-y-5">
      {/* Карточка участницы */}
      <div className="bg-card rounded-3xl border p-5">
        <div className="flex items-center gap-4">
          {user.photo ? (
            <img src={user.photo} alt="" className="w-16 h-16 rounded-2xl object-cover" />
          ) : (
            <img src="/icon.svg" alt="" className="w-16 h-16 rounded-2xl" />
          )}
          <div className="min-w-0">
            <div className="font-display text-xl truncate">{user.name}</div>
            <div className="text-muted-foreground text-xs">
              {user.telegram ? 'вход через Telegram' : 'демо-вход'} · в Лиге с сегодняшнего дня
            </div>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-3 bg-muted rounded-2xl p-4">
          <span className="text-3xl">{level.icon}</span>
          <div className="flex-1">
            <div className="flex items-baseline justify-between">
              <span className="font-bold">{level.name}</span>
              <span className="text-xs text-muted-foreground">
                {totalStitches.toLocaleString('ru-RU')} эквивалентных крестиков
              </span>
            </div>
            {level.nextAt !== null && (
              <>
                <Progress value={Math.min(100, level.progress * 100)} className="h-2 mt-2" />
                <div className="text-xs text-muted-foreground mt-1">
                  до уровня «{level.nextAt === 3000 ? 'Мастер' : 'Легенда'}» —{' '}
                  {(level.nextAt - totalStitches).toLocaleString('ru-RU')} эквивалентных крестиков
                </div>
              </>
            )}
          </div>
        </div>

        {/* Стата */}
        <div className="grid grid-cols-3 gap-3 mt-4 text-center">
          {[
            [totalStitches.toLocaleString('ru-RU'), 'вышито'],
            [String(schemes.length), 'схем'],
            [
              totalWork
                ? Math.round((totalWorkDone / totalWork) * 100) + '%'
                : '0%',
              'прогресса',
            ],
          ].map(([v, l]) => (
            <div key={l} className="bg-background rounded-2xl py-3 border">
              <div className="font-display text-lg">{v}</div>
              <div className="text-xs text-muted-foreground">{l}</div>
            </div>
          ))}
        </div>
      </div>

      <section className="bg-card border rounded-3xl p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg">Прогресс вышивки</h2>
          <span className="font-display text-xl">{overallPct}%</span>
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden mt-3">
          <div className="h-full bg-primary rounded-full" style={{ width: `${overallPct}%` }} />
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 mt-4">
          {[
            ['Крестики', breakdown.crossDone, breakdown.crossTotal],
            ['Бэкстич', breakdown.backDone, breakdown.backTotal],
            ['Фр. узелки', breakdown.frenchDone, breakdown.frenchTotal],
            ['Бисер', breakdown.beadDone, breakdown.beadTotal],
          ].map(([label, done, total]) => (
            <div key={label} className="min-w-0">
              <div className="text-xs text-muted-foreground truncate">{label}</div>
              <div className="font-bold text-sm">{done} / {total}</div>
            </div>
          ))}
        </div>

        {schemes.length > 0 && (
          <div className="border-t mt-4 pt-4 space-y-3">
            <h3 className="font-bold text-sm">По схемам</h3>
            {schemes.map((scheme) => {
              const done = schemeWorkDone(scheme);
              const total = schemeWorkTotal(scheme);
              const pct = total ? Math.round((done / total) * 100) : 0;
              return (
                <div key={scheme.id} className="min-w-0">
                  <div className="flex justify-between gap-2 text-xs">
                    <span className="font-bold truncate">{scheme.name}</span>
                    <span className="shrink-0">{pct}%</span>
                  </div>
                  <div className="text-[10px] text-muted-foreground mt-0.5">
                    Загружена {formatSchemeDate(scheme.createdAt)}
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-1.5">
                    <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="border-t mt-4 pt-4">
          <h3 className="font-bold text-sm mb-3">Календарь вышивки</h3>
          {recentActivity.length ? (
            <div className="space-y-3">
              {recentActivity.map((day) => {
                const total = day.crosses + day.backstitches + day.frenchKnots + day.beads;
                return (
                  <div key={day.date} className="flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold">
                        {formatSchemeDate(new Date(`${day.date}T12:00:00`).getTime())}
                      </div>
                      <div className="text-muted-foreground mt-0.5">
                        {[
                          day.crosses > 0 ? `Крестики ${day.crosses}` : '',
                          day.backstitches > 0 ? `Бэкстич ${day.backstitches}` : '',
                          day.frenchKnots > 0 ? `Фр. узелки ${day.frenchKnots}` : '',
                          day.beads > 0 ? `Бисер ${day.beads}` : '',
                        ].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <span className="font-bold shrink-0">{total}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Отмечай вышитые стежки — здесь появится прогресс по дням.
            </p>
          )}
        </div>
      </section>

      {/* Карточка серии «Культуры мира» */}
      <div className="bg-card rounded-3xl border p-5">
        <div className="text-xs text-muted-foreground mb-2">Карточка серии · Культуры мира</div>
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-3xl">
            🪆
          </div>
          <div className="flex-1">
            <div className="font-bold">«Славянский узор» · I уровень</div>
            <div className="text-xs text-muted-foreground mt-1">
              Простое одеяние. Карточка растёт вместе с тобой: со временем откроются
              фантазийные и легендарные мотивы.
            </div>
          </div>
        </div>
      </div>

      {/* Текущий турнир */}
      {joinedScheme ? (
        <button
          onClick={onOpenTournament}
          className="w-full text-left bg-primary text-primary-foreground rounded-3xl p-5 transition hover:opacity-95"
        >
          <div className="text-xs opacity-80">Ты участвуешь · ВышиБаттл: Спринт №1</div>
          <div className="font-bold mt-1">Схема «{joinedScheme.name}»</div>
          <div className="text-sm opacity-90 mt-1">
            {schemeStitchScore(joinedScheme).toLocaleString('ru-RU')} эквивалентных крестиков · множитель ×
            {multiplierForColors(joinedScheme.colors.length).mult.toFixed(1)}
          </div>
        </button>
      ) : (
        <button
          onClick={onOpenTournament}
          className="w-full text-left bg-card border rounded-3xl p-5 transition hover:bg-muted"
        >
          <div className="font-bold">ВышиБаттл: Спринт №1 идёт прямо сейчас</div>
          <div className="text-sm text-muted-foreground mt-1">
            Займи место в таблице →
          </div>
        </button>
      )}
    </div>
  );
}
