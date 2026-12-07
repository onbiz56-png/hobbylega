import {
  Award,
  Grid3X3,
  Settings,
  Snowflake,
  Spool,
  Star,
  Shirt,
  UsersRound,
} from 'lucide-react';
import { countStitched, levelInfo, schemeStitchScore } from '@/lib/store';
import type { HeroSelection, Scheme, UserProfile } from '@/lib/store';
import { useSeasonTheme } from '@/lib/season';
import { CelebrationModal } from '@/screens/CelebrationModal';


interface Props {
  user: UserProfile;
  schemes: Scheme[];
  onOpenTournament: () => void;
  onOpenSchemes: () => void;
  onOpenStats: () => void;
  heroSelection: HeroSelection;
  heroSelectionChange: { previous: HeroSelection; current: HeroSelection } | null;
  onDismissHeroCelebration: () => void;
  onOpenDetails: () => void;
  onOpenHeroes: () => void;
}

const vyunaLevelOneWorkshop = [
  { id: 'hoop', icon: '/workshop/level-1/embroidery-hoop.webp', title: 'Пяльцы', subtitle: 'с вышивкой' },
  { id: 'scissors', icon: '/workshop/level-1/scissors.webp', title: 'Ножницы', subtitle: 'для рукоделия' },
  { id: 'thread', icon: '/workshop/level-1/thread-spool.webp', title: 'Нитки', subtitle: 'мулине' },
  { id: 'needle-case', icon: '/workshop/level-1/wooden-spool.webp', title: 'Футляр', subtitle: 'для игл' },
];

const vyunaLevelTwoWorkshop = [
  { id: 'stand', icon: '/workshop/embroidery-stand.png', title: 'Настольный', subtitle: 'станок' },
  { id: 'scissors', icon: '/workshop/scissors.png', title: 'Ножницы', subtitle: 'цапли' },
  { id: 'magnet', icon: '/workshop/snowflake.png', title: 'Магнит-', subtitle: 'игольник' },
  { id: 'lamp', icon: '/workshop/lamp.png', title: 'Лампа для', subtitle: 'рукоделия' },
];

