import { useState } from 'react';
import {
  Award,
  Grid3X3,
  LogOut,
  Settings,
  Snowflake,
  Spool,
  Star,
  Shirt,
  UsersRound,
  X,
} from 'lucide-react';
import { applyWorkshopBonusesToLeague, countStitched, getLeagueWorkshopBonus, levelInfo, schemeStitchScore } from '@/lib/store';
import type { HeroSelection, Scheme, UserProfile, WorkshopItemId, WorkshopItemProgress } from '@/lib/store';
import { useSeasonTheme } from '@/lib/season';
import { CelebrationModal } from '@/screens/CelebrationModal';
import { getWorkshopItems } from '@/lib/workshop';



interface Props {
  user: UserProfile;
  schemes: Scheme[];
  workshopProgress: WorkshopItemProgress;
  accountStatus: string;
  cloudMode: boolean;
  onLogout: () => void;
  onToggleWorkshopItem: (id: WorkshopItemId) => void;
  onUpgradeWorkshopItem: (id: WorkshopItemId) => void;
  onOpenTournament: () => void;
  onOpenSchemes: () => void;
  onOpenStats: () => void;
  heroSelection: HeroSelection;
  heroSelectionChange: { previous: HeroSelection; current: HeroSelection } | null;
  onDismissHeroCelebration: () => void;
  onOpenDetails: () => void;
  onOpenHeroes: () => void;
}

