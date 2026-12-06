import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Award,
  BadgeCheck,
  Check,
  ChevronRight,
  CircleHelp,
  Gift,
  Hammer,
  Maximize2,
  Minus,
  Plus,
  Shirt,
  Snowflake,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { countBackDone, countKnotsDoneOfKind, countStitched, levelInfo, schemeStitchScore } from '@/lib/store';
import type { Scheme, TournamentState, UserProfile } from '@/lib/store';

type DetailTab = 'growth' | 'workshop' | 'stats';
type Period = 'week' | 'month';

interface Props {
  user: UserProfile;
  schemes: Scheme[];
  tournament: TournamentState;
  onBack: () => void;
  onOpenTournament: () => void;
}

const glass = 'border border-sky-100/20 bg-[#12283b]/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_12px_28px_rgba(0,0,0,0.24)] backdrop-blur-xl';

function dateKey(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(date: Date, amount: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

function niceNumber(n: number) {
  return Math.round(n).toLocaleString('ru-RU');
}

const weekdays = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export function DetailsScreen({ user, schemes, tournament, onBack, onOpenTournament }: Props) {
  const [activeTab, setActiveTab] = useState<DetailTab>('stats');
  const [period, setPeriod] = useState<Period>('week');
  const [expanded, setExpanded] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [showXpHint, setShowXpHint] = useState(false);

  const stats = useMemo(() => {
    const daily = new Map<string, { crosses: number; backstitches: number; frenchKnots: number; beads: number }>();
    const done = { crosses: 0, backstitches: 0, frenchKnots: 0, beads: 0 };
    let completed = 0;
    schemes.forEach((scheme) => {
      done.crosses += countStitched(scheme);
      done.backstitches += countBackDone(scheme);
      done.frenchKnots += countKnotsDoneOfKind(scheme, 'french-knot');
      done.beads += countKnotsDoneOfKind(scheme, 'bead');
      if (schemeStitchScore(scheme) >= scheme.width * scheme.height + (scheme.backstitches?.length ?? 0) * 0.5 + (scheme.knots?.length ?? 0)) completed++;
      (scheme.dailyProgress ?? []).forEach((entry) => {
        const day = daily.get(entry.date) ?? { crosses: 0, backstitches: 0, frenchKnots: 0, beads: 0 };
        day.crosses += entry.crosses;
        day.backstitches += entry.backstitches;
        day.frenchKnots += entry.frenchKnots;
        day.beads += entry.beads;
        daily.set(entry.date, day);
      });
    });

    const activeDates = new Set([...daily.entries()].filter(([, value]) => value.crosses + value.backstitches + value.frenchKnots + value.beads > 0).map(([date]) => date));
    const today = new Date();
    let cursor = activeDates.has(dateKey(today)) ? today : addDays(today, -1);
    let streak = 0;
    while (activeDates.has(dateKey(cursor))) {
      streak++;
      cursor = addDays(cursor, -1);
    }

    const activity = [...daily.values()];
    const activeDays = activity.filter((day) => day.crosses + day.backstitches + day.frenchKnots + day.beads > 0).length;
    const totalDailyStitches = activity.reduce((sum, day) => sum + day.crosses + day.backstitches + day.frenchKnots + day.beads, 0);
    const bestDay = activity.reduce((best, day) => Math.max(best, day.crosses + day.backstitches + day.frenchKnots + day.beads), 0);
    return { daily, done, streak, speed: activeDays ? totalDailyStitches / activeDays : 0, bestDay, completed };
  }, [schemes]);

  const score = schemes.reduce((sum, scheme) => sum + schemeStitchScore(scheme), 0);
  const level = levelInfo(score);
  const tier = Math.max(1, Math.floor(score / 1000) + 1);
  const nextLevelAt = Math.ceil((score + 1) / 1000) * 1000;
  const levelProgress = (score % 1000) / 1000 * 100;
  const activeScheme = schemes.find((scheme) => scheme.id === tournament.joinedSchemeId);
  const days = period === 'week' ? 7 : 30;
  const chartData = Array.from({ length: days }, (_, index) => {
    const date = addDays(new Date(), index - days + 1);
    const key = dateKey(date);
    const value = stats.daily.get(key) ?? { crosses: 0, backstitches: 0, frenchKnots: 0, beads: 0 };
    return {
      date,
      key,
      total: value.crosses + value.backstitches + value.frenchKnots + value.beads,
      label: period === 'week' ? weekdays[date.getDay()] : (date.getDate() === 1 || date.getDate() % 7 === 0 ? String(date.getDate()) : ''),
    };
  });
  const maxValue = Math.max(1, ...chartData.map((day) => day.total));
  const stitchesTotal = stats.done.crosses + stats.done.backstitches + stats.done.frenchKnots + stats.done.beads;
  const pct = (value: number) => stitchesTotal ? Math.round(value / stitchesTotal * 100) : 0;

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#081624] pb-8 text-slate-100">
      <main className="mx-auto max-w-md">
        <section className="relative h-[min(55dvh,520px)] min-h-[390px] overflow-hidden bg-[#152638]">
          <img src="/hero-fullbody.jpeg" alt="Мастерица в зимней вышивальной мастерской" className="absolute inset-0 h-full w-full scale-110 object-cover object-center opacity-45 blur-xl" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#081624]/65 via-[#081624]/10 to-[#081624]" />
          <button type="button" aria-label="Открыть героиню на весь экран" onClick={() => setExpanded(true)} className="absolute inset-0 flex items-end justify-center px-3 pt-16">
            <img src="/hero-fullbody.jpeg" alt="Вьюна в полный рост, в вышитом сарафане и сапожках" className="h-full max-w-full object-contain object-bottom drop-shadow-[0_14px_35px_rgba(0,0,0,0.55)]" />
            <span className="absolute bottom-4 right-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-slate-950/45 text-white backdrop-blur-md"><Maximize2 className="h-4 w-4" /></span>
          </button>
          <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-2 px-3 pt-[max(12px,env(safe-area-inset-top))]">
            <button onClick={onBack} className="flex items-center gap-1.5 rounded-full border border-white/25 bg-slate-950/45 px-3 py-2 text-xs font-semibold backdrop-blur-lg"><ArrowLeft className="h-4 w-4" /> Назад</button>
            <div className="min-w-0 rounded-full border border-white/25 bg-slate-950/45 px-3 py-2 text-center text-[11px] font-semibold backdrop-blur-lg"><span className="block max-w-[160px] truncate">{user.name} · {level.name} {tier}</span></div>
            <button aria-label="Гардероб" title="Гардероб" onClick={() => setWardrobeOpen(true)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/30 bg-slate-950/45 text-sky-100 backdrop-blur-lg"><Shirt className="h-4 w-4" /></button>
          </header>
          <div className="absolute inset-x-4 bottom-3 z-10 flex items-end justify-between gap-3">
            <div className="drop-shadow-[0_2px_7px_rgba(0,0,0,0.9)]">
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-100"><Snowflake className="h-3.5 w-3.5" /> Мастерица лиги</div>
              <h1 className="font-hero text-[25px] font-bold leading-none">{user.name}</h1>
            </div>
            <span className="flex items-center gap-1 rounded-full border border-cyan-100/30 bg-slate-950/45 px-2.5 py-1.5 text-[10px] font-semibold text-cyan-50 backdrop-blur-md"><Award className="h-3.5 w-3.5" /> Уровень {tier}</span>
          </div>
        </section>

        <nav className="sticky top-0 z-20 mx-3 mt-2 grid grid-cols-3 rounded-2xl border border-sky-100/15 bg-[#0d2031]/95 p-1 shadow-lg backdrop-blur-xl" aria-label="Разделы профиля">
          {([['growth', 'Прокачка'], ['workshop', 'Мастерская'], ['stats', 'Статистика']] as const).map(([id, label]) => (
            <button key={id} onClick={() => setActiveTab(id)} className={`rounded-xl px-1.5 py-2.5 text-[11px] font-bold transition ${activeTab === id ? 'border border-cyan-100/30 bg-gradient-to-b from-cyan-200/25 to-sky-400/10 text-cyan-50 shadow-[0_0_18px_rgba(103,232,249,0.13)]' : 'text-slate-400 hover:text-slate-200'}`}>{label}</button>
          ))}
        </nav>

        <div className="px-3 pb-5 pt-4">
          {activeTab === 'stats' && (
            <div className="space-y-3.5">
              <section className={`${glass} rounded-2xl p-4`}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="font-display text-[13px] font-bold tracking-wider text-sky-50">СТАТИСТИКА ВЫШИВКИ</h2>
                  <div className="flex rounded-full border border-white/10 bg-slate-950/40 p-0.5 text-[10px]">
                    {(['week', 'month'] as const).map((value) => <button key={value} onClick={() => setPeriod(value)} className={`rounded-full px-2.5 py-1 ${period === value ? 'bg-cyan-100/20 text-cyan-100' : 'text-slate-400'}`}>{value === 'week' ? 'Неделя' : 'Месяц'}</button>)}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Metric value={niceNumber(stats.done.crosses)} label="крестиков" icon={<Plus className="h-3 w-3" />} />
                  <Metric value={`${stats.streak} дн.`} label="стрик 🔥" icon={<Sparkles className="h-3 w-3" />} />
                  <Metric value={`${niceNumber(stats.speed)}`} label="стежков / дн." icon={<ArrowUp className="h-3 w-3" />} />
                </div>
                <div className="mt-4 rounded-xl border border-sky-100/10 bg-[#081725]/65 px-3 pb-2.5 pt-3">
                  <div className="mb-2 flex items-center justify-between text-[10px] text-slate-300"><span>АКТИВНОСТЬ · СТЕЖКОВ</span><span>{period === 'week' ? '7 дней' : '30 дней'}</span></div>
                  <div className={`flex h-[88px] items-end gap-1.5 ${period === 'month' ? 'overflow-x-auto pb-1' : ''}`}>
                    {chartData.map((day) => <div key={day.key} title={`${day.key}: ${niceNumber(day.total)} стежков`} className={`flex h-full min-w-0 flex-1 flex-col items-center justify-end ${period === 'month' ? 'min-w-[8px]' : ''}`}>
                      <span className="mb-1 w-full rounded-t-sm bg-gradient-to-t from-sky-500 via-cyan-300 to-white shadow-[0_0_10px_rgba(103,232,249,0.45)]" style={{ height: `${day.total ? Math.max(5, day.total / maxValue * 60) : 2}px`, opacity: day.total ? 1 : 0.18 }} />
                      <span className="h-3 text-[8px] text-slate-500">{day.label}</span>
                    </div>)}
                  </div>
                </div>
              </section>

              <section className={`${glass} rounded-2xl p-4`}>
                <h2 className="mb-3 flex items-center gap-2 font-display text-[12px] font-bold tracking-wider"><Trophy className="h-4 w-4 text-cyan-200" /> РЕКОРДЫ И СТЕЖКИ</h2>
                <div className="grid grid-cols-2 gap-2">
                  <Record label="Рекорд дня" value={`${niceNumber(stats.bestDay)} стежков`} />
                  <Record label="Финиши схем" value={String(stats.completed)} />
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <StitchPill label="Кресты" value={stats.done.crosses} percent={pct(stats.done.crosses)} />
                  <StitchPill label="Бэкстич" value={stats.done.backstitches} percent={pct(stats.done.backstitches)} />
                  <StitchPill label="Узелки" value={stats.done.frenchKnots} percent={pct(stats.done.frenchKnots)} />
                </div>
                {activeScheme && <p className="mt-3 text-[10px] text-slate-400">Сейчас в турнире: <span className="font-semibold text-slate-200">{activeScheme.name}</span></p>}
                <p className="mt-3 border-t border-white/10 pt-2.5 text-[10px] text-slate-400">Лучшее место в турнире <span className="float-right font-semibold text-slate-200">Пока нет данных</span></p>
              </section>
            </div>
          )}

          {activeTab === 'growth' && (
            <div className="space-y-3.5">
              <section className={`${glass} rounded-2xl p-4`}>
                <div className="mb-3 flex items-center justify-between"><div><p className="text-[10px] font-semibold tracking-[0.18em] text-cyan-100/65">ТЕХНИКА И ОПЫТ</p><h2 className="mt-1 font-display text-lg">{level.name} · Ур. {tier}</h2></div><button onClick={() => setShowXpHint((value) => !value)} aria-label="Как получать опыт" className="flex h-10 w-10 items-center justify-center rounded-full border border-cyan-100/30 bg-cyan-100/10 text-cyan-100"><ArrowUp className="h-5 w-5" /></button></div>
                <div className="mb-2 flex justify-between text-[11px] text-slate-300"><span>{niceNumber(score)} ОП</span><span>{niceNumber(nextLevelAt - score)} до уровня {tier + 1}</span></div>
                <div className="h-3 overflow-hidden rounded-full border border-sky-100/20 bg-slate-950/70"><div className="h-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-300 to-white shadow-[0_0_14px_rgba(103,232,249,0.65)]" style={{ width: `${levelProgress}%` }} /></div>
                {showXpHint && <p className="mt-2 text-[11px] text-cyan-100/80">Опыт начисляется автоматически за отмеченные стежки.</p>}
                <p className="mt-2 text-right text-[10px] text-slate-400">До следующего звания: {Math.max(0, Math.round((1 - level.progress) * (level.nextAt ? level.nextAt : 0))).toLocaleString('ru-RU')} стежков</p>
              </section>
              <section className={`${glass} flex items-center justify-between gap-3 rounded-2xl p-4`}>
                <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-100/20 bg-cyan-100/10 text-cyan-100"><Sparkles className="h-5 w-5" /></span><div><p className="text-[10px] uppercase tracking-wider text-slate-400">Бонус героини</p><p className="mt-0.5 text-sm font-bold">+0,05% к очкам лиги</p></div></div>
                <button onClick={onOpenTournament} className="flex items-center gap-1 rounded-xl border border-cyan-100/25 bg-cyan-100/10 px-3 py-2 text-xs font-bold text-cyan-50"><Gift className="h-4 w-4" /> Подарок</button>
              </section>
              <section className={`${glass} rounded-2xl p-4`}>
                <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-100/20 bg-sky-100/10 text-sky-100"><Snowflake className="h-5 w-5" /></span><div className="min-w-0 flex-1"><p className="text-[10px] uppercase tracking-wider text-slate-400">Артефакт чемпионатов</p><h3 className="truncate text-sm font-bold">Посох «Ледяное веретено»</h3></div><span className="rounded-full border border-cyan-100/20 bg-cyan-100/10 px-2.5 py-1 text-xs font-bold text-cyan-100">0 / 3</span></div>
                <div className="mt-3 flex gap-1.5">{[0, 1, 2].map((part) => <span key={part} className="h-1.5 flex-1 rounded-full bg-slate-700" />)}</div>
                <button onClick={onOpenTournament} className="mt-3 flex w-full items-center justify-between rounded-xl border border-white/10 bg-slate-950/25 px-3 py-2.5 text-xs text-slate-200"><span>Осколки добываются в чемпионатах</span><ChevronRight className="h-4 w-4" /></button>
              </section>
            </div>
          )}

          {activeTab === 'workshop' && (
            <div className="space-y-3.5">
              <section className={`${glass} rounded-2xl p-4`}>
                <div className="mb-4 flex items-center justify-between"><div><p className="text-[10px] font-semibold tracking-[0.18em] text-cyan-100/65">РОСТ ОБОРУДОВАНИЯ</p><h2 className="mt-1 font-display text-lg">Моя мастерская</h2></div><Hammer className="h-5 w-5 text-cyan-100" /></div>
                <div className="space-y-2.5">
                  {['Пяльцы', 'Пяльцы с винтом', 'Настольный станок', 'Напольный станок', 'Резной станок'].map((item, index) => <div key={item} className="flex items-center gap-3">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border ${index === 0 ? 'border-cyan-100/60 bg-cyan-100/20 text-cyan-50' : 'border-white/10 bg-slate-950/30 text-slate-500'}`}>{index === 0 ? <Check className="h-4 w-4" /> : <span className="text-[10px]">{index + 1}</span>}</span>
                    <span className={`flex-1 text-xs ${index === 0 ? 'font-bold text-slate-100' : 'text-slate-400'}`}>{item}</span>
                    {index === 0 && <span className="text-[9px] font-semibold uppercase tracking-wider text-cyan-100">Текущий</span>}
                  </div>)}
                </div>
              </section>
              <section className={`${glass} rounded-2xl p-4`}>
                <div className="flex items-center justify-between"><div><p className="text-[10px] font-semibold tracking-[0.18em] text-cyan-100/65">СЛЕДУЮЩИЙ УРОВЕНЬ</p><h3 className="mt-1 text-sm font-bold">Пяльцы с винтом</h3></div><span className="rounded-full border border-sky-100/20 bg-slate-950/30 px-2.5 py-1 text-[11px] font-bold">0 / 4 детали</span></div>
                <div className="mt-3 flex gap-2">{[0, 1, 2, 3].map((part) => <span key={part} className="flex h-8 flex-1 items-center justify-center rounded-lg border border-white/10 bg-slate-950/35 text-[10px] text-slate-500">{part === 0 ? <CircleHelp className="h-3.5 w-3.5" /> : <Minus className="h-3 w-3" />}</span>)}</div>
                <p className="mt-3 text-[10px] leading-relaxed text-slate-400">Детали можно будет получить за участие в быстрых 48-часовых турнирах.</p>
                <button onClick={onOpenTournament} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-100/25 bg-gradient-to-r from-sky-400/20 to-cyan-100/10 px-3 py-2.5 text-xs font-bold text-cyan-50">К турнирам <ChevronRight className="h-4 w-4" /></button>
              </section>
            </div>
          )}
        </div>
      </main>

      {expanded && <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#02070c]/95 p-3" onClick={() => setExpanded(false)}><img src="/hero-fullbody.jpeg" alt="Вьюна в полный рост" className="max-h-full max-w-full object-contain" /><button aria-label="Закрыть" onClick={() => setExpanded(false)} className="absolute right-4 top-[max(16px,env(safe-area-inset-top))] flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-slate-900/70 text-white"><X className="h-5 w-5" /></button></div>}
      {wardrobeOpen && <div role="presentation" className="fixed inset-0 z-40 flex items-end justify-center bg-black/65 p-3 backdrop-blur-sm" onClick={() => setWardrobeOpen(false)}><section role="dialog" aria-modal="true" aria-label="Гардероб" onClick={(event) => event.stopPropagation()} className={`${glass} w-full max-w-md rounded-3xl p-4`}><div className="mb-3 flex items-center justify-between"><h2 className="font-display text-base">Гардероб Вьюны</h2><button onClick={() => setWardrobeOpen(false)} aria-label="Закрыть" className="rounded-full p-1 text-slate-300"><X className="h-5 w-5" /></button></div><div className="flex items-center gap-3 rounded-2xl border border-cyan-100/20 bg-cyan-100/5 p-3"><img src="/hero-fullbody.jpeg" alt="Зимний образ" className="h-24 w-16 rounded-xl object-cover object-top" /><div><p className="text-sm font-bold">Зимняя мастерица</p><p className="mt-1 text-[11px] text-slate-400">Текущий образ · Вышивальная мастерская</p></div><BadgeCheck className="ml-auto h-5 w-5 text-cyan-100" /></div><p className="mt-3 text-center text-[10px] text-slate-400">Новые наряды появятся в наградах турниров.</p></section></div>}
    </div>
  );
}

function Metric({ value, label, icon }: { value: string; label: string; icon: ReactNode }) {
  return <div className="min-w-0 rounded-xl border border-sky-100/15 bg-gradient-to-b from-sky-100/[0.09] to-slate-950/25 px-2 py-2.5 text-center"><span className="mx-auto mb-1 flex h-5 w-5 items-center justify-center text-cyan-100">{icon}</span><div className="truncate text-[14px] font-extrabold tabular-nums text-white">{value}</div><div className="mt-0.5 truncate text-[9px] text-slate-400">{label}</div></div>;
}

function Record({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-white/10 bg-slate-950/25 p-3"><p className="text-[10px] text-slate-400">{label}</p><p className="mt-1 text-sm font-bold tabular-nums text-cyan-50">{value}</p></div>;
}

function StitchPill({ label, value, percent }: { label: string; value: number; percent: number }) {
  return <span className="rounded-full border border-sky-100/15 bg-sky-100/5 px-2.5 py-1 text-[10px] text-slate-300">{label} <b className="text-white">{niceNumber(value)}</b> · {percent}%</span>;
}
