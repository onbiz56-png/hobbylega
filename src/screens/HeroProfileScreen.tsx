import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  CircleHelp,
  Gift,
  Grid3X3,
  Hammer,
  Shirt,
  Snowflake,
  Spool,
  Trophy,
  X,
} from 'lucide-react';
import {
  countBackDone,
  countKnotsDoneOfKind,
  countStitched,
  heroPortraitForSelection,
  levelInfo,
  schemeStitchScore,
  schemeWorkDone,
  schemeWorkTotal,
} from '@/lib/store';
import type { HeroCelebrationPreview, HeroSelection, Scheme, TournamentState } from '@/lib/store';
import { CelebrationModal } from '@/screens/CelebrationModal';
import { getWorkshopItems } from '@/lib/workshop';

interface Props {
  schemes: Scheme[];
  tournament: TournamentState;
  selection: HeroSelection;
  onBack: () => void;
  onOpenHeroes: () => void;
}

type Sheet = 'details' | 'workshop' | 'stats' | 'wardrobe';
type Period = 'week' | 'month';
type Day = { crosses: number; backstitches: number; frenchKnots: number; beads: number };

const panel = 'border border-[#dcf8ff]/45 bg-gradient-to-b from-[#c4f4ff]/28 via-[#85dcf7]/20 to-[#5cbce3]/18 shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_10px_30px_rgba(22,92,126,0.2)] backdrop-blur-xl';
const iconGlass = 'border border-[#dcf8ff]/60 bg-gradient-to-b from-[#c4f4ff]/55 via-[#85dcf7]/38 to-[#5cbce3]/32 shadow-[inset_0_1px_0_rgba(255,255,255,0.72),0_5px_16px_rgba(22,92,126,0.18)] backdrop-blur-xl';

function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function offsetDay(date: Date, offset: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + offset);
  return next;
}
function fmt(value: number) {
  return Math.round(value).toLocaleString('ru-RU');
}

