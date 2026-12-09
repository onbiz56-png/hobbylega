import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { LoginScreen } from '@/screens/LoginScreen';
import { ProfileScreen } from '@/screens/ProfileScreen';
import { StatsScreen } from '@/screens/StatsScreen';
import { HeroProfileScreen } from '@/screens/HeroProfileScreen';
import { HeroesScreen } from '@/screens/HeroesScreen';
import { SchemesScreen } from '@/screens/SchemesScreen';
import { TrackerScreen } from '@/screens/TrackerScreen';
import { CelebrationModal } from '@/screens/CelebrationModal';
const TournamentScreen = lazy(() => import('@/screens/TournamentScreen').then((module) => ({ default: module.TournamentScreen })));
const TournamentsListScreen = lazy(() => import('@/screens/TournamentsListScreen').then((module) => ({ default: module.TournamentsListScreen })));
const AdminTournamentsScreen = lazy(() => import('@/screens/AdminTournamentsScreen').then((module) => ({ default: module.AdminTournamentsScreen })));
import { ACCOUNT_PROGRESS_EVENT, CUSTOM_TOURNAMENTS_STORAGE_KEY, DEFAULT_ECONOMY_PROGRESS, DEFAULT_WORKSHOP_PROGRESS, applyHalfStitchXp, applyXp, completeTournamentEconomy, countStitched, defaultHeroSelection, isJoinedTournament, levelForXp, migrateLegacyProgressToAccount, readAccountProgressSnapshot, reconcileWorkshopProgress, removeSchemeFromTournamentMemberships, restoreAccountProgressSnapshot, setActiveStorageAccount, toggleWorkshopItem, upgradeWorkshopItem, usePersistent } from '@/lib/store';
import type { DailyProgress, EconomyProgress, HeroSelection, Scheme, SchemeProgress, TournamentEvent, TournamentState, UserProfile, WorkshopItemProgress } from '@/lib/store';
import { base64ToBytes, bytesToBase64 } from '@/lib/stitch';
import { clearStoredSession, hasCloudAuth, loadCloudProgress, makeCloudSession, readStoredSession, registerWithEmail, saveCloudProgress, signInWithEmail, signOut, updateAccountName } from '@/lib/auth';
import type { AccountRole, AuthResult, AuthSession } from '@/lib/auth';
import type { AuthFormMode } from '@/screens/LoginScreen';
import { getSupabaseClient } from '@/lib/supabase';
import { LeaderboardScreen } from '@/screens/LeaderboardScreen';
import { LeaguesScreen } from '@/screens/LeaguesScreen';
import { Award, Trophy } from 'lucide-react';

type Tab = 'profile' | 'schemes' | 'tournament' | 'leaderboard' | 'league';
type HeroReturnScreen = 'profile' | 'hero';

const cloudProgressDirtyKey = (userId: string) => `hobbyleague:cloud-progress-dirty:${encodeURIComponent(userId)}`;

function markCloudProgressDirty(userId: string): string | null {
  try {
    const key = cloudProgressDirtyKey(userId);
    const version = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(key, version);
    return version;
  } catch {
    return null;
  }
}

function clearCloudProgressDirty(userId: string, version: string | null): void {
  if (!version) return;
  try {
    const key = cloudProgressDirtyKey(userId);
    if (localStorage.getItem(key) === version) localStorage.removeItem(key);
  } catch { /* local cache marker is best-effort */ }
}

function getCloudProgressDirtyVersion(userId: string): string | null {
  try { return localStorage.getItem(cloudProgressDirtyKey(userId)); }
  catch { return null; }
}

