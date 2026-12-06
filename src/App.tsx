import { useEffect, useState } from 'react';
import { LoginScreen } from '@/screens/LoginScreen';
import { ProfileScreen } from '@/screens/ProfileScreen';
import { StatsScreen } from '@/screens/StatsScreen';
import { HeroProfileScreen } from '@/screens/HeroProfileScreen';
import { HeroesScreen } from '@/screens/HeroesScreen';
import { SchemesScreen } from '@/screens/SchemesScreen';
import { TrackerScreen } from '@/screens/TrackerScreen';
import { TournamentScreen } from '@/screens/TournamentScreen';
import { defaultHeroSelection, usePersistent } from '@/lib/store';
import type { DailyProgress, HeroSelection, Scheme, SchemeProgress, TournamentState, UserProfile } from '@/lib/store';
import { base64ToBytes } from '@/lib/stitch';
import { getTelegramProfile, isInTelegram } from '@/lib/telegram';

type Tab = 'profile' | 'schemes' | 'tournament';
type HeroReturnScreen = 'profile' | 'hero';

const TabIcon = ({ id }: { id: Tab }) => {
  const cls = 'w-5 h-5';
  const stroke = 'currentColor';
  if (id === 'profile')
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" className={cls} aria-hidden>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 20c0-4 3.6-6 8-6s8 2 8 6" strokeLinecap="round" />
      </svg>
    );
  if (id === 'schemes')
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" className={cls} aria-hidden>
        <path d="M5 5l14 14M19 5L5 19" strokeLinecap="round" />
        <rect x="3" y="3" width="18" height="18" rx="4" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth="2" className={cls} aria-hidden>
      <path d="M7 4h10v4a5 5 0 0 1-10 0V4z" strokeLinejoin="round" />
      <path d="M7 5H4a3 3 0 0 0 3 5M17 5h3a3 3 0 0 1-3 5" strokeLinecap="round" />
      <path d="M12 13v3M9 20h6M10 16h4l1 4H9l1-4z" strokeLinejoin="round" />
    </svg>
  );
};

function countNewBits(previous: string | undefined, next: string, length: number): number {
  const a = previous ? base64ToBytes(previous) : new Uint8Array(0);
  const b = next ? base64ToBytes(next) : new Uint8Array(0);
  let added = 0;
  for (let i = 0; i < length; i++) {
    const oldBit = ((a[i >> 3] ?? 0) >> (i & 7)) & 1;
    const newBit = ((b[i >> 3] ?? 0) >> (i & 7)) & 1;
    if (!oldBit && newBit) added++;
  }
  return added;
}

