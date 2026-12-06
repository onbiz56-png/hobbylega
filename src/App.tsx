import { useEffect, useState } from 'react';
import { LoginScreen } from '@/screens/LoginScreen';
import { ProfileScreen } from '@/screens/ProfileScreen';
import { SchemesScreen } from '@/screens/SchemesScreen';
import { TrackerScreen } from '@/screens/TrackerScreen';
import { TournamentScreen } from '@/screens/TournamentScreen';
import { usePersistent } from '@/lib/store';
import type { Scheme, SchemeProgress, TournamentState, UserProfile } from '@/lib/store';
import { getTelegramProfile, isInTelegram } from '@/lib/telegram';

type Tab = 'profile' | 'schemes' | 'tournament';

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

export default function App() {
  const [user, setUser] = usePersistent<UserProfile | null>('hobbyleague:user', null);
  const [schemes, setSchemes] = usePersistent<Scheme[]>('hobbyleague:schemes', []);
  const [tournament, setTournament] = usePersistent<TournamentState>(
    'hobbyleague:tournament',
    { joinedSchemeId: null, joinedAt: null }
  );
  const [tab, setTab] = useState<Tab>('profile');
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

  const updateProgress = (schemeId: string, progress: SchemeProgress) => {
    setSchemes((prev) =>
      prev.map((s) => (s.id === schemeId ? { ...s, ...progress } : s))
    );
  };

  return (
    <div className="min-h-100dvh">
      <main>
        {tab === 'profile' && (
          <ProfileScreen
            user={user}
            schemes={schemes}
            tournament={tournament}
            onOpenTournament={() => setTab('tournament')}
          />
        )}
        {tab === 'schemes' && (
          <SchemesScreen
            schemes={schemes}
            setSchemes={setSchemes}
            onOpenTracker={(id) => setTrackerId(id)}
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
      </main>

      {/* Нижняя навигация */}
      <nav className="fixed bottom-0 left-0 right-0 z-30">
        <div className="max-w-md mx-auto px-4 pb-4">
          <div className="bg-foreground text-background rounded-full flex justify-around py-2 shadow-xl">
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
                  tab === id ? 'bg-primary text-primary-foreground' : 'opacity-60'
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
