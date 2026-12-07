import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Clock3,
  Crown,
  Gift,
  Grid3X3,
  MessageCircle,
  Plus,
  Spool,
  Sparkles,
  Trophy,
  UsersRound,
} from 'lucide-react';
import { countStitched, isJoinedTournament } from '@/lib/store';
import type { Scheme, TournamentState } from '@/lib/store';
import type { TournamentEvent, TournamentFormatFilter } from '@/lib/tournaments';

interface Props {
  schemes: Scheme[];
  tournament: TournamentState;
  tournaments: TournamentEvent[];
  canManageEvents: boolean;
  communityNotice?: string;
  onOpenTournament: (id: string) => void;
  onOpenAdmin: () => void;
  onBack: () => void;
}

const FILTERS: { id: 'all' | TournamentFormatFilter; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: '45plus', label: '45+ цветов' },
  { id: 'multicolor', label: 'Многоцветки' },
  { id: 'monochrome', label: 'Монохром' },
  { id: '48hours', label: '48 часов' },
];

const CHAT_URL = import.meta.env.VITE_TOURNAMENT_CHAT_URL?.trim() || '';

function countdown(endsAt: number, now: number): string {
  const total = Math.max(0, endsAt - now);
  const hours = Math.floor(total / 3_600_000);
  const days = Math.floor(hours / 24);
  const leftHours = hours % 24;
  if (days > 0) return `${days}д ${leftHours}ч`;
  return `${hours}ч ${Math.floor((total % 3_600_000) / 60_000)}м`;
}

function uniqueThreadCount(schemes: Scheme[]): number {
  return new Set(schemes.flatMap((scheme) => scheme.colors
    .filter((color) => color.count > 0)
    .map((color) => color.blend?.length
      ? color.blend.map((part) => `${part.brand}-${part.number}-${part.strands}`).join('+')
      : `${color.brand ?? 'DMC'}-${color.number ?? color.hex}`))).size;
}