export function ProfileScreen({
  user,
  schemes,
  onOpenTournament,
  onOpenSchemes,
  onOpenStats,
  heroSelection,
  heroSelectionChange,
  onDismissHeroCelebration,
  onOpenDetails,
  onOpenHeroes,
}: Props) {
  const season = useSeasonTheme();
  const totalStitches = schemes.reduce((sum, scheme) => sum + schemeStitchScore(scheme), 0);
  const level = levelInfo(totalStitches);
  const xp = Math.round(totalStitches);
  const crossCount = schemes.reduce((sum, scheme) => sum + countStitched(scheme), 0);
  const leaguePct = Math.min(100, (xp / 1200) * 100);
  const rankLevel = Math.max(1, Math.floor(totalStitches / 1000) + 1);
  const starCount = Math.max(1, Math.min(5, Math.ceil(Math.max(level.progress, 0.08) * 5)));
  const activeHeroName = heroSelection.heroId === 'vyuna' ? 'Вьюна' : heroSelection.heroId === 'zlata' ? 'Злата' : 'Ярослава';
  const activeHeroRank = heroSelection.stage === 1 ? 'Рукодельница I' : heroSelection.stage === 2 ? 'Мастерица II' : 'Легенда III';
  const workshopItems = heroSelection.heroId === 'vyuna' && heroSelection.stage === 1
    ? vyunaLevelOneWorkshop
    : vyunaLevelTwoWorkshop;

  const threadCount = new Set(
    schemes.flatMap((scheme) =>
      scheme.colors
        .filter((color) => color.count > 0)
        .map((color) =>
          color.blend?.length
            ? color.blend.map((part) => `${part.brand}-${part.number}-${part.strands}`).join('+')
            : `${color.brand ?? 'DMC'}-${color.number ?? color.hex}`
        )
    )
  ).size;
  const stageLabel = (stage: HeroSelection['stage']) => stage === 1 ? 'Рукодельница I' : stage === 2 ? 'Мастерица II' : 'Легенда III';
  const stageChanged = !!heroSelectionChange && heroSelectionChange.previous.heroId === heroSelectionChange.current.heroId && heroSelectionChange.previous.stage !== heroSelectionChange.current.stage;
  const celebration = heroSelectionChange ? {
    title: 'ПОЗДРАВЛЯЕМ!',
    subtitle: stageChanged ? 'Новая ступень выбрана' : 'Героиня выбрана в профиль',
    heroName: activeHeroName,
    heroTitle: activeHeroRank,
    heroImage: heroSelection.heroId === 'vyuna' ? heroSelection.stage === 1 ? '/embroiderer-portrait.jpeg' : '/heroes/vyuna-full.jpg' : '/hero-fullbody.jpeg',
    transitionLabel: stageChanged ? `${['I', 'II', 'III'][heroSelectionChange.previous.stage - 1]} → ${['I', 'II', 'III'][heroSelectionChange.current.stage - 1]}` : stageLabel(heroSelection.stage),
    stars: starCount,
    rewards: [
      { id: 'hero-selected', text: stageChanged ? `${activeHeroName}: ступень обновлена` : `${activeHeroName} выбрана в профиль` },
      { id: 'hero-stage', text: `Выбрана ступень: ${activeHeroRank}` },
      { id: 'profile-level', text: `Уровень участницы: ${level.name}` },
    ],
  } : null;

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#0b1927] text-slate-100">
      <div
        className="mx-auto max-w-[430px] rounded-b-[22px] border-b border-sky-100/15 bg-[#0b1927] bg-no-repeat pb-[calc(92px+env(safe-area-inset-bottom))] shadow-[0_18px_70px_rgba(0,0,0,0.45)]"
        style={{
          backgroundImage: `linear-gradient(180deg, rgba(7, 24, 39, 0.10) 0%, rgba(7, 24, 39, 0.24) 32%, rgba(7, 24, 39, 0.42) 64%, rgba(7, 24, 39, 0.58) 100%), url("${season.heroImage}")`,
          backgroundSize: '100% 100%, 100% auto',
          backgroundPosition: 'center, center top',
        }}
      >
        {/* Hero photo fades into the same full-page photograph below, without a hard seam. */}
        <section className="relative h-[min(52dvh,430px)] min-h-[340px] overflow-hidden">
          <img
            src={season.heroImage}
            alt="Вышивальщица за работой, с пяльцами и иглой в руках"
            className="absolute inset-0 h-full w-full object-cover object-top"
            style={{
              filter: 'brightness(0.86) saturate(0.9)',
              maskImage: 'linear-gradient(to bottom, black 0%, black 68%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 68%, transparent 100%)',
            }}
          />
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#071321]/35 to-transparent" />

          <div className="relative z-10 flex items-center justify-between gap-2 px-3 pt-3">
            <button
              onClick={onOpenTournament}
              className="flex min-w-0 items-center gap-2 rounded-2xl border border-white/35 bg-sky-100/20 px-2.5 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_5px_14px_rgba(0,0,0,0.18)] backdrop-blur-lg"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/45 bg-white/15 text-cyan-50">
                <Award className="h-5 w-5" />
              </span>
              <span className="min-w-0 text-left leading-tight">
                <span className="block truncate text-[11px] font-bold">Серебряная</span>
                <span className="block text-[10px] text-slate-300">лига</span>
              </span>
            </button>

            <div className="flex shrink-0 items-center gap-1.5">
              <div className="flex items-center gap-2 rounded-2xl border border-white/35 bg-sky-100/20 px-2.5 py-2 text-slate-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_5px_14px_rgba(0,0,0,0.18)] backdrop-blur-lg">
                <span className="flex items-center gap-1.5" title="Вышито крестиков">
                  <Grid3X3 className="h-4 w-4 text-sky-100" />
                  <span className="flex flex-col text-left leading-[1.05]">
                    <span className="text-[9px] text-white/70">крестики</span>
                    <span className="text-[11px] font-bold tabular-nums">{crossCount.toLocaleString('ru-RU')}</span>
                  </span>
                </span>
                <span className="h-6 w-px bg-white/30" />
                <span className="flex items-center gap-1.5" title="Использовано цветов нитей">
                  <Spool className="h-4 w-4 text-sky-100" />
                  <span className="flex flex-col text-left leading-[1.05]">
                    <span className="text-[9px] text-white/70">нити</span>
                    <span className="text-[11px] font-bold tabular-nums">{threadCount}</span>
                  </span>
                </span>
              </div>
              <button
                aria-label="Настройки"
                title="Настройки и статистика"
                onClick={onOpenStats}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/35 bg-sky-100/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_5px_14px_rgba(0,0,0,0.18)] backdrop-blur-lg transition hover:bg-sky-100/30"
              >
                <Settings className="h-[18px] w-[18px]" />
              </button>
            </div>
          </div>

          <div className="absolute left-3 top-[82px] z-10 flex flex-col gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-xl border border-white/40 bg-sky-100/20 px-2.5 py-1.5 text-xs font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] backdrop-blur-lg">
              <Star className="h-3.5 w-3.5 fill-sky-100 text-sky-100" /> {starCount}/5
            </span>
            <span className="rounded-xl border border-white/40 bg-sky-100/20 px-2.5 py-1.5 text-xs font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] backdrop-blur-lg">
              Ур. {rankLevel}
            </span>
          </div>

        </section>

        {/* Name and detail action sit at the bottom edge of the hero, like the reference. */}
        <div className="mx-3 mb-2.5 px-1">
          <div className="flex items-center justify-between gap-2">
            <h1 className="font-hero min-w-0 truncate text-[26px] font-semibold leading-none tracking-wide text-[#eef6ff] drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
              {user.name} · {level.name}
            </h1>
            <button
              onClick={onOpenDetails}
              className="flex shrink-0 items-center rounded-lg border border-sky-200/20 bg-[#18283b]/80 px-3 py-1.5 text-xs font-medium text-sky-100/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)] backdrop-blur-md transition active:scale-95"
            >
              В профиль →
            </button>
          </div>
          <div className="mt-2 flex flex-col items-start gap-1.5">
            <span className="min-w-0 truncate text-[10px] font-semibold text-cyan-100/85">{activeHeroName} · {activeHeroRank}</span>
            <div className="flex w-full items-center gap-1.5">
              <button onClick={onOpenHeroes} className="flex items-center gap-1 rounded-full border border-white/30 bg-sky-100/15 px-2.5 py-1.5 text-[9px] font-semibold text-sky-50 shadow-sm backdrop-blur-md"><UsersRound className="h-3 w-3" /> Сменить героиню</button>
              <button onClick={onOpenHeroes} className="flex items-center gap-1 rounded-full border border-white/30 bg-sky-100/15 px-2.5 py-1.5 text-[9px] font-semibold text-sky-50 shadow-sm backdrop-blur-md"><Shirt className="h-3 w-3" /> Гардероб</button>
            </div>
          </div>
        </div>

        {/* Workshop equipment */}
        <section className="mx-3 mb-3 rounded-2xl border border-sky-200/25 bg-gradient-to-b from-[#172536]/78 to-[#101b29]/82 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_24px_rgba(0,0,0,0.3)] backdrop-blur-xl">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-display text-[14px] font-bold tracking-wider text-[#dce8f5]">МОЯ МАСТЕРСКАЯ</h2>
            <span className="rounded-full border border-sky-200/25 bg-[#1e3147]/80 px-2.5 py-0.5 text-[11px] font-medium text-sky-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]">
              Крафт {Math.min(4, schemes.length)}/4
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2.5">
            {workshopItems.map((item) => (
              <div
                key={item.id}
                className="flex min-h-[122px] flex-col items-center justify-between rounded-xl border border-sky-200/35 bg-gradient-to-b from-[#304966]/70 via-[#1c2e44]/76 to-[#121e2e]/82 px-1.5 py-2.5 text-center shadow-[inset_0_2px_10px_rgba(186,230,253,0.22),0_4px_10px_rgba(0,0,0,0.3)]"
              >
                <div
                  className={`relative mb-1.5 flex h-[72px] w-full items-center justify-center ${item.icon.endsWith('.webp') ? 'overflow-hidden rounded-xl border border-sky-100/10 shadow-inner' : ''}`}
                  style={item.icon.endsWith('.webp') ? { backgroundColor: item.icon.includes('embroidery-hoop') ? '#0f1925' : '#0c1929' } : undefined}
                >
                  {item.id === 'lamp' && (
                    <span className="pointer-events-none absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300/35 blur-2xl" />
                  )}
                  <img
                    src={item.icon}
                    alt={item.title}
                    className={`relative h-[72px] w-[72px] object-contain ${
                      item.id === 'lamp'
                        ? 'drop-shadow-[0_0_14px_rgba(255,190,95,0.9)]'
                        : 'drop-shadow-[0_3px_6px_rgba(0,0,0,0.55)]'
                    }`}
                  />
                </div>
                <span className="text-[10px] font-medium leading-[1.15] text-[#d5e4f5]">
                  {item.title}<br />{item.subtitle}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* League progress */}
        <button
          onClick={onOpenTournament}
          className="mx-3 mb-3 block w-[calc(100%-1.5rem)] cursor-pointer rounded-2xl border border-sky-200/25 bg-gradient-to-b from-[#172536]/78 to-[#101b29]/82 p-4 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_24px_rgba(0,0,0,0.3)] backdrop-blur-xl transition active:scale-[0.99]"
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
              Серебряная · {xp.toLocaleString('ru-RU')} / 1 200 ОЛ
            </div>
          </div>
          <div className="mt-2 text-center text-[11px] font-medium text-slate-300/85">
            {season.championship} · {Math.min(3, schemes.length)}/3
          </div>
        </button>

      </div>
      <footer className="fixed inset-x-0 z-30 visual-bottom-action px-3">
        <div className="mx-auto max-w-[430px]">
          <button
            onClick={onOpenSchemes}
            className="relative flex h-[50px] w-full items-center justify-center overflow-hidden rounded-xl border border-[#dcf8ff]/90 bg-gradient-to-b from-[#c4f4ff] via-[#85dcf7] to-[#5cbce3] text-[17px] font-extrabold tracking-[0.12em] text-[#0c2740] shadow-[0_0_26px_rgba(125,211,252,0.55),inset_0_2px_4px_rgba(255,255,255,0.9),inset_0_-2px_6px_rgba(14,116,144,0.35)] transition active:scale-[0.98]"
          >
            <span aria-hidden="true" className="pointer-events-none absolute left-2.5 flex items-center gap-1 text-white/55">
              <Snowflake className="h-5 w-5" />
              <Snowflake className="h-3.5 w-3.5 opacity-70" />
            </span>
            <span className="relative z-10">ВЫШИВАТЬ</span>
            <span aria-hidden="true" className="pointer-events-none absolute right-2.5 flex items-center gap-1 text-white/55">
              <Snowflake className="h-3.5 w-3.5 opacity-70" />
              <Snowflake className="h-5 w-5" />
            </span>
          </button>
        </div>
      </footer>
      {celebration && <CelebrationModal isOpen onClose={onDismissHeroCelebration} {...celebration} />}
    </div>
  );
}