export function HeroProfileScreen({ schemes, tournament, selection, onBack, onOpenHeroes }: Props) {
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [period, setPeriod] = useState<Period>('week');
  const [notice, setNotice] = useState('');
  const [celebration, setCelebration] = useState<HeroCelebrationPreview | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const raf = useRef<number | undefined>(undefined);

  const stats = useMemo(() => {
    const daily = new Map<string, Day>();
    const done = { crosses: 0, backstitches: 0, frenchKnots: 0, beads: 0 };
    let finishes = 0;
    let totalScore = 0;
    let bestDay = 0;
    schemes.forEach((scheme) => {
      done.crosses += countStitched(scheme);
      done.backstitches += countBackDone(scheme);
      done.frenchKnots += countKnotsDoneOfKind(scheme, 'french-knot');
      done.beads += countKnotsDoneOfKind(scheme, 'bead');
      const score = schemeStitchScore(scheme);
      totalScore += score;
      if (schemeWorkTotal(scheme) > 0 && schemeWorkDone(scheme) >= schemeWorkTotal(scheme)) finishes++;
      (scheme.dailyProgress ?? []).forEach((entry) => {
        const value = daily.get(entry.date) ?? { crosses: 0, backstitches: 0, frenchKnots: 0, beads: 0 };
        value.crosses += entry.crosses;
        value.backstitches += entry.backstitches;
        value.frenchKnots += entry.frenchKnots;
        value.beads += entry.beads;
        daily.set(entry.date, value);
        bestDay = Math.max(bestDay, value.crosses + value.backstitches + value.frenchKnots + value.beads);
      });
    });
    const activeDates = new Set([...daily].filter(([, value]) => value.crosses + value.backstitches + value.frenchKnots + value.beads > 0).map(([key]) => key));
    const today = new Date();
    let cursor = activeDates.has(dayKey(today)) ? today : offsetDay(today, -1);
    let streak = 0;
    while (activeDates.has(dayKey(cursor))) {
      streak++;
      cursor = offsetDay(cursor, -1);
    }
    const activeDays = [...daily.values()].filter((value) => value.crosses + value.backstitches + value.frenchKnots + value.beads > 0).length;
    const dailyStitches = [...daily.values()].reduce((sum, value) => sum + value.crosses + value.backstitches + value.frenchKnots + value.beads, 0);
    return { daily, done, finishes, totalScore, bestDay, streak, speed: activeDays ? dailyStitches / activeDays : 0 };
  }, [schemes]);

  const crossCount = stats.done.crosses;
  const heroNames: Record<HeroSelection['heroId'], string> = { vyuna: 'Вьюна', zlata: 'Злата', yaroslava: 'Ярослава' };
  const stageNames = ['Рукодельница', 'Мастерица', 'Легенда'] as const;
  const stageNumerals = ['I', 'II', 'III'] as const;
  const heroName = heroNames[selection.heroId];
  const stageName = stageNames[selection.stage - 1];
  const stageNumeral = stageNumerals[selection.stage - 1];
  const heroineRank = `${stageName} ${stageNumeral}`;
  const portrait = heroPortraitForSelection(selection);
  const profileLevel = levelInfo(stats.totalScore);
  const starCount = Math.max(1, Math.min(5, Math.ceil(Math.max(profileLevel.progress, 0.08) * 5)));
  const threads = new Set(schemes.flatMap((scheme) => scheme.colors.filter((color) => color.count > 0).map((color) => color.blend?.length
    ? color.blend.map((part) => `${part.brand}-${part.number}-${part.strands}`).join('+')
    : `${color.brand ?? 'DMC'}-${color.number ?? color.hex}`))).size;
  const activeScheme = schemes.find((scheme) => scheme.id === tournament.joinedSchemeId);
  const days = period === 'week' ? 7 : 30;
  const chart = Array.from({ length: days }, (_, index) => {
    const date = offsetDay(new Date(), index - days + 1);
    const key = dayKey(date);
    const value = stats.daily.get(key) ?? { crosses: 0, backstitches: 0, frenchKnots: 0, beads: 0 };
    return { key, label: period === 'week' ? ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][date.getDay()] : date.getDate() === 1 || date.getDate() % 7 === 0 ? String(date.getDate()) : '', value: value.crosses + value.backstitches + value.frenchKnots + value.beads };
  });
  const maxChart = Math.max(1, ...chart.map((item) => item.value));
  const allStitches = stats.done.crosses + stats.done.backstitches + stats.done.frenchKnots + stats.done.beads;
  const percent = (n: number) => allStitches ? Math.round(n / allStitches * 100) : 0;
  const createCelebration = (kind: 'stage' | 'workshop'): HeroCelebrationPreview => ({
    title: 'ПОЗДРАВЛЯЕМ!',
    subtitle: kind === 'stage' ? `Текущая ступень героини · ${stageNumeral}` : 'Актуальный прогресс мастерской',
    heroName,
    heroTitle: heroineRank,
    heroImage: portrait,
    transitionLabel: selection.stage > 1 ? `${stageNumerals[selection.stage - 2]} → ${stageNumeral}` : stageNumeral,
    stars: starCount,
    rewards: [
      { id: 'profile-level', text: `Уровень участницы: ${profileLevel.name}` },
      { id: 'stitch-progress', text: `Вышито крестиков: ${fmt(stats.done.crosses)}` },
      { id: 'workshop-schemes', text: `Схем в мастерской: ${schemes.length}` },
    ],
  });

  const openSheet = (next: Sheet) => {
    window.clearTimeout(timer.current);
    if (raf.current) cancelAnimationFrame(raf.current);
    setNotice('');
    setSheet(next);
    setSheetVisible(false);
    raf.current = requestAnimationFrame(() => setSheetVisible(true));
  };
  const closeSheet = () => {
    setSheetVisible(false);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSheet(null), 260);
  };
  useEffect(() => () => {
    window.clearTimeout(timer.current);
    if (raf.current) cancelAnimationFrame(raf.current);
  }, []);

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto overscroll-y-contain bg-[#071523] text-white font-montserrat visual-safe-scroll">
      {/* Keep the portrait fixed behind the scrollable controls so short phone viewports can scroll safely. */}
      <img src={portrait} alt="" aria-hidden className="pointer-events-none fixed inset-0 z-0 h-dvh w-full scale-110 object-cover object-top opacity-35 blur-2xl" />
      <div className="pointer-events-none fixed inset-0 z-0 bg-[#071523]/35" />
      <main className="relative z-10 mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-transparent pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_0_55px_rgba(0,0,0,0.5)]">
        <img
          src={portrait}
          onError={(event) => { event.currentTarget.src = '/hero-fullbody.jpeg'; }}
          alt={`${heroName} · ${heroineRank}`}
          className="pointer-events-none fixed left-1/2 top-0 z-0 h-dvh w-full max-w-[430px] -translate-x-1/2 object-cover object-top"
        />
        {/* Keep the art open; darken only the safe-area strip above the top controls and the bottom controls area. */}
        <div aria-hidden="true" className="pointer-events-none fixed left-1/2 top-0 z-[1] h-[env(safe-area-inset-top)] w-full max-w-[430px] -translate-x-1/2 bg-gradient-to-b from-[#0c1624]/85 via-[#0c1624]/40 to-transparent" />
        <div className="pointer-events-none fixed bottom-0 left-1/2 z-0 h-40 w-full max-w-[430px] -translate-x-1/2 bg-gradient-to-t from-[#071523]/95 via-[#071523]/55 to-transparent" />

        <header className="relative z-30 flex items-center justify-between gap-2 px-3 pb-2 pt-[max(12px,env(safe-area-inset-top))]">
          <button onClick={onBack} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-white/45 bg-[#0c1624]/55 px-3 text-[11px] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_6px_16px_rgba(22,92,126,0.16)] backdrop-blur-md"><ArrowLeft className="h-4 w-4" /> Назад</button>
          <div className="flex min-w-0 items-center gap-1.5">
            <Resource icon={<Grid3X3 className="h-3.5 w-3.5" />} label="крестики" value={fmt(crossCount)} />
            <Resource icon={<Spool className="h-3.5 w-3.5" />} label="нити" value={String(threads)} />
          </div>
        </header>

        <div className="relative z-10 min-h-[min(42dvh,320px)] flex-1">
          <aside className="absolute left-2 top-[34%] flex flex-col gap-3">
            <SideAction icon={<Snowflake className="h-[17px] w-[17px]" />} title="Серия" subtitle={`${Math.min(3, stats.streak)}/3`} onClick={onOpenHeroes} />
            <SideAction icon={<Shirt className="h-[17px] w-[17px]" />} title="Гардероб" onClick={onOpenHeroes} />
          </aside>
          <aside className="absolute right-2 top-[40%]">
            <SideAction icon={<Trophy className="h-[17px] w-[17px]" />} title="Награды" onClick={() => openSheet('details')} />
          </aside>
        </div>

        <section className="relative z-20 mx-3 mb-2">
          <div className={`${panel} rounded-2xl px-3.5 py-3`}>
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <h1 className="truncate font-hero text-[22px] font-semibold leading-[1.05] tracking-wide text-[#f4f8ff] drop-shadow">{heroName} · {heroineRank}</h1>
                <p className="mt-1 text-[9px] font-semibold tracking-wide text-sky-100/80">Ступень {stageNumeral} <span className="mx-1 text-white/25">·</span> {profileLevel.name}</p>
              </div>
              <button onClick={() => setCelebration(createCelebration('stage'))} aria-label="Прокачать героиню" title="Улучшить" className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-cyan-100/40 bg-cyan-100/15 text-cyan-50 shadow-[0_0_15px_rgba(103,232,249,0.3)] transition active:scale-95"><ArrowUpRight className="h-4 w-4" /></button>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <div className="relative h-[5px] flex-1 overflow-hidden rounded-full bg-slate-950/75 ring-1 ring-sky-100/20">
                <div className="h-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-200 to-white shadow-[0_0_12px_rgba(125,211,252,0.85)]" style={{ width: `${Math.min(100, Math.max(0, profileLevel.progress * 100))}%` }} />
              </div>
              <span className="whitespace-nowrap text-[9px] font-semibold text-sky-50/90">{profileLevel.name} · {fmt(stats.totalScore)} стежков</span>
            </div>
          </div>
          <nav className="mt-2.5 flex items-end justify-center gap-8" aria-label="Профиль героини">
            <BottomAction icon="/icons/details.png" label="Детали" onClick={() => openSheet('details')} />
            <BottomAction icon="/icons/workshop.png" label="Мастерская" onClick={() => openSheet('workshop')} />
            <BottomAction icon="/icons/stats.png" label="Статистика" onClick={() => openSheet('stats')} />
          </nav>
        </section>

        {sheet && (
          <div className={`absolute inset-0 z-30 flex items-end justify-center transition-colors duration-300 ${sheetVisible ? 'bg-slate-950/45' : 'bg-transparent'}`} onClick={closeSheet}>
            <section onClick={(event) => event.stopPropagation()} className={`${panel} max-h-[74dvh] w-full overflow-y-auto rounded-t-[28px] px-4 pb-[calc(env(safe-area-inset-bottom)+18px)] pt-3 transition-transform duration-300 ease-out ${sheetVisible ? 'translate-y-0' : 'translate-y-full'}`}>
              <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-sky-100/30" />
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.19em] text-cyan-100/60">ХоббиЛига · {heroName}</p>
                  <h2 className="font-hero text-[21px] font-semibold leading-tight text-slate-50">{sheetTitle(sheet)}</h2>
                </div>
                <button onClick={closeSheet} aria-label="Закрыть" className="flex h-8 w-8 items-center justify-center rounded-full border border-sky-100/20 bg-white/5 text-slate-200"><X className="h-4 w-4" /></button>
              </div>
              {sheet === 'details' && <DetailsSheet selection={selection} heroName={heroName} onNotify={setNotice} notice={notice} />}
              {sheet === 'workshop' && <WorkshopSheet selection={selection} onCelebrate={() => { closeSheet(); setCelebration(createCelebration('workshop')); }} />}
              {sheet === 'stats' && <StatsSheet stats={stats} chart={chart} maxChart={maxChart} period={period} setPeriod={setPeriod} percent={percent} activeScheme={activeScheme?.name} />}
              {sheet === 'wardrobe' && <WardrobeSheet />}
            </section>
          </div>
        )}
      </main>
      {celebration && <CelebrationModal isOpen onClose={() => setCelebration(null)} {...celebration} />}
    </div>
  );
}