const TabIcon = ({ id, active = false, fantasy = false }: { id: Tab; active?: boolean; fantasy?: boolean }) => {
  if (!fantasy) {
    const cls = 'w-5 h-5';
    if (id === 'profile') return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={cls} aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-6 8-6s8 2 8 6" strokeLinecap="round" /></svg>;
    if (id === 'schemes') return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={cls} aria-hidden><path d="M5 5l14 14M19 5L5 19" strokeLinecap="round" /><rect x="3" y="3" width="18" height="18" rx="4" /></svg>;
    if (id === 'leaderboard') return <Trophy className={cls} aria-hidden="true" />;
    if (id === 'league') return <Award className={cls} aria-hidden="true" />;
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={cls} aria-hidden><path d="M7 4h10v4a5 5 0 0 1-10 0V4z" strokeLinejoin="round" /><path d="M7 5H4a3 3 0 0 0 3 5M17 5h3a3 3 0 0 1-3 5" strokeLinecap="round" /><path d="M12 13v3M9 20h6M10 16h4l1 4H9l1-4z" strokeLinejoin="round" /></svg>;
  }
  const cls = `h-6 w-6 transition duration-200 ${active ? 'drop-shadow-[0_0_7px_rgba(125,211,252,0.85)]' : 'drop-shadow-[0_0_3px_rgba(186,230,253,0.32)]'}`;
  const stroke = active ? '#e7f8ff' : '#b9d3e4';
  const strokeWidth = 1.7;
  if (id === 'profile')
    return (
      <svg viewBox="0 0 28 28" fill="none" stroke={stroke} strokeWidth={strokeWidth} className={cls} aria-hidden>
        <circle cx="14" cy="14" r="12" strokeOpacity=".7" />
        <circle cx="14" cy="10" r="3.4" />
        <path d="M7.4 21c.8-3.3 3-5 6.6-5s5.8 1.7 6.6 5" strokeLinecap="round" />
        <path d="M11.2 16.5l2.8 2 2.8-2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M4.5 7l1.1.4L6 8.5l.4-1.1L7.5 7l-1.1-.4L6 5.5l-.4 1.1L4.5 7zM20.5 6l.8.3.2.8.3-.8.8-.3-.8-.2-.3-.8-.2.8-.8.2z" fill={stroke} stroke="none" />
      </svg>
    );
  if (id === 'schemes')
    return (
      <svg viewBox="0 0 28 28" fill="none" stroke={stroke} strokeWidth={strokeWidth} className={cls} aria-hidden>
        <circle cx="14" cy="14" r="12" strokeOpacity=".7" />
        <rect x="7" y="7" width="14" height="14" rx="2" />
        <path d="M11.7 7v14M16.3 7v14M7 11.7h14M7 16.3h14" strokeOpacity=".62" />
        <path d="M11.2 11.2l5.6 5.6m0-5.6l-5.6 5.6" strokeWidth="2.1" strokeLinecap="round" />
        <path d="M21.5 5.5l1-2 1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill={stroke} stroke="none" />
      </svg>
    );
  if (id === 'leaderboard') return <Trophy className={cls} stroke={stroke} strokeWidth={strokeWidth} aria-hidden="true" />;
  if (id === 'league') return <Award className={cls} stroke={stroke} strokeWidth={strokeWidth} aria-hidden="true" />;
  return (
    <svg viewBox="0 0 28 28" fill="none" stroke={stroke} strokeWidth={strokeWidth} className={cls} aria-hidden>
      <circle cx="14" cy="14" r="12" strokeOpacity=".7" />
      <path d="M9 7h10v4.5a5 5 0 0 1-10 0V7z" strokeLinejoin="round" />
      <path d="M9 8H6.5a3.5 3.5 0 0 0 3.1 4M19 8h2.5a3.5 3.5 0 0 1-3.1 4" strokeLinecap="round" />
      <path d="M14 16v3m-4.5 3h9M11 19h6l1 3h-8l1-3z" strokeLinejoin="round" />
      <path d="M14 8l.8 1.6 1.7.2-1.2 1.2.3 1.7-1.6-.8-1.6.8.3-1.7-1.2-1.2 1.7-.2L14 8z" fill={stroke} stroke="none" />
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
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cloudReady, setCloudReady] = useState(hasCloudAuth());
  const [accountStatus, setAccountStatus] = useState('');
  const activeUserId = useRef<string | null>(null);

  const activateSession = useCallback(async (nextSession: AuthSession) => {
    if (activeUserId.current === nextSession.user.id) return;
    activeUserId.current = nextSession.user.id;
    migrateLegacyProgressToAccount(nextSession.user.id);
    setActiveStorageAccount(nextSession.user.id);
    if (nextSession.mode === 'cloud') {
      try {
        // A prior session may have ended while the debounced upload was pending.
        // Upload that device-local snapshot before cloud restore can replace it.
        const dirtyVersion = getCloudProgressDirtyVersion(nextSession.user.id);
        if (dirtyVersion) {
          await saveCloudProgress(nextSession, readAccountProgressSnapshot(nextSession.user.id));
          clearCloudProgressDirty(nextSession.user.id, dirtyVersion);
        }
        const cloudSnapshot = await loadCloudProgress(nextSession);
        if (cloudSnapshot) restoreAccountProgressSnapshot(nextSession.user.id, cloudSnapshot, true);
        else await saveCloudProgress(nextSession, readAccountProgressSnapshot(nextSession.user.id));
        setCloudReady(true);
        setAccountStatus('Облачная копия прогресса синхронизируется.');
      } catch {
        setCloudReady(false);
        setAccountStatus('Облако временно недоступно: прогресс сохранён в локальном кэше и будет синхронизирован при восстановлении связи.');
      }
    } else {
      setCloudReady(false);
      setAccountStatus('Локальный аккаунт · сохранение только на этом устройстве.');
    }
    setSession(nextSession);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let initialized = false;
    let unsubscribe: (() => void) | undefined;
    void getSupabaseClient().then((client) => {
      if (!client || cancelled) return;
      const { data: { subscription } } = client.auth.onAuthStateChange((event, cloudSession) => {
        if (!initialized || cancelled) return;
        if (event === 'SIGNED_OUT') {
          activeUserId.current = null;
          setActiveStorageAccount(null);
          setSession(null);
          setAccountStatus('');
          return;
        }
        if (cloudSession && (event === 'SIGNED_IN' || event === 'USER_UPDATED')) {
          const nextSession = makeCloudSession(cloudSession.user);
          window.setTimeout(() => { if (!cancelled) void activateSession(nextSession); }, 0);
        }
      });
      unsubscribe = () => subscription.unsubscribe();
    });
    void readStoredSession().then(async (stored) => {
      if (!cancelled && stored) await activateSession(stored);
    }).finally(() => {
      initialized = true;
      if (!cancelled) setAuthLoading(false);
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [activateSession]);

  useEffect(() => {
    if (!session || session.mode !== 'cloud') return;
    let timer: number | undefined;
    const queueSync = (markDirty = false) => {
      const dirtyVersion = markDirty ? markCloudProgressDirty(session.user.id) : getCloudProgressDirtyVersion(session.user.id);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void saveCloudProgress(session, readAccountProgressSnapshot(session.user.id)).then(() => {
          clearCloudProgressDirty(session.user.id, dirtyVersion);
          setCloudReady(true);
          setAccountStatus('Облачная копия прогресса обновлена.');
        }).catch(() => {
          setCloudReady(false);
          setAccountStatus('Нет связи с облаком: данные остаются в локальном кэше и будут отправлены позже.');
        });
      }, 900);
    };
    const onStorageChange = (event: Event) => {
      const detail = (event as CustomEvent<{ userId: string }>).detail;
      if (detail?.userId === session.user.id) queueSync(true);
    };
    const onOnline = () => queueSync();
    window.addEventListener(ACCOUNT_PROGRESS_EVENT, onStorageChange);
    window.addEventListener('online', onOnline);
    queueSync();
    return () => {
      window.removeEventListener(ACCOUNT_PROGRESS_EVENT, onStorageChange);
      window.removeEventListener('online', onOnline);
      window.clearTimeout(timer);
    };
  }, [session]);

  const handleAuth = async (mode: AuthFormMode, email: string, password: string, nickname: string): Promise<AuthResult> => {
    const result = mode === 'register'
      ? await registerWithEmail(email, password, nickname)
      : { session: await signInWithEmail(email, password) };
    if (result.session) await activateSession(result.session);
    return result;
  };

  const handleUpdateName = async (name: string) => {
    if (!session) throw new Error('Сессия завершена. Войдите в аккаунт снова.');
    const updatedSession = await updateAccountName(session, name);
    setSession(updatedSession);
  };

  const handleLogout = async () => {
    const previousSession = session;
    if (!previousSession) return;

    // Flush the account-scoped local snapshot before sign-out. The debounced cloud
    // sync effect is torn down during logout, so it may otherwise discard the
    // latest erase/clear operation and restore the older cloud copy next login.
    if (previousSession.mode === 'cloud') {
      try {
        const dirtyVersion = getCloudProgressDirtyVersion(previousSession.user.id);
        await saveCloudProgress(previousSession, readAccountProgressSnapshot(previousSession.user.id));
        clearCloudProgressDirty(previousSession.user.id, dirtyVersion);
      } catch {
        setAccountStatus('Не удалось сохранить прогресс в облако. Выход отменён — проверьте подключение и попробуйте снова.');
        return;
      }
    }

    activeUserId.current = null;
    setSession(null);
    setAccountStatus('');
    try {
      await signOut(previousSession);
    } catch {
      clearStoredSession();
    } finally {
      setActiveStorageAccount(null);
    }
  };

  if (authLoading) return <div className="min-h-dvh bg-[#0c1624]" aria-label="Проверка сессии" />;
  if (!session) return <LoginScreen onSubmit={handleAuth} cloudReady={cloudReady} notice={accountStatus || undefined} />;
  return <AuthenticatedApp key={session.user.id} user={session.user} role={session.user.role ?? 'member'} onLogout={() => void handleLogout()} onUpdateName={handleUpdateName} accountStatus={accountStatus} cloudMode={session.mode === 'cloud'} />;
}

function AuthenticatedApp({ user, role, onLogout, onUpdateName, accountStatus, cloudMode }: { user: UserProfile & { id: string; email: string }; role: AccountRole; onLogout: () => void; onUpdateName: (name: string) => Promise<void>; accountStatus: string; cloudMode: boolean }) {
  const [schemes, setSchemes] = usePersistent<Scheme[]>('hobbyleague:schemes', []);
  const [tournament, setTournament] = usePersistent<TournamentState>(
    'hobbyleague:tournament',
    { joinedSchemeId: null, joinedAt: null }
  );
  const [customTournaments, setCustomTournaments] = usePersistent<TournamentEvent[]>(
    CUSTOM_TOURNAMENTS_STORAGE_KEY,
    []
  );
  const [communityTournamentsLoaded, setCommunityTournamentsLoaded] = useState(!cloudMode);
  const [communitySyncError, setCommunitySyncError] = useState('');
  const communityEventsRef = useRef<TournamentEvent[] | null>(null);
  const [workshopProgress, setWorkshopProgress] = usePersistent<WorkshopItemProgress>(
    'hobbyleague:workshop-progress',
    DEFAULT_WORKSHOP_PROGRESS,
  );
  const [economy, setEconomy] = usePersistent<EconomyProgress>(
    'hobbyleague:economy',
    DEFAULT_ECONOMY_PROGRESS,
  );
  const economyRef = useRef(economy);
  economyRef.current = economy;
  const [levelCelebration, setLevelCelebration] = useState<number | null>(null);
  const updateEconomy = useCallback((update: (previous: EconomyProgress) => EconomyProgress) => {
    const previous = economyRef.current;
    const next = update(previous);
    economyRef.current = next;
    setEconomy(next);
    const oldLevel = levelForXp(previous.xp ?? 0);
    const newLevel = levelForXp(next.xp ?? 0);
    if (newLevel > oldLevel) setLevelCelebration(newLevel);
  }, [setEconomy]);
  const [tab, setTab] = useState<Tab>('profile');
  const [heroSelection, setHeroSelection] = usePersistent<HeroSelection>('hobbyleague:hero-selection', defaultHeroSelection);
  const [statsOpen, setStatsOpen] = useState(false);
  const [adminTournamentsOpen, setAdminTournamentsOpen] = useState(false);
  const [heroProfileOpen, setHeroProfileOpen] = useState(false);
  const [heroSelectionChange, setHeroSelectionChange] = useState<{ previous: HeroSelection; current: HeroSelection } | null>(null);
  const [heroesOpen, setHeroesOpen] = useState(false);
  const [heroesReturnScreen, setHeroesReturnScreen] = useState<HeroReturnScreen>('profile');
  const [trackerId, setTrackerId] = useState<string | null>(null);

  useEffect(() => {
    const viewport = window.visualViewport;
    const updateBottomInset = () => {
      const visibleBottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
      const coveredBottom = Math.max(0, window.innerHeight - visibleBottom);
      document.documentElement.style.setProperty('--visual-viewport-bottom-inset', `${coveredBottom}px`);
    };
    updateBottomInset();
    window.addEventListener('resize', updateBottomInset);
    viewport?.addEventListener('resize', updateBottomInset);
    viewport?.addEventListener('scroll', updateBottomInset);
    return () => {
      window.removeEventListener('resize', updateBottomInset);
      viewport?.removeEventListener('resize', updateBottomInset);
      viewport?.removeEventListener('scroll', updateBottomInset);
      document.documentElement.style.removeProperty('--visual-viewport-bottom-inset');
    };
  }, []);

  useEffect(() => {
    if (!cloudMode) {
      setCommunityTournamentsLoaded(true);
      return;
    }
    let cancelled = false;
    setCommunityTournamentsLoaded(false);
    void getSupabaseClient().then(async (client) => {
      if (!client) throw new Error('Supabase is not configured');
      const { data, error } = await client.from('community_tournaments').select('id, owner_id, event');
      if (error) throw error;
      if (cancelled) return;
      const remoteEvents = (data ?? []).map((row) => ({ ...(row.event as TournamentEvent), id: row.id as string, createdBy: row.owner_id as string }));
      communityEventsRef.current = remoteEvents;
      setCommunitySyncError('');
      setCustomTournaments((localEvents) => {
        if (role === 'member') return remoteEvents;
        const remoteIds = new Set(remoteEvents.map((event) => event.id));
        const localOwnedEvents = localEvents.filter((event) => !remoteIds.has(event.id) && (role === 'admin' || event.createdBy === user.id || event.createdByAdmin));
        return [...remoteEvents, ...localOwnedEvents];
      });
      setCommunityTournamentsLoaded(true);
    }).catch(() => {
      if (cancelled) return;
      communityEventsRef.current = [];
      setCommunitySyncError('Общие турниры пока не подключены к Supabase.');
      setCommunityTournamentsLoaded(true);
    });
    return () => { cancelled = true; };
  }, [cloudMode, user.id, role, setCustomTournaments]);

  useEffect(() => {
    const previousEvents = communityEventsRef.current;
    if (!cloudMode || role === 'member' || !communityTournamentsLoaded || !previousEvents) return;
    if (JSON.stringify(previousEvents) === JSON.stringify(customTournaments)) return;
    let cancelled = false;
    const syncEvents = async () => {
      const client = await getSupabaseClient();
      if (!client) throw new Error('Supabase is not configured');
      const currentIds = new Set(customTournaments.map((event) => event.id));
      await Promise.all(previousEvents.filter((event) => !currentIds.has(event.id)).map(async (event) => {
        const { error } = await client.from('community_tournaments').delete().eq('id', event.id);
        if (error) throw error;
      }));
      await Promise.all(customTournaments.filter((event) => {
        const previous = previousEvents.find((item) => item.id === event.id);
        return !previous || JSON.stringify(previous) !== JSON.stringify(event);
      }).map(async (event) => {
        const { error } = await client.from('community_tournaments').upsert({
          id: event.id,
          owner_id: event.createdBy ?? user.id,
          event,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'id' });
        if (error) throw error;
      }));
      if (!cancelled) communityEventsRef.current = customTournaments;
    };
    void syncEvents().catch(() => {
      if (!cancelled) setCommunitySyncError('Не удалось синхронизировать турнир. Проверьте права организатора и подключение Supabase.');
    });
    return () => { cancelled = true; };
  }, [customTournaments, cloudMode, role, communityTournamentsLoaded, user.id]);

  const canManageEvents = role === 'admin' || role === 'organizer';
  const updateOrganizerRole = async (email: string, targetRole: 'organizer' | 'member') => {
    const client = await getSupabaseClient();
    if (!client) throw new Error('Облачный клиент не настроен.');
    const { error } = await client.rpc('set_community_account_role', { target_email: email, target_role: targetRole });
    if (error) throw new Error(error.message.includes('No confirmed account') ? 'Подтверждённый аккаунт с такой почтой не найден.' : 'Не удалось изменить роль. Проверьте подключение и права администратора.');
  };

  const allTournamentEvents = customTournaments;
  const stitchedCrosses = schemes.reduce((total, scheme) => total + countStitched(scheme), 0);

  useEffect(() => {
    const finishEligibleTournaments = () => {
      const finished = customTournaments.filter((event) =>
        isJoinedTournament(tournament, event.id)
        && event.status !== 'draft'
        && event.endsAt <= Date.now()
        && !economyRef.current.completedTournamentIds.includes(event.id));
      finished.forEach((event) => updateEconomy((previous) => completeTournamentEconomy(previous, event.id)));
      const completedIds = [...economyRef.current.completedTournamentIds];
      const nextProgress = reconcileWorkshopProgress(workshopProgress, {
        schemeCount: schemes.length,
        stitchedCrosses,
        completedTournamentIds: completedIds,
      });
      if (JSON.stringify(nextProgress) !== JSON.stringify(workshopProgress)) setWorkshopProgress(nextProgress);
    };
    finishEligibleTournaments();
    const completionTimer = window.setInterval(finishEligibleTournaments, 60_000);
    return () => window.clearInterval(completionTimer);
  }, [schemes.length, stitchedCrosses, tournament, customTournaments, economy, workshopProgress, setWorkshopProgress, updateEconomy]);

  const trackerScheme = trackerId ? schemes.find((s) => s.id === trackerId) : null;
  const activeTournament = tournament.activeTournamentId
    ? allTournamentEvents.find((event) => event.id === tournament.activeTournamentId) ?? null
    : null;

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
    if (selection.heroId !== heroSelection.heroId || selection.stage !== heroSelection.stage) {
      setHeroSelectionChange({ previous: heroSelection, current: selection });
    }
    setHeroSelection(selection);
    setHeroesOpen(false);
    setHeroProfileOpen(false);
    setTab('profile');
  };

  const deleteScheme = (schemeId: string) => {
    setSchemes((prev) => prev.filter((s) => s.id !== schemeId));
    setTournament((prev) => removeSchemeFromTournamentMemberships(prev, schemeId));
    setTrackerId((current) => (current === schemeId ? null : current));
  };

  const creditedCrossesRef = useRef<Record<string, string>>({});
  const creditedHalfStitchesRef = useRef<Record<string, string>>({});
  const updateProgress = (schemeId: string, progress: SchemeProgress) => {
    const currentScheme = schemes.find((scheme) => scheme.id === schemeId);
    const credited = currentScheme
      ? creditedCrossesRef.current[schemeId] ?? currentScheme.xpCredited ?? currentScheme.stitched
      : '';
    const newlyStitchedCrosses = currentScheme
      ? countNewBits(credited, progress.stitched, currentScheme.width * currentScheme.height)
      : 0;
    if (currentScheme) {
      const oldBits = base64ToBytes(credited);
      const newBits = base64ToBytes(progress.stitched);
      const combined = new Uint8Array(Math.max(oldBits.length, newBits.length));
      for (let index = 0; index < combined.length; index++) combined[index] = (oldBits[index] ?? 0) | (newBits[index] ?? 0);
      creditedCrossesRef.current[schemeId] = bytesToBase64(combined);
    }
    const creditedHalves = currentScheme
      ? creditedHalfStitchesRef.current[schemeId] ?? currentScheme.halfXpCredited ?? currentScheme.halfDone ?? ''
      : '';
    const newlyStitchedHalves = currentScheme
      ? countNewBits(creditedHalves, progress.halfDone, currentScheme.halfStitches?.length ?? 0)
      : 0;
    if (currentScheme) {
      const previousBits = base64ToBytes(creditedHalves);
      const nextBits = base64ToBytes(progress.halfDone);
      const combined = new Uint8Array(Math.max(previousBits.length, nextBits.length));
      for (let index = 0; index < combined.length; index++) combined[index] = (previousBits[index] ?? 0) | (nextBits[index] ?? 0);
      creditedHalfStitchesRef.current[schemeId] = bytesToBase64(combined);
    }
    if (newlyStitchedCrosses > 0) updateEconomy((previous) => applyXp(previous, newlyStitchedCrosses));
    if (newlyStitchedHalves > 0) updateEconomy((previous) => applyHalfStitchXp(previous, newlyStitchedHalves));
    setSchemes((prev) =>
      prev.map((s) => {
        if (s.id !== schemeId) return s;
        const crosses = countNewBits(s.stitched, progress.stitched, s.width * s.height);
        const halfStitches = countNewBits(s.halfDone, progress.halfDone, s.halfStitches?.length ?? 0);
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

        const additions = crosses + halfStitches + backstitches + frenchKnots + beads;
        let dailyProgress = s.dailyProgress ?? [];
        if (additions > 0) {
          const date = localDateKey();
          const existing = dailyProgress.find((entry) => entry.date === date);
          const event: DailyProgress = {
            date,
            crosses,
            halfStitches,
            backstitches,
            frenchKnots,
            beads,
            timedCrosses: crosses,
          };
          dailyProgress = existing
            ? dailyProgress.map((entry) =>
                entry.date === date
                  ? {
                      ...entry,
                      crosses: entry.crosses + crosses,
                      halfStitches: (entry.halfStitches ?? 0) + halfStitches,
                      backstitches: entry.backstitches + backstitches,
                      frenchKnots: entry.frenchKnots + frenchKnots,
                      beads: entry.beads + beads,
                      timedCrosses: (entry.timedCrosses ?? 0) + crosses + halfStitches * 0.5,
                    }
                  : entry
              )
            : [...dailyProgress, event];
        }
        return { ...s, ...progress, xpCredited: creditedCrossesRef.current[schemeId] ?? s.xpCredited ?? s.stitched, halfXpCredited: creditedHalfStitchesRef.current[schemeId] ?? s.halfXpCredited ?? s.halfDone ?? '', dailyProgress };
      })
    );
  };

  const recordTrackerDuration = (schemeId: string, seconds: number) => {
    if (seconds <= 0) return;
    const date = localDateKey();
    setSchemes((previous) => previous.map((scheme) => {
      if (scheme.id !== schemeId) return scheme;
      const dailyProgress = scheme.dailyProgress ?? [];
      const existing = dailyProgress.find((entry) => entry.date === date);
      if (existing) {
        return {
          ...scheme,
          dailyProgress: dailyProgress.map((entry) => entry.date === date
            ? { ...entry, activeSeconds: (entry.activeSeconds ?? 0) + seconds }
            : entry),
        };
      }
      return {
        ...scheme,
        dailyProgress: [...dailyProgress, { date, crosses: 0, halfStitches: 0, backstitches: 0, frenchKnots: 0, beads: 0, activeSeconds: seconds, timedCrosses: 0 }],
      };
    }));
  };

  return (
    <div className="min-h-dvh bg-[#0c1624]">
      <main>
        {adminTournamentsOpen && canManageEvents ? (
          <Suspense fallback={<div className="min-h-dvh bg-[#0c1624]" aria-label="Загрузка админки турниров" />}>
            <AdminTournamentsScreen
              schemes={schemes}
              events={customTournaments}
              setEvents={setCustomTournaments}
              tournament={tournament}
              userId={user.id}
              userRole={role}
              onAssignOrganizer={updateOrganizerRole}
              onBack={() => setAdminTournamentsOpen(false)}
              onOpenTournament={(id) => {
                setTournament((prev) => ({ ...prev, activeTournamentId: id }));
                setAdminTournamentsOpen(false);
              }}
            />
          </Suspense>
        ) : statsOpen ? (
          <StatsScreen
            schemes={schemes}
            workshopProgress={workshopProgress}
            onBack={() => setStatsOpen(false)}
            onOpenTournament={() => {
              setStatsOpen(false);
              setTab('tournament');
            }}
          />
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
            workshopProgress={workshopProgress}
            accountStatus={accountStatus}
            cloudMode={cloudMode}
            onLogout={onLogout}
            onUpdateName={onUpdateName}
            onToggleWorkshopItem={(id) => setWorkshopProgress((previous) => toggleWorkshopItem(previous, id))}
            onUpgradeWorkshopItem={(id) => setWorkshopProgress((previous) => upgradeWorkshopItem(previous, id))}
            onOpenTournament={() => setTab('tournament')}
            onOpenSchemes={() => setTab('schemes')}
            onOpenStats={() => setStatsOpen(true)}
            heroSelection={heroSelection}
            heroSelectionChange={heroSelectionChange}
            onDismissHeroCelebration={() => setHeroSelectionChange(null)}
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
            onBack={() => setTab('profile')}
          />
        )}
        {tab === 'leaderboard' && <LeaderboardScreen cloudMode={cloudMode} onBack={() => setTab('schemes')} />}
        {tab === 'league' && <LeaguesScreen cloudMode={cloudMode} userId={user.id} role={role} onBack={() => setTab('schemes')} />}
            {tab === 'tournament' && (
              <Suspense fallback={<div className="min-h-dvh bg-[#0c1624]" aria-label="Загрузка турниров" />}>
                {activeTournament ? (
              <TournamentScreen
                key={activeTournament.id}
                schemes={schemes}
                tournament={tournament}
                tournamentEvent={activeTournament}
                setTournament={setTournament}
                onOpenTracker={(id) => setTrackerId(id)}
                onBack={() => setTournament((prev) => ({ ...prev, activeTournamentId: undefined }))}
                userName={user.name}
                onReportSubmitted={(result) => updateEconomy((previous) => ({
                  ...applyXp(previous, result.onTime ? 50 : 0),
                  leaguePoints: (previous.leaguePoints ?? 0) + result.leaguePointsAwarded,
                }))}
              />
            ) : (
              <TournamentsListScreen
                schemes={schemes}
                tournament={tournament}
                tournaments={allTournamentEvents}
                canManageEvents={canManageEvents}
                communityNotice={communitySyncError}
                onOpenAdmin={() => { if (canManageEvents) setAdminTournamentsOpen(true); }}
                onOpenTournament={(id) => setTournament((prev) => ({ ...prev, activeTournamentId: id }))}
                onBack={() => setTab('profile')}
              />
                )}
              </Suspense>
            )}
          </>
        )}
      </main>

      {/* Нижняя навигация */}
      <nav className={`${trackerId || tab === 'profile' || tab === 'leaderboard' || tab === 'league' || adminTournamentsOpen ? 'hidden' : 'fixed inset-x-0 z-30 visual-bottom-inset'}`}>
        <div className="mx-auto max-w-[430px] px-4 pb-[calc(env(safe-area-inset-bottom)+12px)]">
          <div
            className={tab === 'schemes'
              ? 'flex items-end justify-around gap-1 px-1 py-1'
              : tab === 'tournament'
                ? 'flex justify-around rounded-full border border-sky-200/20 bg-[#152234]/90 py-2 text-sky-100 shadow-[0_10px_30px_rgba(0,0,0,0.35)] backdrop-blur-xl'
                : 'flex justify-around rounded-full border border-white/10 bg-slate-950/90 py-2 text-slate-100 shadow-xl backdrop-blur-xl'}
          >
            {(
              [
                ['profile', 'Профиль'],
                ['schemes', 'Схемы'],
                ['tournament', 'Турнир'],
                ['leaderboard', 'Таблица'],
                ['league', 'Лиги'],
              ] as [Tab, string][]
            ).map(([id, label]) => {
              const active = tab === id;
              return tab === 'schemes' ? (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className="flex w-[58px] flex-col items-center gap-1 rounded-full text-slate-300/75 transition"
                >
                  <span className={`flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-xl transition ${active ? 'border-sky-100/55 bg-[#1d3147]/95 text-sky-50 shadow-[0_0_16px_rgba(125,211,252,0.34),inset_0_1px_0_rgba(225,246,255,0.28)]' : 'border-sky-200/25 bg-[#152234]/90 text-slate-300 shadow-[0_4px_12px_rgba(5,14,26,0.4)]'}`}>
                    <TabIcon id={id} active={active} fantasy />
                  </span>
                  <span className={`text-[9px] font-bold leading-none ${active ? 'text-sky-50' : 'text-slate-300/80'}`}>{label}</span>
                </button>
              ) : tab === 'tournament' ? (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`flex min-w-[78px] flex-col items-center gap-1 rounded-full px-3 py-1 transition ${active ? 'text-sky-50' : 'text-slate-300/70'}`}
                >
                  <span className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${active ? 'border-sky-100/45 bg-sky-100/10 shadow-[0_0_14px_rgba(125,211,252,0.22)]' : 'border-transparent bg-transparent'}`}>
                    <TabIcon id={id} active={active} fantasy />
                  </span>
                  <span className="text-[9px] font-semibold leading-none">{label}</span>
                </button>
              ) : (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`flex flex-col items-center px-6 py-1.5 rounded-full transition ${active ? 'bg-sky-300 text-slate-900' : 'opacity-60'}`}
                >
                  <TabIcon id={id} />
                  <span className="text-[10px] font-bold mt-0.5">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {trackerScheme && (
        <TrackerScreen
          key={trackerScheme.id}
          scheme={trackerScheme}
          onBack={() => setTrackerId(null)}
          onProgress={updateProgress}
          onActivityDuration={recordTrackerDuration}
          xp={economy.xp}
          leaguePoints={economy.leaguePoints}
          heroStars={economy.heroStars}
        />
      )}
      <CelebrationModal
        isOpen={levelCelebration !== null}
        onClose={() => setLevelCelebration(null)}
        title="НОВЫЙ УРОВЕНЬ!"
        subtitle={`Достигнут уровень ${levelCelebration ?? ''}`}
        heroName={user.name}
        heroTitle={`Уровень ${levelCelebration ?? ''}`}
        heroImage="/heroes/vyuna-full.jpg"
        stars={economy.heroStars}
        rewards={[{ id: 'xp-level', text: `Опыт: ${economy.xp.toLocaleString('ru-RU')} XP` }]}
      />
    </div>
  );
}
