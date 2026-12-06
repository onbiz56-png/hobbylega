import { levelInfo, schemeStitchScore, schemeWorkDone, schemeWorkTotal } from '@/lib/store';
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