function localDateKey(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export default function App() {
  const [user, setUser] = usePersistent<UserProfile | null>('hobbyleague:user', null);
  const [schemes, setSchemes] = usePersistent<Scheme[]>('hobbyleague:schemes', []);
  const [tournament, setTournament] = usePersistent<TournamentState>(
    'hobbyleague:tournament',
    { joinedSchemeId: null, joinedAt: null }
  );
  const [tab, setTab] = useState<Tab>('profile');
  const [heroSelection, setHeroSelection] = usePersistent<HeroSelection>('hobbyleague:hero-selection', defaultHeroSelection);
  const [statsOpen, setStatsOpen] = useState(false);
  const [heroProfileOpen, setHeroProfileOpen] = useState(false);
  const [heroesOpen, setHeroesOpen] = useState(false);
  const [heroesReturnScreen, setHeroesReturnScreen] = useState<HeroReturnScreen>('profile');
  const [trackerId, setTrackerId] = useState<string | null>(null);

  const tg = getTelegramProfile();

  // если приложение открыто внутри Telegram — подставляем настоящий профиль
  useEffect(() => {
    if (!user && tg) {
      setUser({ name: tg.name, photo: tg.photo, telegram: true, joinedAt: Date.now() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!user) {
    return (
      <LoginScreen
        inTelegram={isInTelegram()}
        onLogin={() =>
          setUser(
            tg
              ? { name: tg.name, photo: tg.photo, telegram: true, joinedAt: Date.now() }
              : { name: 'Гостья Лиги', joinedAt: Date.now() }
          )
        }
      />
    );
  }

  const trackerScheme = trackerId ? schemes.find((s) => s.id === trackerId) : null;

  const openHeroes = (from: HeroReturnScreen) => {
    setHeroesReturnScreen(from);
    setHeroProfileOpen(false);
    setHeroesOpen(true);
  };

  const returnFromHeroes = () => {
    setHeroesOpen(false);
    setHeroProfileOpen(heroesReturnScreen === 'hero');
  };

  const chooseHero = (selection: HeroSelection) => {
    setHeroSelection(selection);
    setHeroesOpen(false);
    setHeroProfileOpen(false);
    setTab('profile');
  };

  const deleteScheme = (schemeId: string) => {
    setSchemes((prev) => prev.filter((s) => s.id !== schemeId));
    setTournament((prev) =>
      prev.joinedSchemeId === schemeId ? { joinedSchemeId: null, joinedAt: null } : prev
    );
    setTrackerId((current) => (current === schemeId ? null : current));
  };

  const updateProgress = (schemeId: string, progress: SchemeProgress) => {
    setSchemes((prev) =>
      prev.map((s) => {
        if (s.id !== schemeId) return s;
        const crosses = countNewBits(s.stitched, progress.stitched, s.width * s.height);
        const backstitches = countNewBits(
          s.backDone,
          progress.backDone,
          s.backstitches?.length ?? 0
        );
        const oldKnots = s.knots ?? [];
        const oldKnotBits = s.knotDone ? base64ToBytes(s.knotDone) : new Uint8Array(0);
        const newKnotBits = progress.knotDone ? base64ToBytes(progress.knotDone) : new Uint8Array(0);
        let frenchKnots = 0;
        let beads = 0;
        oldKnots.forEach((knot, i) => {
          const was = ((oldKnotBits[i >> 3] ?? 0) >> (i & 7)) & 1;
          const now = ((newKnotBits[i >> 3] ?? 0) >> (i & 7)) & 1;
          if (!was && now) {
            if (knot.kind === 'bead') beads++;
            else frenchKnots++;
          }
        });

        const additions = crosses + backstitches + frenchKnots + beads;
        let dailyProgress = s.dailyProgress ?? [];
        if (additions > 0) {
          const date = localDateKey();
          const existing = dailyProgress.find((entry) => entry.date === date);
          const event: DailyProgress = {
            date,
            crosses,
            backstitches,
            frenchKnots,
            beads,
          };
          dailyProgress = existing
            ? dailyProgress.map((entry) =>
                entry.date === date
                  ? {
                      ...entry,
                      crosses: entry.crosses + crosses,
                      backstitches: entry.backstitches + backstitches,
                      frenchKnots: entry.frenchKnots + frenchKnots,
                      beads: entry.beads + beads,
                    }
                  : entry
              )
            : [...dailyProgress, event];
        }
        return { ...s, ...progress, dailyProgress };
      })
    );
  };

  return (
    <div className="min-h-100dvh">
      <main>
        {statsOpen ? (
          <StatsScreen schemes={schemes} onBack={() => setStatsOpen(false)} />
        ) : heroesOpen ? (
          <HeroesScreen
            schemes={schemes}
            selection={heroSelection}
            onBack={returnFromHeroes}
            onChoose={chooseHero}
          />
        ) : heroProfileOpen ? (
          <HeroProfileScreen
            schemes={schemes}
            tournament={tournament}
            selection={heroSelection}
            onBack={() => setHeroProfileOpen(false)}
            onOpenHeroes={() => openHeroes('hero')}
          />
        ) : (
          <>
            {tab === 'profile' && (
          <ProfileScreen
            user={user}
            schemes={schemes}
            tournament={tournament}
            onOpenTournament={() => setTab('tournament')}
            onOpenSchemes={() => setTab('schemes')}
            onOpenStats={() => setStatsOpen(true)}
            onOpenTracker={(id) => setTrackerId(id)}
            heroSelection={heroSelection}
            onOpenDetails={() => setHeroProfileOpen(true)}
            onOpenHeroes={() => openHeroes('profile')}
          />
        )}
        {tab === 'schemes' && (
          <SchemesScreen
            schemes={schemes}
            setSchemes={setSchemes}
            onOpenTracker={(id) => setTrackerId(id)}
            onDeleteScheme={deleteScheme}
          />
        )}
            {tab === 'tournament' && (
              <TournamentScreen
                schemes={schemes}
                tournament={tournament}
                setTournament={setTournament}
                onOpenTracker={(id) => setTrackerId(id)}
              />
            )}
          </>
        )}
      </main>

      {/* Нижняя навигация */}
      <nav className={`${tab === 'profile' ? 'hidden' : 'fixed bottom-0 left-0 right-0 z-30'}`}>
        <div className="max-w-md mx-auto px-4 pb-4">
          <div
            className={`rounded-full flex justify-around py-2 shadow-xl ${
              tab === 'profile'
                ? 'border border-white/10 bg-slate-950/90 text-slate-100 backdrop-blur-xl'
                : 'bg-foreground text-background'
            }`}
          >
            {(
              [
                ['profile', 'Профиль'],
                ['schemes', 'Схемы'],
                ['tournament', 'Турнир'],
              ] as [Tab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex flex-col items-center px-6 py-1.5 rounded-full transition ${
                  tab === id
                    ? tab === 'profile'
                      ? 'bg-sky-300 text-slate-900'
                      : 'bg-primary text-primary-foreground'
                    : 'opacity-60'
                }`}
              >
                <TabIcon id={id} />
                <span className="text-[10px] font-bold mt-0.5">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </nav>

      {trackerScheme && (
        <TrackerScreen
          scheme={trackerScheme}
          onBack={() => setTrackerId(null)}
          onProgress={updateProgress}
        />
      )}
    </div>
  );
}
