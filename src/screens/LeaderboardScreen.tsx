import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Crown, RefreshCw, Trophy } from 'lucide-react';
import { getSupabaseClient } from '@/lib/supabase';

interface LeaderboardEntry {
  place: number;
  display_name: string;
  stitched_crosses: number;
  updated_at: string;
}

interface Props {
  cloudMode: boolean;
  onBack: () => void;
}

export function LeaderboardScreen({ cloudMode, onBack }: Props) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const loadLeaderboard = useCallback(async () => {
    if (!cloudMode) {
      setError('Общий рейтинг доступен только при входе в облачный аккаунт.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const client = await getSupabaseClient();
      if (!client) throw new Error('Облачное подключение не настроено.');
      const { data, error: queryError } = await client.rpc('get_tournament_leaderboard', { limit_rows: 100 });
      if (queryError) throw queryError;
      setEntries((data ?? []) as LeaderboardEntry[]);
    } catch {
      setError('Турнирная таблица пока не подключена к облаку. Для неё нужна миграция Supabase; ваши данные не затронуты.');
    } finally {
      setLoading(false);
    }
  }, [cloudMode]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  return (
    <div className="min-h-dvh bg-[#0c1624] text-slate-100">
      <div className="mx-auto min-h-dvh max-w-[430px] bg-gradient-to-b from-[#10263b]/90 via-[#0d1d2d]/95 to-[#091522] px-4 pb-28 pt-[max(16px,env(safe-area-inset-top))]">
        <header className="relative z-30 mb-5 flex items-center gap-3">
          <button type="button" onClick={onBack} aria-label="Назад к выбору схемы" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sky-100/25 bg-sky-100/10 text-sky-50 backdrop-blur-md">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-100/70">ХоббиЛига</p>
            <h1 className="font-display text-xl text-slate-100">Турнирная таблица</h1>
          </div>
          <button type="button" onClick={() => void loadLeaderboard()} disabled={loading} aria-label="Обновить таблицу" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sky-100/20 bg-sky-100/[0.06] text-sky-100 disabled:opacity-50">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </header>

        <section className="mb-4 rounded-2xl border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_8px_24px_rgba(0,0,0,0.25)] backdrop-blur-md">
          <div className="flex items-center gap-2 text-cyan-100"><Trophy className="h-4 w-4" /><h2 className="font-display text-sm">ОБЩИЙ РЕЙТИНГ УЧАСТНИЦ</h2></div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-400">Позиции рассчитаны по числу крестиков во всех схемах облачных аккаунтов. Email и другие личные данные не показываются.</p>
        </section>

        {error ? (
          <section role="status" className="rounded-2xl border border-sky-100/15 bg-slate-900/60 p-4 text-center">
            <p className="text-sm leading-relaxed text-slate-300">{error}</p>
            {cloudMode && <button type="button" onClick={() => void loadLeaderboard()} disabled={loading} className="mt-3 rounded-full border border-sky-100/25 bg-sky-100/10 px-4 py-2 text-xs font-semibold text-sky-100 disabled:opacity-50">Повторить</button>}
          </section>
        ) : loading && entries.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">Загружаем рейтинг…</p>
        ) : entries.length === 0 ? (
          <section className="rounded-2xl border border-sky-100/15 bg-slate-900/60 p-5 text-center">
            <Trophy className="mx-auto h-7 w-7 text-sky-100/65" />
            <p className="mt-2 text-sm text-slate-300">Пока нет участников с вышитыми крестиками в облачном рейтинге.</p>
          </section>
        ) : (
          <ol className="space-y-2">
            {entries.map((entry) => (
              <li key={`${entry.place}-${entry.display_name}`} className="flex items-center gap-3 rounded-2xl border border-sky-100/15 bg-gradient-to-b from-[#172536]/85 to-[#101b29]/90 px-3 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-sm font-bold tabular-nums ${entry.place === 1 ? 'border-amber-200/35 bg-amber-100/10 text-amber-100' : 'border-sky-100/15 bg-sky-100/[0.05] text-sky-100/85'}`}>
                  {entry.place === 1 ? <Crown className="h-4 w-4" /> : entry.place}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-100">{entry.display_name}</span>
                <span className="shrink-0 text-right text-xs font-bold tabular-nums text-cyan-100">{Number(entry.stitched_crosses).toLocaleString('ru-RU')}<span className="ml-1 font-normal text-slate-400">кр.</span></span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
