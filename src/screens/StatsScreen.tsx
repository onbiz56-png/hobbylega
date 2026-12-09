import { useMemo } from 'react';
import { ArrowLeft, Gauge, Sparkles, Trophy } from 'lucide-react';
import {
  countBackDone,
  countKnotsDoneOfKind,
  countFullStitched,
  countHalfStitched,
  formatSchemeDate,
  knotsOfKind,
  schemeBackstitches,
  schemeStitchScore,
  schemeTotal,
  schemeWorkDone,
  schemeWorkTotal,
} from '@/lib/store';
import { applyWorkshopBonusesToLeague } from '@/lib/store';
import type { DailyProgress, Scheme, WorkshopItemProgress } from '@/lib/store';
import { multiplierForColors } from '@/lib/stitch';
import { useSeasonTheme } from '@/lib/season';

interface Props {
  schemes: Scheme[];
  workshopProgress: WorkshopItemProgress;
  onBack: () => void;
  onOpenTournament: () => void;
}

export function StatsScreen({ schemes, workshopProgress, onBack, onOpenTournament }: Props) {
  const season = useSeasonTheme();
  const totalStitches = schemes.reduce((sum, scheme) => sum + schemeStitchScore(scheme), 0);
  const baseLeaguePoints = Math.round(totalStitches);
  const leagueBonuses = applyWorkshopBonusesToLeague({
    personalStitches: baseLeaguePoints,
    teamStitches: 0,
    startAdvantageSeconds: 0,
    extraAttempts: 0,
  }, workshopProgress);
  const leaguePoints = Math.round(leagueBonuses.personalStitches);
  const leaguePct = Math.min(100, (leaguePoints / 1200) * 100);
  const totalWorkDone = schemes.reduce((sum, scheme) => sum + schemeWorkDone(scheme), 0);
  const totalWork = schemes.reduce((sum, scheme) => sum + schemeWorkTotal(scheme), 0);
  const overallPct = totalWork ? Math.round((totalWorkDone / totalWork) * 100) : 0;
  const trackedCrosses = schemes.reduce((sum, scheme) => sum + (scheme.dailyProgress ?? []).reduce((daySum, day) => daySum + (day.timedCrosses ?? 0), 0), 0);
  const trackedSeconds = schemes.reduce((sum, scheme) => sum + (scheme.dailyProgress ?? []).reduce((daySum, day) => daySum + (day.activeSeconds ?? 0), 0), 0);
  const averageStitchSpeed = trackedSeconds > 0 ? Math.round((trackedCrosses / trackedSeconds) * 3600) : null;

  const breakdown = schemes.reduce(
    (totals, scheme) => {
      totals.crossDone += countFullStitched(scheme);
      totals.crossTotal += schemeTotal(scheme);
      totals.halfDone += countHalfStitched(scheme);
      totals.halfTotal += scheme.halfStitches?.length ?? 0;
      totals.backDone += countBackDone(scheme);
      totals.backTotal += schemeBackstitches(scheme).length;
      totals.frenchDone += countKnotsDoneOfKind(scheme, 'french-knot');
      totals.frenchTotal += knotsOfKind(scheme, 'french-knot').length;
      totals.beadDone += countKnotsDoneOfKind(scheme, 'bead');
      totals.beadTotal += knotsOfKind(scheme, 'bead').length;
      return totals;
    },
    { crossDone: 0, crossTotal: 0, halfDone: 0, halfTotal: 0, backDone: 0, backTotal: 0, frenchDone: 0, frenchTotal: 0, beadDone: 0, beadTotal: 0 }
  );

  const recentActivity = useMemo(() => {
    const days = new Map<string, DailyProgress>();
    schemes.forEach((scheme) => {
      (scheme.dailyProgress ?? []).forEach((entry) => {
        const day = days.get(entry.date) ?? {
          date: entry.date,
          crosses: 0,
          backstitches: 0,
          frenchKnots: 0,
          beads: 0,
          halfStitches: 0,
        };
        day.crosses += entry.crosses;
        day.halfStitches = (day.halfStitches ?? 0) + (entry.halfStitches ?? 0);
        day.backstitches += entry.backstitches;
        day.frenchKnots += entry.frenchKnots;
        day.beads += entry.beads;
        days.set(entry.date, day);
      });
    });
    return [...days.values()]
      .filter((day) => day.crosses + (day.halfStitches ?? 0) + day.backstitches + day.frenchKnots + day.beads > 0)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 14);
  }, [schemes]);

  return (
    <div className="min-h-dvh bg-[#0b1927] text-slate-100">
      <div className="mx-auto min-h-dvh max-w-[430px] bg-gradient-to-b from-[#10263b]/90 via-[#0d1d2d]/95 to-[#091522] px-4 pb-10 pt-[max(16px,env(safe-area-inset-top))]">
        <header className="relative z-30 mb-5 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Вернуться в профиль"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sky-100/25 bg-sky-100/10 text-sky-50 backdrop-blur-md"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-100/70">ХоббиЛига</p>
            <h1 className="font-display text-xl text-slate-100">Моя статистика</h1>
          </div>
        </header>

        <button
          type="button"
          onClick={onOpenTournament}
          className="mb-4 block w-full rounded-2xl border border-sky-200/25 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-4 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_24px_rgba(0,0,0,0.3)] backdrop-blur-md transition active:scale-[0.99]"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h2 className="font-display text-[14px] font-bold tracking-wider text-[#dce8f5]">ЛИГА И ЧЕМПИОНАТ</h2>
            <span className="rounded-full border border-sky-200/25 bg-[#1e3147]/80 px-2.5 py-0.5 text-[11px] font-medium text-sky-100">
              Нитки {Math.min(3, schemes.length)}/3
            </span>
          </div>
          <div className="relative h-6 w-full overflow-hidden rounded-full border border-sky-300/25 bg-[#0b1522] shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)]">
            <div
              style={{ width: `${leaguePct}%` }}
              className="h-full rounded-full border-r border-white/80 bg-gradient-to-b from-[#b4f3ff] via-[#53ccf2] to-[#2e9bc9] shadow-[0_0_18px_rgba(103,232,249,0.9),inset_0_1px_2px_rgba(255,255,255,0.95)] transition-all duration-500"
            />
            <div className="absolute inset-0 flex items-center justify-center text-[12px] font-semibold tracking-wide text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
              Серебряная · {leaguePoints.toLocaleString('ru-RU')} / 1 200 ОЛ
            </div>
          </div>
          <div className="mt-2 text-center text-[11px] font-medium text-slate-300/85">
            {season.championship} · {Math.min(3, schemes.length)}/3
          </div>
          <p className="mt-2 text-center text-[10px] text-cyan-100/90">
            Личные бонусы Лиг: +{leagueBonuses.personalStitches - baseLeaguePoints} стежков · +{leagueBonuses.startAdvantageSeconds} сек. форы · +{leagueBonuses.extraAttempts} попыток
          </p>
          <p className="mt-1 text-center text-[10px] text-sky-100/80">Командный бонус Лиг: +{leagueBonuses.teamStitches} стежков в общий зачёт</p>
          <p className="mt-1 text-center text-[9px] text-slate-400">Действуют только в Лигах. В турнирах бонусы не меняют честный подсчёт крестиков.</p>
        </button>

        <section className="rounded-2xl border border-sky-100/20 bg-slate-900/65 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_10px_28px_rgba(0,0,0,0.3)] backdrop-blur-xl">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-display text-sm">ОБЩИЙ ПРОГРЕСС</h2>
            <span className="font-display text-lg text-cyan-200">{overallPct}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-950/80">
            <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-200 shadow-[0_0_12px_rgba(103,232,249,0.6)]" style={{ width: `${overallPct}%` }} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {[
              ['Крестики', breakdown.crossDone, breakdown.crossTotal],
              ['╱ Полукресты', breakdown.halfDone, breakdown.halfTotal],
              ['Бэкстич', breakdown.backDone, breakdown.backTotal],
              ['Фр. узелки', breakdown.frenchDone, breakdown.frenchTotal],
              ['Бисер', breakdown.beadDone, breakdown.beadTotal],
            ].map(([label, done, total]) => (
              <div key={label} className="rounded-xl border border-white/10 bg-white/5 p-3">
                <div className="text-[11px] text-slate-400">{label}</div>
                <div className="mt-0.5 text-sm font-bold tabular-nums">{done.toLocaleString('ru-RU')} / {total.toLocaleString('ru-RU')}</div>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[10px] text-slate-400">Крест: {breakdown.crossDone} · Полукрест: {breakdown.halfDone} · Итого: {(breakdown.crossDone + breakdown.halfDone * 0.5).toLocaleString('ru-RU')} экв.</p>
          <div className="mt-4 flex items-center gap-2 border-t border-white/10 pt-3 text-xs text-slate-300">
            <Trophy className="h-4 w-4 text-cyan-200" />
            {totalStitches.toLocaleString('ru-RU')} эквивалентных крестиков · {multiplierForColors(schemes[0]?.colors.length ?? 0).label}
          </div>
        </section>

        <section className="mt-4 flex items-center gap-3 rounded-2xl border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_8px_24px_rgba(0,0,0,0.25)] backdrop-blur-md">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-100/20 bg-cyan-100/[0.07] text-cyan-100"><Gauge className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-sm">СРЕДНЯЯ СКОРОСТЬ ВЫШИВКИ</h2>
            <p className="mt-1 text-[10px] text-slate-400">Крестиков в час, пока трекер открыт и экран виден. Учёт начинается с этого обновления.</p>
          </div>
          <span className="shrink-0 font-display text-lg font-semibold tabular-nums text-cyan-200">{averageStitchSpeed === null ? '—' : `${averageStitchSpeed.toLocaleString('ru-RU')}/ч`}</span>
        </section>

        {schemes.length > 0 && (
          <section className="mt-4 rounded-2xl border border-sky-100/20 bg-slate-900/65 p-4 shadow-lg backdrop-blur-xl">
            <h2 className="mb-3 font-display text-sm">ПРОГРЕСС ПО СХЕМАМ</h2>
            <div className="space-y-4">
              {schemes.map((scheme) => {
                const total = schemeWorkTotal(scheme);
                const done = schemeWorkDone(scheme);
                const pct = total ? Math.round((done / total) * 100) : 0;
                return (
                  <div key={scheme.id}>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="truncate font-semibold">{scheme.name}</span>
                      <span className="shrink-0 font-bold text-cyan-100">{pct}%</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-950/80">
                      <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-200" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="mt-1 text-[10px] text-slate-500">Загружена {formatSchemeDate(scheme.createdAt)}</div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section className="mt-4 rounded-2xl border border-sky-100/20 bg-slate-900/65 p-4 shadow-lg backdrop-blur-xl">
          <div className="mb-3 flex items-center gap-2 font-display text-sm">
            <Sparkles className="h-4 w-4 text-cyan-200" /> АКТИВНОСТЬ
          </div>
          {recentActivity.length ? (
            <div className="space-y-2.5">
              {recentActivity.map((day) => {
                const dayTotal = day.crosses + (day.halfStitches ?? 0) * 0.5 + day.backstitches + day.frenchKnots + day.beads;
                return (
                  <div key={day.date} className="flex items-center justify-between gap-3 border-b border-white/5 pb-2 text-xs last:border-0 last:pb-0">
                    <span className="text-slate-300">{formatSchemeDate(new Date(`${day.date}T12:00:00`).getTime())}</span>
                    <span className="font-bold tabular-nums text-cyan-100">{dayTotal.toLocaleString('ru-RU')} стежков</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">Отмечай стежки — здесь появится история.</p>
          )}
        </section>
      </div>
    </div>
  );
}
