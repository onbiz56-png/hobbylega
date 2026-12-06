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
import { countStitched } from '@/lib/store';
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
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#0c1624] text-slate-100 font-montserrat">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_10%,rgba(108,175,222,0.24),transparent_48%),linear-gradient(180deg,#0c1624_0%,#13253a_52%,#0a1421_100%)]" />
      <img src="/heroes/winter-forest.svg" alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-45 blur-[2px]" />
      <div className="absolute inset-0 bg-[#0c1624]/25" />

      <main className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col overflow-y-auto px-3 pb-[max(14px,env(safe-area-inset-bottom))] pt-[max(12px,env(safe-area-inset-top))]">
        <header className="-mx-3 mb-4 flex min-h-[70px] items-center gap-2 rounded-b-2xl border-x border-b border-sky-100/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/85 px-3 py-2 shadow-[0_8px_25px_rgba(0,0,0,0.24)] backdrop-blur-xl">
          <button onClick={onBack} aria-label="Назад" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-sky-100/15 text-sky-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_5px_14px_rgba(0,0,0,0.18)] backdrop-blur-md"><ArrowLeft className="h-5 w-5" /></button>
          <h1 className="min-w-0 flex-1 truncate font-hero text-[27px] font-semibold leading-none text-sky-50">Мои героини</h1>
          <div className="flex min-w-[112px] flex-col gap-1">
            <Resource icon={<Grid3X3 className="h-3.5 w-3.5" />} value={`${format(crossTotal)} кр.`} />
            <Resource icon={<Spool className="h-3.5 w-3.5" />} value={`${threadTotal} нитей`} />
          </div>
          <button onClick={() => setSettingsOpen((open) => !open)} aria-label="Настройки героинь" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-sky-100/15 text-sky-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_5px_14px_rgba(0,0,0,0.18)] backdrop-blur-md"><Settings className="h-5 w-5" /></button>
        </header>

        {settingsOpen && <div className="absolute right-3 top-[84px] z-40 flex items-center gap-2 rounded-xl border border-sky-100/25 bg-[#13283d]/90 px-3 py-2 text-[10px] text-sky-50 shadow-xl backdrop-blur-xl"><span>Коллекция героинь · Россия</span><button onClick={() => setSettingsOpen(false)} aria-label="Закрыть настройки"><X className="h-3.5 w-3.5" /></button></div>}

        <nav className="mb-3 grid grid-cols-3 gap-2" aria-label="Коллекции героинь">
          <button className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-cyan-100/55 bg-gradient-to-b from-cyan-200/45 via-sky-300/30 to-sky-400/20 text-[12px] font-bold text-white shadow-[0_0_18px_rgba(103,232,249,0.28),inset_0_1px_0_rgba(255,255,255,0.4)] backdrop-blur-lg"><span className="text-[9px]">✦</span> Россия 1/3</button>
          {(['Япония', 'Франция'] as const).map((country) => <button key={country} onClick={() => showToast('Скоро откроется в новых сезонах')} className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[#172536]/60 text-[12px] font-semibold text-slate-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-md">{country}<LockKeyhole className="h-3.5 w-3.5" /></button>)}
        </nav>

        <section className="relative mb-1 h-[min(44dvh,370px)] min-h-[285px] touch-pan-y" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { startX.current = null; }} aria-label="Карусель героинь">
          {heroes.map((item, index) => {
            let offset = index - heroIndex;
            if (offset > 1) offset -= heroes.length;
            if (offset < -1) offset += heroes.length;
            const center = offset === 0;
            const isUnlocked = item.id === 'vyuna';
            const cardImage = isUnlocked && center && selectedStage === 1 ? '/embroiderer-portrait.jpeg' : '/heroes/vyuna-full.jpg';
            const frameTint = item.tint === 'emerald' ? 'border-emerald-200/65 shadow-[0_0_25px_rgba(16,185,129,0.22)]' : item.tint === 'rose' ? 'border-rose-200/65 shadow-[0_0_25px_rgba(244,63,94,0.22)]' : 'border-sky-100/75 shadow-[0_0_28px_rgba(125,211,252,0.35)]';
            return <button key={item.id} onClick={() => { if (!center) { setSelectedHero(item.id); setSelectedStage(2); } else if (!isUnlocked) showToast(item.condition); }} className={`absolute left-1/2 top-0 overflow-hidden rounded-[22px] border-[2px] ${frameTint} bg-gradient-to-b from-[#263b53]/70 to-[#0c1928]/90 transition-all duration-300 ${center ? 'z-20 h-full w-[67%] opacity-100' : 'z-10 top-7 h-[86%] w-[58%] opacity-80'}`} style={{ transform: `translateX(calc(-50% + ${offset * 72}%)) scale(${center ? 1 : 0.86})` }} aria-label={`${item.name}${isUnlocked ? '' : ', закрыта'}`}>
              <img src={cardImage} onError={(event) => { event.currentTarget.src = '/heroes/vyuna-full.jpg'; }} alt="" className={`absolute inset-0 h-full w-full object-cover object-[center_15%] ${isUnlocked ? 'brightness-[0.92]' : 'brightness-[0.16] grayscale'}`} />
              <div className={`absolute inset-0 ${isUnlocked ? 'bg-gradient-to-b from-sky-950/10 via-transparent to-[#091521]/85' : item.tint === 'emerald' ? 'bg-emerald-950/40' : 'bg-rose-950/45'}`} />
              {center && isUnlocked && <>
                <div className="absolute left-3 top-3 z-10 flex flex-col gap-1.5"><span className="flex items-center gap-1 rounded-lg border border-white/25 bg-slate-950/45 px-2 py-1 text-[10px] font-semibold backdrop-blur-md"><Star className="h-3.5 w-3.5 fill-sky-100 text-sky-100" /> 4/5</span><span className="rounded-lg border border-white/25 bg-slate-950/45 px-2 py-1 text-left text-[10px] backdrop-blur-md">Ур. 12</span></div>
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
        <div className="mb-3 flex items-center justify-center gap-2" aria-label="Положение в карусели">{heroes.map((item) => <button key={item.id} onClick={() => { setSelectedHero(item.id); setSelectedStage(2); }} aria-label={`Выбрать ${item.name}`} className={`h-2.5 rounded-full transition-all ${selectedHero === item.id ? 'w-5 bg-sky-100 shadow-[0_0_10px_rgba(186,230,253,0.9)]' : 'w-2.5 bg-slate-400/40'}`} />)}</div>

        <section className="mb-3 rounded-2xl border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-3 shadow-[0_12px_30px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-md">
          <h2 className="mb-2 font-display text-[13px] font-bold tracking-[0.08em] text-sky-50">СТУПЕНИ И ГАРДЕРОБ</h2>
          <div className="grid grid-cols-3 gap-2">
            {stageNames.map((name, index) => {
              const stage = (index + 1) as HeroStage;
              const locked = stage === 3 || !unlockedHero;
              const selected = stage === selectedStage && unlockedHero;
              return <button key={name} onClick={() => setSelectedStage(stage)} className={`relative flex min-h-[112px] flex-col items-center justify-center overflow-hidden rounded-2xl border px-1.5 py-2 text-center transition ${selected ? 'border-sky-300 bg-gradient-to-b from-sky-200/25 to-sky-400/10 shadow-[0_0_18px_rgba(125,211,252,0.28)]' : locked ? 'border-white/10 bg-slate-950/35 text-slate-500' : 'border-sky-100/20 bg-gradient-to-b from-slate-700/65 to-slate-900/60 text-slate-200'}`}>
                {stage === 1 && unlockedHero && <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full border border-white/20 bg-slate-950/30"><Check className="h-3 w-3 text-cyan-100" /></span>}
                {stage === 3 && <span className="absolute right-1.5 top-1.5 rounded-full border border-white/10 bg-slate-950/45 px-1.5 py-0.5 text-[8px] text-cyan-100/75">1/3</span>}
                {locked && <LockKeyhole className="absolute top-7 h-5 w-5 text-slate-300/75" />}
                <span className={`font-hero text-[26px] leading-none ${locked ? 'opacity-30' : selected ? 'text-cyan-100' : 'text-sky-100/80'}`}>{['I', 'II', 'III'][index]}</span>
                <span className="mt-2 text-[9px] font-semibold leading-tight">{name}</span>
              </button>;
            })}
          </div>
        </section>

        <button disabled={!canChoose} onClick={() => onChoose({ heroId: selectedHero, stage: selectedStage })} className={`relative mt-auto flex min-h-[52px] w-full items-center justify-center overflow-hidden rounded-2xl border px-3 text-center text-[14px] font-extrabold tracking-[0.05em] shadow-[0_0_25px_rgba(125,211,252,0.28),inset_0_2px_4px_rgba(255,255,255,0.55)] transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-65 ${canChoose ? 'border-[#dcf8ff]/90 bg-gradient-to-b from-[#c4f4ff] via-[#85dcf7] to-[#5cbce3] text-[#0c2740]' : 'border-white/20 bg-gradient-to-b from-slate-500/30 to-slate-900/50 text-slate-300'}`}>
          {canChoose ? <><span className="absolute left-3 text-white/80">✧</span>ВЫБРАТЬ В ПРОФИЛЬ<span className="absolute right-3 text-white/80">✧</span></> : condition}
        </button>
      </main>
      {toast && <div role="status" className="fixed bottom-5 left-1/2 z-[60] w-[min(90vw,360px)] -translate-x-1/2 rounded-xl border border-sky-100/25 bg-[#13283d]/95 px-4 py-3 text-center text-xs text-sky-50 shadow-xl backdrop-blur-xl">{toast}</div>}
    </div>
  );
}

function Resource({ icon, value }: { icon: ReactNode; value: string }) {
  return <div className="flex items-center justify-between gap-1.5 rounded-full border border-sky-100/15 bg-slate-950/35 px-2.5 py-1 text-[10px] text-sky-50/90 shadow-inner backdrop-blur-md"><span className="text-sky-100">{icon}</span><span className="whitespace-nowrap tabular-nums">{value}</span></div>;
}
