import { useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Grid3X3,
  LockKeyhole,
  Settings,
  Spool,
  Star,
  X,
} from 'lucide-react';
import { countStitched, levelInfo } from '@/lib/store';
import type { HeroId, HeroSelection, HeroStage, Scheme } from '@/lib/store';

interface Props {
  schemes: Scheme[];
  selection: HeroSelection;
  onBack: () => void;
  onChoose: (selection: HeroSelection) => void;
}

const heroes: { id: HeroId; name: string; rank: string; tint: string; condition: string }[] = [
  { id: 'zlata', name: 'Злата', rank: 'Рукодельница', tint: 'emerald', condition: 'Откроется вместе с коллекцией «Япония»' },
  { id: 'vyuna', name: 'Вьюна', rank: 'Мастерица', tint: 'ice', condition: '' },
  { id: 'yaroslava', name: 'Ярослава', rank: 'Рукодельница', tint: 'rose', condition: 'Откроется вместе с коллекцией «Франция»' },
];
const stageNames = ['Рукодельница', 'Мастерица', 'Легенда'];

function format(value: number) {
  return value.toLocaleString('ru-RU');
}

export function HeroesScreen({ schemes, selection, onBack, onChoose }: Props) {
  const [selectedHero, setSelectedHero] = useState<HeroId>(selection.heroId);
  const [selectedStage, setSelectedStage] = useState<HeroStage>(selection.stage);
  const [toast, setToast] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const startX = useRef<number | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const crossTotal = schemes.reduce((sum, scheme) => sum + countStitched(scheme), 0);
  const profileLevel = levelInfo(crossTotal);
  const starCount = Math.max(1, Math.min(5, Math.ceil(Math.max(profileLevel.progress, 0.08) * 5)));
  const threadTotal = new Set(schemes.flatMap((scheme) => scheme.colors
    .filter((color) => color.count > 0)
    .map((color) => color.blend?.length
      ? color.blend.map((part) => `${part.brand}-${part.number}-${part.strands}`).join('+')
      : `${color.brand ?? 'DMC'}-${color.number ?? color.hex}`))).size;
  const heroIndex = heroes.findIndex((hero) => hero.id === selectedHero);
  const hero = heroes[heroIndex] ?? heroes[1];
  const unlockedHero = hero.id === 'vyuna';
  const unlockedStage = unlockedHero && selectedStage < 3;
  const canChoose = unlockedHero && unlockedStage;
  const condition = !unlockedHero ? hero.condition : 'Нужна Высшая лига и 3/3 осколка Посоха';
  const palette = hero.id === 'zlata'
    ? { glow: 'rgba(45, 151, 115, 0.25)', filter: 'hue-rotate(78deg) saturate(0.8)', frame: 'border-emerald-200/70 shadow-[0_0_30px_rgba(16,185,129,0.28)]', wash: 'rgba(20,83,62,0.24)' }
    : hero.id === 'yaroslava'
      ? { glow: 'rgba(211, 75, 91, 0.23)', filter: 'hue-rotate(305deg) saturate(0.85)', frame: 'border-rose-200/70 shadow-[0_0_30px_rgba(244,63,94,0.26)]', wash: 'rgba(120,25,48,0.25)' }
      : selectedStage === 1
        ? { glow: 'rgba(194, 145, 105, 0.26)', filter: 'sepia(0.18) saturate(0.88)', frame: 'border-amber-100/70 shadow-[0_0_30px_rgba(226,185,134,0.25)]', wash: 'rgba(111,71,44,0.22)' }
        : selectedStage === 3
          ? { glow: 'rgba(139, 125, 220, 0.22)', filter: 'hue-rotate(18deg) saturate(0.8)', frame: 'border-violet-200/65 shadow-[0_0_30px_rgba(139,92,246,0.22)]', wash: 'rgba(59,42,104,0.23)' }
          : { glow: 'rgba(108, 175, 222, 0.27)', filter: 'none', frame: 'border-sky-100/75 shadow-[0_0_32px_rgba(125,211,252,0.35)]', wash: 'rgba(33,87,131,0.2)' };

  const showToast = (message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2600);
  };

  const moveHero = (direction: -1 | 1) => {
    setSelectedHero((current) => {
      const index = heroes.findIndex((item) => item.id === current);
      return heroes[(index + direction + heroes.length) % heroes.length].id;
    });
    setSelectedStage(2);
  };

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    startX.current = event.clientX;
  };
  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (startX.current === null) return;
    const delta = event.clientX - startX.current;
    if (Math.abs(delta) > 45) moveHero(delta < 0 ? 1 : -1);
    startX.current = null;
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto overscroll-y-contain bg-[#0c1624] text-slate-100 font-montserrat visual-safe-scroll">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#0c1624_0%,#13253a_52%,#0a1421_100%)]" />
      <div className="absolute inset-0 transition-colors duration-500" style={{ background: `radial-gradient(ellipse at 50% 30%, ${palette.glow} 0%, transparent 57%)` }} />
      <img src="/heroes/winter-forest.svg" alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-45 blur-[2px] transition-all duration-500" style={{ filter: `${palette.filter} blur(2px)` }} />
      <div className="absolute inset-0 bg-[#0c1624]/20 transition-colors duration-500" />

      <main className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-3 pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(12px,env(safe-area-inset-top))]">
        <header className="relative z-30 -mx-3 mb-5 flex min-h-[70px] items-center gap-2 rounded-b-2xl border-x border-b border-sky-100/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/85 px-3 py-2 shadow-[0_8px_25px_rgba(0,0,0,0.24)]">
          <button onClick={onBack} aria-label="Назад" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-[#0c1624]/55 text-sky-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_5px_14px_rgba(0,0,0,0.18)] backdrop-blur-md"><ArrowLeft className="h-5 w-5" /></button>
          <h1 className="min-w-0 flex-1 truncate font-hero text-[27px] font-semibold leading-none text-sky-50">Мои героини</h1>
          <div className="flex min-w-[112px] flex-col gap-1">
            <Resource icon={<Grid3X3 className="h-3.5 w-3.5" />} value={`${format(crossTotal)} кр.`} />
            <Resource icon={<Spool className="h-3.5 w-3.5" />} value={`${threadTotal} нитей`} />
          </div>
          <button onClick={() => setSettingsOpen((open) => !open)} aria-label="Настройки героинь" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-[#0c1624]/55 text-sky-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_5px_14px_rgba(0,0,0,0.18)] backdrop-blur-md"><Settings className="h-5 w-5" /></button>
        </header>

        {settingsOpen && <div className="absolute right-3 top-[84px] z-40 flex items-center gap-2 rounded-xl border border-sky-100/25 bg-[#13283d]/90 px-3 py-2 text-[10px] text-sky-50 shadow-xl backdrop-blur-xl"><span>Коллекция героинь · Россия</span><button onClick={() => setSettingsOpen(false)} aria-label="Закрыть настройки"><X className="h-3.5 w-3.5" /></button></div>}

        <nav className="mb-5 grid grid-cols-3 gap-2.5" aria-label="Коллекции героинь">
          <button className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-cyan-100/55 bg-gradient-to-b from-cyan-200/45 via-sky-300/30 to-sky-400/20 text-[12px] font-bold text-white shadow-[0_0_18px_rgba(103,232,249,0.28),inset_0_1px_0_rgba(255,255,255,0.4)] backdrop-blur-lg"><span className="text-[9px]">✦</span> Россия 1/3</button>
          {(['Япония', 'Франция'] as const).map((country) => <button key={country} onClick={() => showToast('Скоро откроется в новых сезонах')} className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[#172536]/60 text-[12px] font-semibold text-slate-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md">{country}<LockKeyhole className="h-3.5 w-3.5" /></button>)}
        </nav>

        <section className="relative mb-2 h-[min(45dvh,380px)] min-h-[300px] touch-pan-y" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { startX.current = null; }} aria-label="Карусель героинь">
          {heroes.map((item, index) => {
            let offset = index - heroIndex;
            if (offset > 1) offset -= heroes.length;
            if (offset < -1) offset += heroes.length;
            const center = offset === 0;
            const isUnlocked = item.id === 'vyuna';
            const cardImage = isUnlocked && center && selectedStage === 1 ? '/embroiderer-portrait.jpeg' : '/heroes/vyuna-stage-2.jpeg';
            const frameTint = center ? palette.frame : item.tint === 'emerald' ? 'border-emerald-200/65 shadow-[0_0_25px_rgba(16,185,129,0.22)]' : item.tint === 'rose' ? 'border-rose-200/65 shadow-[0_0_25px_rgba(244,63,94,0.22)]' : 'border-sky-100/75 shadow-[0_0_28px_rgba(125,211,252,0.35)]';
            return <button key={item.id} onClick={() => { if (!center) { setSelectedHero(item.id); setSelectedStage(2); } else if (!isUnlocked) showToast(item.condition); }} className={`absolute left-1/2 top-0 overflow-hidden rounded-[22px] border-[2px] ${frameTint} transition-all duration-300 ${center ? 'z-20 h-full w-[67%] opacity-100' : 'z-10 top-7 h-[86%] w-[58%] opacity-80'}`} style={{ transform: `translateX(calc(-50% + ${offset * 72}%)) scale(${center ? 1 : 0.86})`, backgroundColor: center ? palette.wash : '#122237' }} aria-label={`${item.name}${isUnlocked ? '' : ', закрыта'}`}>
              <img src={cardImage} onError={(event) => { event.currentTarget.src = '/heroes/vyuna-stage-2.jpeg'; }} alt="" className={`absolute inset-0 h-full w-full object-cover object-[center_15%] transition-all duration-500 ${isUnlocked ? 'brightness-[0.92]' : 'brightness-[0.16] grayscale'}`} />
              <div className={`absolute inset-0 transition-colors duration-500 ${isUnlocked ? selectedStage === 1 && center ? 'bg-gradient-to-b from-amber-900/10 via-amber-950/0 to-[#251812]/80' : selectedStage === 3 && center ? 'bg-gradient-to-b from-violet-950/20 via-slate-900/15 to-[#0b1020]/85' : 'bg-gradient-to-b from-sky-950/10 via-transparent to-[#091521]/85' : item.tint === 'emerald' ? 'bg-emerald-950/40' : 'bg-rose-950/45'}`} />
              {center && isUnlocked && <>
                <div className="absolute left-3 top-3 z-10 flex flex-col gap-1.5"><span className="flex items-center gap-1 rounded-lg border border-white/25 bg-slate-950/45 px-2 py-1 text-[10px] font-semibold backdrop-blur-md"><Star className="h-3.5 w-3.5 fill-sky-100 text-sky-100" /> {starCount}/5</span><span className="rounded-lg border border-white/25 bg-slate-950/45 px-2 py-1 text-left text-[10px] backdrop-blur-md">{profileLevel.name}</span></div>
                <span className="absolute right-2.5 top-2.5 z-10 h-3 w-3 rounded-full bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.85)]" />
              </>}
              {!isUnlocked && <span className="absolute inset-0 z-10 flex items-center justify-center"><span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-slate-900/40 text-sky-100/80 backdrop-blur-md"><LockKeyhole className="h-5 w-5" /></span></span>}
              {center && !isUnlocked && <div className="absolute inset-x-3 bottom-16 z-20 rounded-xl border border-white/20 bg-slate-950/55 px-3 py-2 text-[10px] leading-snug text-center text-slate-100 backdrop-blur-md">{item.condition}</div>}
              <div className="absolute inset-x-2 bottom-2 z-20 rounded-xl border border-white/30 bg-slate-900/55 px-2 py-2 text-center font-hero text-[17px] leading-tight text-white shadow-lg backdrop-blur-md">{item.name}{center && isUnlocked ? ` · ${stageNames[selectedStage - 1]} ${selectedStage === 1 ? 'I' : selectedStage === 2 ? 'II' : 'III'}` : ''}</div>
            </button>;
          })}
          <button onClick={() => moveHero(-1)} aria-label="Предыдущая героиня" className="absolute left-0 top-1/2 z-30 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-slate-950/35 text-white/80 backdrop-blur-md"><ChevronLeft className="h-4 w-4" /></button>
          <button onClick={() => moveHero(1)} aria-label="Следующая героиня" className="absolute right-0 top-1/2 z-30 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-slate-950/35 text-white/80 backdrop-blur-md"><ChevronRight className="h-4 w-4" /></button>
        </section>
        <div className="mb-5 flex items-center justify-center gap-2.5" aria-label="Положение в карусели">{heroes.map((item) => <button key={item.id} onClick={() => { setSelectedHero(item.id); setSelectedStage(2); }} aria-label={`Выбрать ${item.name}`} className={`h-2.5 rounded-full transition-all ${selectedHero === item.id ? 'w-5 bg-sky-100 shadow-[0_0_10px_rgba(186,230,253,0.9)]' : 'w-2.5 bg-slate-400/40'}`} />)}</div>

        <section className="mb-5 rounded-2xl border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-4 shadow-[0_12px_30px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-md" style={{ boxShadow: `0 12px 30px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.1), 0 0 24px ${palette.glow}` }}>
          <h2 className="mb-3 font-display text-[13px] font-bold tracking-[0.08em] text-sky-50">СТУПЕНИ И ГАРДЕРОБ</h2>
          <div className="grid grid-cols-3 gap-3">
            {stageNames.map((name, index) => {
              const stage = (index + 1) as HeroStage;
              const locked = stage === 3 || !unlockedHero;
              const selected = stage === selectedStage && unlockedHero;
              const preview = stage === 1 ? '/embroiderer-portrait.jpeg' : '/heroes/vyuna-stage-2.jpeg';
              const selectedFrame = stage === 1 ? 'border-amber-200/75 shadow-[0_0_18px_rgba(226,185,134,0.3)]' : stage === 2 ? 'border-sky-300 shadow-[0_0_18px_rgba(125,211,252,0.36)]' : 'border-violet-200/65 shadow-[0_0_18px_rgba(139,92,246,0.25)]';
              return <button key={name} onClick={() => setSelectedStage(stage)} className={`relative flex min-h-[128px] flex-col overflow-hidden rounded-2xl border text-center transition-all duration-300 ${selected ? selectedFrame : locked ? 'border-white/10 shadow-inner' : 'border-sky-100/20 shadow-inner'}`} style={{ background: selected ? `linear-gradient(180deg, ${palette.wash}, rgba(13,25,39,.94))` : 'linear-gradient(180deg, rgba(36,54,73,.78), rgba(12,23,36,.88))' }}>
                <div className="relative h-[76px] w-full overflow-hidden">
                  <img src={preview} alt="" className={`h-full w-full object-cover object-top transition-all duration-500 ${locked ? 'brightness-[0.24] grayscale' : selected ? 'brightness-90' : 'brightness-[0.62]'}`} />
                  <div className="absolute inset-0 bg-gradient-to-b from-slate-950/15 via-transparent to-[#101b29]/90" />
                  {locked && <span className="absolute inset-0 flex items-center justify-center text-slate-100/75"><LockKeyhole className="h-4 w-4" /></span>}
                  {stage === 1 && unlockedHero && <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-white/30 bg-slate-950/40"><Check className="h-3 w-3 text-cyan-100" /></span>}
                  {stage === 3 && <span className="absolute right-1.5 top-1.5 rounded-full border border-white/20 bg-slate-950/60 px-1.5 py-0.5 text-[8px] text-cyan-100/85">1/3</span>}
                </div>
                <span className={`mt-1.5 font-hero text-[19px] leading-none ${locked ? 'text-slate-400' : selected ? 'text-cyan-100' : 'text-sky-100/85'}`}>{['I', 'II', 'III'][index]}</span>
                <span className="mb-2 mt-1 text-[8px] font-semibold leading-tight text-slate-200">{name}</span>
              </button>;
            })}
          </div>
        </section>

        <button disabled={!canChoose} onClick={() => onChoose({ heroId: selectedHero, stage: selectedStage })} className={`relative mt-auto flex min-h-[52px] w-full items-center justify-center overflow-hidden rounded-2xl border px-3 text-center text-[14px] font-extrabold tracking-[0.05em] shadow-[0_0_25px_rgba(125,211,252,0.28),inset_0_2px_4px_rgba(255,255,255,0.55)] transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65 ${canChoose ? 'border-[#dcf8ff]/90 bg-gradient-to-b from-[#c4f4ff] via-[#85dcf7] to-[#5cbce3] text-[#0c2740]' : 'border-white/20 bg-gradient-to-b from-slate-500/30 to-slate-900/50 text-slate-300'}`}>
          {canChoose ? <><span className="absolute left-3 text-white/80">✧</span>ВЫБРАТЬ В ПРОФИЛЬ<span className="absolute right-3 text-white/80">✧</span></> : condition}
        </button>
      </main>
      {toast && <div role="status" className="fixed left-1/2 z-[60] w-[min(90vw,360px)] -translate-x-1/2 rounded-xl visual-bottom-toast border border-sky-100/25 bg-[#13283d]/95 px-4 py-3 text-center text-xs text-sky-50 shadow-xl backdrop-blur-xl">{toast}</div>}
    </div>
  );
}

function Resource({ icon, value }: { icon: ReactNode; value: string }) {
  return <div className="flex items-center justify-between gap-1.5 rounded-full border border-sky-100/15 bg-[#0c1624]/55 px-2.5 py-1 text-[10px] text-sky-50/90 shadow-inner backdrop-blur-md"><span className="text-sky-100">{icon}</span><span className="whitespace-nowrap tabular-nums">{value}</span></div>;
}