function sheetTitle(sheet: Sheet) {
  return ({ details: 'Детали героини', workshop: 'Мастерская', stats: 'Статистика вышивки', wardrobe: 'Гардероб' })[sheet];
}

function Resource({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return <div className="flex items-center gap-1.5 rounded-full border border-white/40 bg-[#0c1624]/55 px-2 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_5px_14px_rgba(22,92,126,0.14)] backdrop-blur-md"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/45 bg-[#c4f4ff]/40 text-sky-900">{icon}</span><span className="min-w-0 leading-tight"><span className="block text-[8px] text-white/80">{label}</span><span className="block max-w-[58px] truncate text-[10px] font-bold tabular-nums">{value}</span></span></div>;
}

function SideAction({ icon, title, subtitle, onClick }: { icon: ReactNode; title: string; subtitle?: string; onClick: () => void }) {
  return <button onClick={onClick} className="flex w-[48px] flex-col items-center gap-1 text-center drop-shadow-[0_1px_5px_rgba(0,0,0,0.75)]"><span className="flex h-10 w-10 items-center justify-center rounded-full border border-white/45 bg-sky-100/25 text-sky-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.52),0_5px_15px_rgba(22,92,126,0.18)] backdrop-blur-xl">{icon}</span><span className="text-[8px] font-semibold leading-tight text-white">{title}{subtitle && <span className="block text-cyan-100/80">{subtitle}</span>}</span></button>;
}

function BottomAction({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return <button onClick={onClick} className="flex w-[72px] flex-col items-center gap-1.5 text-center"><span className={`flex h-[54px] w-[54px] items-center justify-center rounded-full ${iconGlass} transition active:scale-95`}><img src={icon} alt="" className="h-[39px] w-[39px] object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]" /></span><span className="text-[10px] font-semibold leading-none text-sky-50/90">{label}</span></button>;
}

function SheetCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`${panel} rounded-2xl p-3.5 ${className}`}>{children}</div>;
}

function DetailsSheet({ selection, heroName, onNotify, notice }: { selection: HeroSelection; heroName: string; onNotify: (text: string) => void; notice: string }) {
  return <div className="space-y-3">
    <SheetCard>
      <div className="mb-2 flex items-center justify-between"><h3 className="text-[11px] font-bold tracking-wide text-sky-50">ЭВОЛЮЦИЯ · {heroName.toLocaleUpperCase('ru-RU')}</h3><span className="text-[9px] text-cyan-100/70">текущий этап — {['I', 'II', 'III'][selection.stage - 1]}</span></div>
      <div className="flex items-center gap-2">{['I', 'II', 'III'].map((stage, index) => { const current = index + 1 === selection.stage; return <div key={stage} className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 ${current ? 'border-cyan-100/35 bg-cyan-100/10 text-cyan-50' : 'border-white/10 bg-slate-950/20 text-slate-500'}`}><span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10 text-[10px] font-bold">{stage}</span><span className="text-[9px] font-semibold">{['Рукодельница', 'Мастерица', 'Легенда'][index]}</span></div>; })}</div>
      <p className="mt-3 text-[10px] text-slate-300">Бонус героини <b className="ml-1 text-cyan-100">+0.05% к Очкам Лиги</b></p>
    </SheetCard>
    <SheetCard>
      <div className="flex items-center gap-2"><span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${iconGlass}`}><img src="/icons/details.png" alt="" className="h-10 w-10 object-contain" /></span><div><p className="text-[9px] uppercase tracking-wide text-slate-400">Артефакты чемпионатов</p><p className="text-xs font-bold text-slate-100">Награды турниров появятся здесь</p></div></div>
    </SheetCard>
    <SheetCard>
      <div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-semibold text-slate-100">Подарить предмет</p><p className="mt-0.5 text-[9px] text-slate-400">Предметы чемпионатов можно обменять на опыт</p></div><button onClick={() => onNotify('Подарки из турниров появятся здесь после получения первой награды.')} className="flex shrink-0 items-center gap-1.5 rounded-xl border border-cyan-100/25 bg-cyan-100/10 px-3 py-2 text-[10px] font-bold text-cyan-50"><Gift className="h-3.5 w-3.5" /> Подарить</button></div>
      {notice && <p className="mt-2 rounded-lg bg-slate-950/35 px-2.5 py-2 text-[9px] leading-relaxed text-cyan-100/80">{notice}</p>}
    </SheetCard>
  </div>;
}

function WorkshopSheet({ selection, onCelebrate }: { selection: HeroSelection; onCelebrate: () => void }) {
  const gear = getWorkshopItems(selection);
  return <div className="space-y-3">
    <SheetCard>
      <h3 className="mb-3 text-[11px] font-bold tracking-wide text-sky-50">ПУТЬ МАСТЕРСКОЙ</h3>
      <div className="flex items-center justify-between gap-1">{['Пяльцы', 'С винтом', 'Настольный', 'Напольный', 'Резной'].map((name, index) => <div key={name} className="flex min-w-0 flex-1 flex-col items-center gap-1"><span className={`flex h-7 w-7 items-center justify-center rounded-full border ${index === 0 ? 'border-cyan-100/40 bg-cyan-100/15 text-cyan-50' : 'border-white/10 bg-slate-950/30 text-slate-500'}`}>{index === 0 ? <Check className="h-3.5 w-3.5" /> : <span className="text-[9px]">{index + 1}</span>}</span><span className="text-center text-[8px] leading-tight text-slate-300">{name}</span></div>)}</div>
    </SheetCard>
    <SheetCard>
      <div className="flex items-center justify-between"><div><p className="text-[9px] uppercase tracking-wide text-slate-400">Следующий станок</p><p className="mt-0.5 text-xs font-bold">Пяльцы с винтом</p></div><span className="rounded-full border border-sky-100/20 bg-white/5 px-2.5 py-1 text-[10px] font-semibold">3 / 4 детали</span></div>
      <div className="mt-3 flex gap-1.5">{[0, 1, 2, 3].map((part) => <span key={part} className={`flex h-7 flex-1 items-center justify-center rounded-lg border ${part < 3 ? 'border-cyan-100/25 bg-cyan-100/10 text-cyan-100' : 'border-white/10 bg-slate-950/30 text-slate-600'}`}>{part < 3 ? <Check className="h-3 w-3" /> : <CircleHelp className="h-3 w-3" />}</span>)}</div>
      <button onClick={onCelebrate} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-100/25 bg-gradient-to-r from-sky-400/20 to-cyan-100/10 px-3 py-2 text-[10px] font-bold text-cyan-50"><Hammer className="h-3.5 w-3.5" /> Собрать</button>
    </SheetCard>
    <SheetCard>
      <h3 className="mb-2.5 text-[10px] font-bold tracking-wide text-sky-50">АКСЕССУАРЫ</h3>
      <div className="grid grid-cols-4 gap-2">{gear.map((item) => <div key={item.id} className="flex flex-col items-center rounded-xl border border-sky-100/10 bg-slate-950/25 px-1 py-2"><span className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconGlass}`}><img src={item.icon} alt="" className="h-10 w-10 object-contain" /></span><span className="mt-1 text-center text-[8px] leading-tight text-slate-300">{item.shortLabel}</span></div>)}</div>
    </SheetCard>
  </div>;
}

function StatsSheet({ stats, chart, maxChart, period, setPeriod, percent, activeScheme }: {
  stats: { done: { crosses: number; backstitches: number; frenchKnots: number; beads: number }; streak: number; speed: number; bestDay: number; finishes: number };
  chart: { key: string; label: string; value: number }[];
  maxChart: number;
  period: Period;
  setPeriod: (period: Period) => void;
  percent: (value: number) => number;
  activeScheme?: string;
}) {
  return <div className="space-y-3">
    <SheetCard>
      <div className="mb-2.5 flex items-center justify-between"><h3 className="text-[10px] font-bold tracking-wide text-sky-50">АКТИВНОСТЬ</h3><div className="flex rounded-full border border-white/10 bg-slate-950/35 p-0.5">{(['week', 'month'] as const).map((value) => <button key={value} onClick={() => setPeriod(value)} className={`rounded-full px-2.5 py-1 text-[9px] font-semibold ${period === value ? 'bg-cyan-100/20 text-cyan-50' : 'text-slate-400'}`}>{value === 'week' ? 'Неделя' : 'Месяц'}</button>)}</div></div>
      <div className="grid grid-cols-3 gap-1.5">{[[fmt(stats.done.crosses), 'Крестиков'], [`${stats.streak} дн.`, 'Стрик'], [fmt(stats.speed), 'В день']].map(([value, label]) => <div key={label} className="rounded-xl border border-sky-100/10 bg-slate-950/25 px-1.5 py-2 text-center"><p className="truncate text-[13px] font-bold tabular-nums text-cyan-50">{value}</p><p className="mt-0.5 text-[8px] text-slate-400">{label}</p></div>)}</div>
      <div className="mt-3 rounded-xl border border-sky-100/10 bg-[#091724]/75 px-2.5 pb-2 pt-2.5"><p className="mb-1.5 text-[8px] uppercase tracking-wide text-slate-400">Стежков в день</p><div className={`flex h-[78px] items-end gap-1 ${period === 'month' ? 'overflow-x-auto' : ''}`}>{chart.map((day) => <div key={day.key} title={`${day.key}: ${fmt(day.value)}`} className={`flex h-full min-w-0 flex-1 flex-col items-center justify-end ${period === 'month' ? 'min-w-[8px]' : ''}`}><span className="mb-1 w-full rounded-t-sm bg-gradient-to-t from-sky-500 via-cyan-300 to-white shadow-[0_0_9px_rgba(103,232,249,0.45)]" style={{ height: `${day.value ? Math.max(4, day.value / maxChart * 53) : 2}px`, opacity: day.value ? 1 : 0.15 }} /><span className="h-2 text-[7px] text-slate-500">{day.label}</span></div>)}</div></div>
    </SheetCard>
    <SheetCard>
      <h3 className="mb-2 text-[10px] font-bold tracking-wide text-sky-50">ВИДЫ СТЕЖКОВ</h3>
      <div className="space-y-2">{[['Крест', stats.done.crosses], ['Бэкстич', stats.done.backstitches], ['Узелки', stats.done.frenchKnots]].map(([label, value]) => <div key={label} className="flex items-center gap-2"><span className="w-[70px] text-[9px] text-slate-300">{label}</span><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-950/80"><div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-100 shadow-[0_0_8px_rgba(103,232,249,0.6)]" style={{ width: `${percent(Number(value))}%` }} /></div><span className="w-[64px] text-right text-[9px] tabular-nums text-slate-300">{fmt(Number(value))} · {percent(Number(value))}%</span></div>)}</div>
      {activeScheme && <p className="mt-2 text-[8px] text-slate-500">Активная схема турнира: {activeScheme}</p>}
      <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-white/10 pt-2.5"><MiniRecord label="Рекорд дня" value={`${fmt(stats.bestDay)} стежков`} /><MiniRecord label="Финиши" value={String(stats.finishes)} /></div>
    </SheetCard>
  </div>;
}

function MiniRecord({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-sky-100/10 bg-slate-950/25 px-2.5 py-2"><p className="text-[8px] text-slate-400">{label}</p><p className="mt-0.5 text-[10px] font-bold text-slate-100">{value}</p></div>;
}

function WardrobeSheet() {
  return <SheetCard>
    <div className="flex items-center gap-3"><div className={`flex h-[62px] w-[62px] shrink-0 items-center justify-center rounded-2xl ${iconGlass}`}><img src="/icons/details.png" alt="" className="h-14 w-14 object-contain" /></div><div><p className="text-xs font-bold text-slate-100">Кокошник мастерицы</p><p className="mt-1 text-[9px] text-slate-400">Зимний образ Вьюны · экипирован</p></div><Check className="ml-auto h-4 w-4 text-cyan-100" /></div>
    <p className="mt-3 text-[9px] leading-relaxed text-slate-400">Новые образы и аксессуары появятся в коллекции наград.</p>
  </SheetCard>;
}