export function TournamentsListScreen({ schemes, tournament, tournaments, canManageEvents, communityNotice, onOpenTournament, onOpenAdmin, onBack }: Props) {
  const [filter, setFilter] = useState<'all' | TournamentFormatFilter>('all');
  const [now, setNow] = useState(Date.now());
  const crosses = schemes.reduce((sum, scheme) => sum + countStitched(scheme), 0);
  const threads = useMemo(() => uniqueThreadCount(schemes), [schemes]);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const events = tournaments.filter((event) => event.status !== 'draft' && event.endsAt > now && (filter === 'all' || event.filters.includes(filter)));
  const open = (event: TournamentEvent) => onOpenTournament(event.id);

  return (
    <div className="min-h-dvh bg-[#0c1624] font-montserrat text-slate-100">
      <main className="mx-auto min-h-dvh w-full max-w-[430px] px-4 pb-36 pt-[max(12px,env(safe-area-inset-top))]">
        <header className="mb-4 rounded-b-2xl border-x border-b border-sky-100/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/90 px-3 pb-3 pt-2 shadow-[0_8px_25px_rgba(0,0,0,0.24)] backdrop-blur-md">
          <div className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-2">
            <button type="button" onClick={onBack} aria-label="Назад" className="flex h-10 w-10 items-center justify-center rounded-full border border-sky-100/25 bg-sky-100/10 text-sky-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_4px_12px_rgba(0,0,0,0.2)]">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="min-w-0 text-center font-hero text-[24px] font-semibold leading-[1.2] text-sky-50">Турниры</h1>
            <div className="flex min-w-[104px] flex-col gap-1">
              <ResourcePill icon={<Grid3X3 className="h-3.5 w-3.5" />} value={`${crosses.toLocaleString('ru-RU')} кр.`} />
              <ResourcePill icon={<Spool className="h-3.5 w-3.5" />} value={`${threads} нитей`} />
            </div>
          </div>
          <div className="mt-3 flex justify-end">
            {CHAT_URL ? (
              <a href={CHAT_URL} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-sky-100/25 bg-sky-100/[0.07] px-3 text-[13px] font-medium text-sky-100 transition hover:bg-sky-100/15">
                <MessageCircle className="h-4 w-4" />Чат в ТГ<ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            ) : (
              <span title="Добавьте VITE_TOURNAMENT_CHAT_URL, чтобы подключить чат" className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-sky-100/15 bg-sky-100/[0.035] px-3 text-[13px] font-medium text-slate-400">
                <MessageCircle className="h-4 w-4" />Чат в ТГ<ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
              </span>
            )}
          </div>
        </header>

        <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Фильтры турниров">
          {FILTERS.map((option) => {
            const active = filter === option.id;
            return (
              <button key={option.id} type="button" role="tab" aria-selected={active} onClick={() => setFilter(option.id)} className={`min-h-10 shrink-0 rounded-full border px-3.5 text-[13px] font-medium leading-normal transition ${active ? 'border-sky-100/55 bg-sky-100/15 text-sky-50 shadow-[0_0_15px_rgba(125,211,252,0.2),inset_0_1px_0_rgba(255,255,255,0.12)]' : 'border-sky-200/15 bg-[#152234]/80 text-slate-300 hover:border-sky-100/30 hover:text-sky-100'}`}>
                {option.label}
              </button>
            );
          })}
        </div>
        {communityNotice && <p role="status" className="mb-4 rounded-xl border border-amber-100/15 bg-amber-100/[0.04] px-3 py-2 text-[11px] leading-relaxed text-amber-100/80">{communityNotice}</p>}

        <section className="mb-4 flex flex-wrap items-end justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[13px] font-medium uppercase leading-normal tracking-[0.12em] text-sky-200/70">ЛИГА · ОТКРЫТЫЙ НАБОР</p>
            <h2 className="font-hero text-[23px] font-semibold leading-snug text-sky-50">Активные турниры</h2>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-full border border-sky-100/15 bg-sky-100/[0.04] px-2.5 py-1.5 text-[13px] font-medium leading-normal text-slate-300">{events.length}</span>
            {canManageEvents && <button type="button" onClick={onOpenAdmin} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-sky-200/25 bg-sky-100/[0.06] px-3 text-[13px] font-medium leading-normal text-sky-100 transition hover:border-sky-100/45 hover:bg-sky-100/10"><Plus className="h-4 w-4" />Создать турнир</button>}
          </div>
        </section>

        <div className="space-y-3.5">
          {events.map((event, index) => {
            const participating = isJoinedTournament(tournament, event.id);
            const participantCount = event.participantCount + (participating ? 1 : 0);
            const full = event.participantLimit != null && participantCount >= event.participantLimit;
            return (
              <article key={event.id} className="overflow-hidden rounded-[24px] border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 shadow-[0_10px_25px_rgba(0,0,0,0.25),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md">
                <button type="button" onClick={() => open(event)} className="block w-full p-4 text-left">
                  <div className="flex items-start gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-sky-100/20 bg-gradient-to-br from-sky-100/15 to-slate-950/20 text-sky-100 shadow-[0_0_18px_rgba(125,211,252,0.08)]">{index === 0 ? <Crown className="h-5 w-5" /> : index === 1 ? <Sparkles className="h-5 w-5" /> : <Trophy className="h-5 w-5" />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block whitespace-normal break-words font-hero text-[20px] font-semibold leading-snug text-sky-50 [hyphens:none]">{event.title}</span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border border-cyan-100/20 bg-cyan-100/[0.06] px-2.5 text-[13px] font-medium leading-normal text-cyan-100"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-200 shadow-[0_0_6px_rgba(165,243,252,0.9)]" />{event.status === 'soon' ? 'Скоро' : 'Идёт'} · {countdown(event.endsAt, now)}</span>
                        <span className="text-[13px] font-normal leading-normal text-slate-400">{event.subtitle}</span>
                      </span>
                    </span>
                    <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-sky-100/65" />
                  </div>

                  <span className="mt-4 grid grid-cols-[104px_minmax(0,1fr)] gap-x-3 gap-y-3 border-t border-white/10 pt-4 text-[14px] leading-snug">
                    <span className="font-normal text-slate-400">Формат</span>
                    <span className="min-w-0 whitespace-normal font-medium text-slate-100 [hyphens:none]">{event.formatLabel} · отчёты раз в {event.reportIntervalHours} ч</span>
                    <span className="font-normal text-slate-400">Участников</span>
                    <span className="flex min-w-0 items-start gap-2 font-medium text-slate-100"><UsersRound className="mt-1 h-5 w-5 shrink-0 text-sky-200/85" /><span>{participantCount} участниц{event.participantLimit != null ? ` · лимит ${event.participantLimit}` : ''}</span></span>
                  </span>

                  <span className="mt-4 grid grid-cols-[104px_minmax(0,1fr)] gap-x-3 rounded-2xl border border-sky-100/10 bg-slate-950/20 p-4 text-[14px] leading-snug">
                    <span className="flex items-start gap-2 font-normal text-slate-400"><Gift className="mt-1 h-5 w-5 shrink-0 text-cyan-100" />Призы</span>
                    <span className="min-w-0 whitespace-normal font-medium text-slate-100 [hyphens:none]">
                      <span className="block">{event.prizes.length ? event.prizes.join(' · ') : 'Награды скоро объявят'}</span>
                      {event.rewardNote && <span className="mt-2 block text-[14px] font-normal leading-snug text-slate-400">{event.rewardNote}</span>}
                    </span>
                  </span>
                </button>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-sky-100/10 px-4 py-3">
                  <span className="flex items-center gap-1.5 text-[13px] font-normal leading-normal text-slate-400"><Clock3 className="h-4 w-4 shrink-0 text-sky-200/75" />До финиша {countdown(event.endsAt, now)}</span>
                  {participating ? (
                    <span className="inline-flex min-h-9 items-center rounded-full border border-cyan-100/25 bg-cyan-100/[0.08] px-3 text-[13px] font-medium leading-normal text-cyan-100">Вы участвуете</span>
                  ) : full ? (
                    <span className="inline-flex min-h-9 items-center rounded-full border border-slate-100/15 bg-slate-100/[0.04] px-3 text-[13px] font-medium leading-normal text-slate-400">Мест нет</span>
                  ) : (
                    <button type="button" onClick={() => open(event)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-sky-100/35 bg-gradient-to-b from-sky-100/20 to-sky-400/10 px-3 text-[13px] font-medium leading-normal text-sky-50 shadow-[0_0_12px_rgba(125,211,252,0.12)]">Участвовать<ArrowRight className="h-4 w-4" /></button>
                  )}
                </div>
              </article>
            );
          })}
          {!events.length && (
            <div className="rounded-2xl border border-dashed border-sky-100/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 px-4 py-7 text-center shadow-[0_8px_20px_rgba(0,0,0,0.2)] backdrop-blur-md">
              <Trophy className="mx-auto mb-3 h-8 w-8 text-sky-200/70" />
              <p className="font-hero text-xl font-semibold text-sky-50">Активных турниров пока нет</p>
              <p className="mt-1 text-sm text-slate-400">Создайте свой турнир в админке, чтобы начать путь участницы.</p>
              <button type="button" onClick={onOpenAdmin} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full border border-sky-100/35 bg-gradient-to-b from-sky-100/20 to-sky-400/10 px-4 text-sm font-semibold text-sky-50"><Plus className="h-4 w-4" />Создать турнир в админке</button>
            </div>
          )}
        </div>

        <p className="mt-5 text-center text-[13px] font-normal leading-normal text-slate-500">Счётчики ресурсов рассчитаны по вашим схемам. Турниры создаются в админке и синхронизируются вместе с прогрессом аккаунта.</p>
      </main>
    </div>
  );
}

function ResourcePill({ icon, value }: { icon: React.ReactNode; value: string }) {
  return <span className="flex min-h-7 items-center justify-between gap-1.5 rounded-full border border-sky-100/15 bg-slate-950/35 px-2.5 py-1 text-[13px] font-medium leading-normal text-sky-50/90 shadow-inner backdrop-blur-md"><span className="shrink-0 text-sky-100">{icon}</span><span className="whitespace-nowrap tabular-nums">{value}</span></span>;
}