export function ProfileScreen({
  user,
  schemes,
  workshopProgress,
  accountStatus,
  cloudMode,
  onLogout,
  onToggleWorkshopItem,
  onUpgradeWorkshopItem,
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
  const workshopItems = getWorkshopItems(heroSelection);
  const leagueBonuses = applyWorkshopBonusesToLeague({
    personalStitches: xp,
    teamStitches: 0,
    startAdvantageSeconds: 0,
    extraAttempts: 0,
  }, workshopProgress);
  const leagueXp = Math.round(leagueBonuses.personalStitches);
  const leaguePct = Math.min(100, (leagueXp / 1200) * 100);
  const [selectedWorkshopId, setSelectedWorkshopId] = useState<WorkshopItemId | null>(null);
  const selectedWorkshopItem = workshopItems.find((item) => item.id === selectedWorkshopId) ?? null;
  const selectedWorkshopLevel = selectedWorkshopItem ? (workshopProgress.levels?.[selectedWorkshopItem.id] ?? 1) : 1;
  const completedTournaments = workshopProgress.completedTournamentIds?.length ?? 0;
  const selectedWorkshopBonus = selectedWorkshopItem ? getLeagueWorkshopBonus(workshopProgress, selectedWorkshopItem.id) : {};
  const selectedWorkshopUnlocked = selectedWorkshopItem ? Boolean(workshopProgress.unlocked?.[selectedWorkshopItem.id]) : false;
  const selectedWorkshopActive = selectedWorkshopItem ? Boolean(workshopProgress.active?.[selectedWorkshopItem.id]) : false;
  const selectedWorkshopStatus = !selectedWorkshopItem
    ? ''
    : selectedWorkshopUnlocked
      ? `Получено · бонус ${selectedWorkshopActive ? 'активен' : 'не активен'}`
      : selectedWorkshopItem.id === 'needle'
        ? `${schemes.length}/1 схем загружено`
        : selectedWorkshopItem.id === 'thread'
          ? workshopProgress.hasSubmittedReport ? 'Первый отчёт сдан' : `${Math.min(100, crossCount)}/100 крестиков или первый отчёт`
          : selectedWorkshopItem.id === 'needle-case'
            ? `${completedTournaments}/1 турниров завершено`
            : 'Доступны на старте';
  const rankLevel = Math.max(1, Math.floor(totalStitches / 1000) + 1);
  const starCount = Math.max(1, Math.min(5, Math.ceil(Math.max(level.progress, 0.08) * 5)));
  const activeHeroName = heroSelection.heroId === 'vyuna' ? 'Вьюна' : heroSelection.heroId === 'zlata' ? 'Злата' : 'Ярослава';
  const activeHeroRank = heroSelection.stage === 1 ? 'Рукодельница I' : heroSelection.stage === 2 ? 'Мастерица II' : 'Легенда III';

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
              <button type="button" onClick={onLogout} aria-label="Выйти из аккаунта" title="Выйти" className="flex h-10 items-center justify-center gap-1 rounded-full border border-sky-100/25 bg-slate-950/30 px-2 text-[9px] font-bold text-slate-100 shadow-sm backdrop-blur-lg transition hover:border-rose-100/40 hover:text-rose-100">
                <LogOut className="h-3.5 w-3.5" />Выйти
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
          <p className="mt-1 truncate text-[9px] text-slate-300/75">{user.email} · {cloudMode ? 'облачный аккаунт' : 'локальное сохранение'}</p>
          <p className="mt-1 text-[9px] leading-relaxed text-cyan-100/70">{accountStatus}</p>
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
            {workshopItems.map((item) => {
              const unlocked = Boolean(workshopProgress.unlocked?.[item.id]);
              const active = unlocked && Boolean(workshopProgress.active?.[item.id]);
              const threadProgress = Math.min(100, crossCount);
              const itemLevel = workshopProgress.levels?.[item.id] ?? 1;
              const status = unlocked
                ? `Получено · бонус ${active ? 'включён' : 'выключен'}`
                : item.id === 'needle'
                  ? `${schemes.length}/1 схем загружено`
                  : item.id === 'thread' && !workshopProgress.hasSubmittedReport
                    ? `${threadProgress}/100 крестиков · или первый отчёт`
                    : item.id === 'thread'
                      ? 'Первый отчёт сдан'
                      : item.id === 'needle-case'
                        ? `${completedTournaments}/1 турниров завершено`
                        : 'Доступны на старте';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedWorkshopId(item.id)}
                  aria-label={`Подробности: ${item.title}`}
                  className={`flex min-h-[164px] flex-col items-center justify-between rounded-xl border px-1.5 py-2 text-center shadow-[inset_0_2px_10px_rgba(186,230,253,0.12),0_4px_10px_rgba(0,0,0,0.3)] transition ${unlocked ? 'border-cyan-100/35 bg-gradient-to-b from-[#304966]/70 via-[#1c2e44]/76 to-[#121e2e]/82 hover:border-cyan-100/65' : 'border-slate-500/25 bg-slate-950/35 opacity-70'}`}
                >
                  <span className="relative mb-1 flex h-[48px] w-full items-center justify-center">
                    <img src={item.icon} alt="" className="h-[48px] w-[58px] object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.55)]" />
                    {!unlocked && <span className="absolute right-0 top-0 rounded-full bg-slate-950/75 px-1.5 py-0.5 text-[8px] text-slate-300">Закрыто</span>}
                  </span>
                  <span className="text-[10px] font-semibold leading-tight text-[#d5e4f5]">{item.title}<br />{item.subtitle}</span>
                  <span className="mt-1 text-[8px] font-bold text-cyan-100">{item.bonusAtLevel(itemLevel)} · Ур. {itemLevel}</span>
                  <span className="mt-1 min-h-[20px] text-[7px] leading-tight text-slate-400">{item.unlockCondition}</span>
                  <span className="min-h-[18px] text-[8px] leading-tight text-slate-300">{status}</span>
                  <span className={`mt-1 rounded-full border px-1.5 py-1 text-[8px] font-bold ${active ? 'border-emerald-200/35 bg-emerald-200/10 text-emerald-100' : 'border-white/10 bg-slate-950/30 text-slate-300'}`}>
                    ПОДРОБНЕЕ
                  </span>
                </button>
              );
            })}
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
              Серебряная · {leagueXp.toLocaleString('ru-RU')} / 1 200 ОЛ
            </div>
          </div>
          <div className="mt-2 text-center text-[11px] font-medium text-slate-300/85">
            {season.championship} · {Math.min(3, schemes.length)}/3
          </div>
          <p className="mt-2 text-center text-[10px] text-cyan-100/90">
            Личные бонусы Лиг: +{leagueBonuses.personalStitches - xp} стежков · +{leagueBonuses.startAdvantageSeconds} сек. форы · +{leagueBonuses.extraAttempts} попыток
          </p>
          <p className="mt-1 text-center text-[10px] text-sky-100/80">Командный бонус Лиг: +{leagueBonuses.teamStitches} стежков в общий зачёт</p>
          <p className="mt-1 text-center text-[9px] text-slate-400">Действуют только в Лигах. В турнирах бонусы не меняют честный подсчёт крестиков.</p>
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
      {selectedWorkshopItem && (
        <div
          role="presentation"
          onClick={() => setSelectedWorkshopId(null)}
          className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:items-center"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="workshop-item-title"
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-[430px] rounded-3xl border border-sky-200/25 bg-gradient-to-b from-[#172536]/95 to-[#101b29]/98 p-5 text-slate-100 shadow-2xl backdrop-blur-md"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-100/70">Мастерская · личный слот</p>
                <h2 id="workshop-item-title" className="mt-1 font-hero text-2xl font-semibold text-sky-50">
                  {selectedWorkshopItem.title} {selectedWorkshopItem.subtitle}
                </h2>
              </div>
              <button type="button" onClick={() => setSelectedWorkshopId(null)} aria-label="Закрыть" className="rounded-full border border-white/15 bg-white/5 p-2 text-slate-300"><X className="h-4 w-4" /></button>
            </div>
            <div className="mt-4 space-y-3 rounded-2xl border border-sky-200/15 bg-slate-950/25 p-3 text-sm">
              <p><span className="text-slate-400">Что даёт:</span> <span className="text-sky-100">{selectedWorkshopItem.bonusDescription}</span></p>
              <p><span className="text-slate-400">Условие:</span> <span className="text-slate-200">{selectedWorkshopItem.unlockCondition}</span></p>
              <p><span className="text-slate-400">Статус:</span> <span className={selectedWorkshopUnlocked ? 'text-emerald-200' : 'text-amber-100'}>{selectedWorkshopStatus}</span></p>
              <p><span className="text-slate-400">Бонус в Лигах:</span> <span className="font-bold text-cyan-100">{selectedWorkshopItem.bonusAtLevel(selectedWorkshopLevel as 1 | 2)}</span></p>
              <p className="text-[11px] leading-relaxed text-slate-400">Сейчас применяется: +{selectedWorkshopBonus.personalStitches ?? 0} личных стежков, +{selectedWorkshopBonus.teamStitches ?? 0} командных стежков, +{selectedWorkshopBonus.startAdvantageSeconds ?? 0} сек. форы, +{selectedWorkshopBonus.extraAttempts ?? 0} попыток.</p>
            </div>
            {selectedWorkshopUnlocked && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => onToggleWorkshopItem(selectedWorkshopItem.id)} className="rounded-xl border border-cyan-100/30 bg-cyan-100/10 px-3 py-3 text-xs font-bold text-cyan-50">
                  {selectedWorkshopActive ? 'ОТКЛЮЧИТЬ БОНУС' : 'АКТИВИРОВАТЬ'}
                </button>
                <button type="button" disabled={selectedWorkshopLevel >= 2} onClick={() => onUpgradeWorkshopItem(selectedWorkshopItem.id)} className="rounded-xl border border-sky-100/25 bg-sky-100/5 px-3 py-3 text-xs font-bold text-sky-50 disabled:opacity-40">
                  {selectedWorkshopLevel >= 2 ? 'МАКС. УРОВЕНЬ' : 'ПРОКАЧАТЬ ДО II'}
                </button>
              </div>
            )}
            <p className="mt-3 text-center text-[10px] text-slate-400">Бонусы действуют в Лигах; в турнирах крестики считаются без изменений.</p>
          </section>
        </div>
      )}
      {celebration && <CelebrationModal isOpen onClose={onDismissHeroCelebration} {...celebration} />}
    </div>
  );
}
