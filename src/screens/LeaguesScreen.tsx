import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowLeft, Award, Crown, DoorOpen, Pencil, Plus, RefreshCw, ShieldCheck, UsersRound } from 'lucide-react';
import type { AccountRole } from '@/lib/auth';
import { getSupabaseClient } from '@/lib/supabase';

interface LeagueRecord {
  id: string;
  name: string;
  level: string;
  owner_id: string;
  owner_name: string;
  motto: string;
  announcement: string;
  accepts_new_members: boolean;
  join_conditions: string;
  bonus_description: string;
  participant_count: number;
}

interface MembershipRecord { league_id: string; status: 'pending' | 'active' | 'rejected' }
interface JoinRequest { user_id: string; display_name: string; requested_at: string }
interface LeagueDraft {
  id: string | null;
  name: string;
  level: string;
  motto: string;
  announcement: string;
  acceptsNewMembers: boolean;
  joinConditions: string;
  bonusDescription: string;
}

interface Props {
  cloudMode: boolean;
  userId: string;
  role: AccountRole;
  onBack: () => void;
}

const emptyDraft = (): LeagueDraft => ({ id: null, name: '', level: '', motto: '', announcement: '', acceptsNewMembers: false, joinConditions: '', bonusDescription: '' });
const inputClass = 'h-11 w-full rounded-xl border border-sky-100/15 bg-slate-950/35 px-3 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-sky-200/45';

export function LeaguesScreen({ cloudMode, userId, role, onBack }: Props) {
  const [leagues, setLeagues] = useState<LeagueRecord[]>([]);
  const [memberships, setMemberships] = useState<MembershipRecord[]>([]);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<LeagueDraft | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const isAdmin = role === 'admin';

  const refresh = useCallback(async () => {
    if (!cloudMode) {
      setError('Для участия в Лигах войдите в облачный аккаунт.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const client = await getSupabaseClient();
      if (!client) throw new Error('Облачное подключение не настроено.');
      const [{ data: leagueRows, error: leagueError }, { data: membershipRows, error: membershipError }] = await Promise.all([
        client.rpc('get_community_leagues'),
        client.from('community_league_members').select('league_id, status').eq('user_id', userId),
      ]);
      if (leagueError) throw leagueError;
      if (membershipError) throw membershipError;
      setLeagues((leagueRows ?? []) as LeagueRecord[]);
      setMemberships((membershipRows ?? []) as MembershipRecord[]);
    } catch {
      setError('Список Лиг ещё не подключён. Требуется применить миграцию Supabase; сохранённые данные не затронуты.');
    } finally {
      setLoading(false);
    }
  }, [cloudMode, userId]);

  useEffect(() => { void refresh(); }, [refresh]);

  const loadRequests = async (leagueId: string) => {
    try {
      const client = await getSupabaseClient();
      if (!client) return;
      const { data, error: requestError } = await client.rpc('get_community_league_requests', { p_league_id: leagueId });
      if (requestError) throw requestError;
      setRequests((data ?? []) as JoinRequest[]);
    } catch {
      setRequests([]);
    }
  };

  const saveLeague = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft) return;
    setSaving(true);
    setError('');
    try {
      const client = await getSupabaseClient();
      if (!client) throw new Error('Облачное подключение не настроено.');
      const { error: saveError } = await client.rpc('save_community_league', {
        p_id: draft.id,
        p_name: draft.name.trim(),
        p_level: draft.level.trim(),
        p_motto: draft.motto.trim(),
        p_announcement: draft.announcement.trim(),
        p_accepts_new_members: draft.acceptsNewMembers,
        p_join_conditions: draft.joinConditions.trim(),
        p_bonus_description: draft.bonusDescription.trim(),
      });
      if (saveError) throw saveError;
      setDraft(null);
      setNotice('Данные Лиги сохранены.');
      await refresh();
    } catch {
      setError('Не удалось сохранить Лигу. Проверьте права администратора или владельца.');
    } finally {
      setSaving(false);
    }
  };

  const requestToJoin = async (leagueId: string) => {
    setError('');
    try {
      const client = await getSupabaseClient();
      if (!client) throw new Error('Облачное подключение не настроено.');
      const { error: requestError } = await client.rpc('request_to_join_community_league', { p_league_id: leagueId });
      if (requestError) throw requestError;
      setNotice('Заявка отправлена владельцу Лиги.');
      await refresh();
    } catch {
      setError('Не удалось отправить заявку. Возможно, Лига уже закрыла набор.');
    }
  };

  const reviewRequest = async (leagueId: string, memberId: string, approved: boolean) => {
    try {
      const client = await getSupabaseClient();
      if (!client) return;
      const { error: reviewError } = await client.rpc('review_community_league_request', { p_league_id: leagueId, p_user_id: memberId, p_approved: approved });
      if (reviewError) throw reviewError;
      await Promise.all([refresh(), loadRequests(leagueId)]);
    } catch {
      setError('Не удалось обработать заявку. Доступ есть только у владельца Лиги и администратора.');
    }
  };

  const membershipStatus = (leagueId: string) => memberships.find((membership) => membership.league_id === leagueId)?.status;

  return (
    <div className="min-h-dvh bg-[#0c1624] text-slate-100">
      <main className="mx-auto min-h-dvh max-w-[430px] bg-gradient-to-b from-[#10263b]/90 via-[#0d1d2d]/95 to-[#091522] px-4 pb-10 pt-[max(16px,env(safe-area-inset-top))]">
        <header className="relative z-30 mb-4 flex items-center gap-3">
          <button type="button" onClick={onBack} aria-label="Назад" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sky-100/25 bg-sky-100/10 text-sky-50"><ArrowLeft className="h-5 w-5" /></button>
          <div className="min-w-0 flex-1"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-cyan-100/70">ХоббиЛига</p><h1 className="font-display text-xl text-slate-100">Лиги</h1></div>
          <button type="button" onClick={() => void refresh()} disabled={loading} aria-label="Обновить список Лиг" className="flex h-10 w-10 items-center justify-center rounded-full border border-sky-100/20 bg-sky-100/[0.06] text-sky-100 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /></button>
        </header>

        <section className="mb-4 rounded-2xl border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_8px_24px_rgba(0,0,0,0.25)] backdrop-blur-md">
          <div className="flex items-center gap-2"><Award className="h-4 w-4 text-cyan-100" /><h2 className="font-display text-sm">СООБЩЕСТВА И ЛИГИ</h2></div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-400">У каждой Лиги свой уровень, владелец и девиз. Откройте карточку, чтобы прочитать объявление и условия набора.</p>
          {isAdmin && <button type="button" onClick={() => { setNotice(''); setDraft(emptyDraft()); }} className="mt-3 inline-flex h-9 items-center gap-2 rounded-full border border-sky-100/25 bg-sky-100/10 px-4 text-xs font-semibold text-sky-50"><Plus className="h-4 w-4" />Создать Лигу</button>}
        </section>

        {notice && <p role="status" className="mb-3 rounded-xl border border-cyan-100/15 bg-cyan-100/[0.04] px-3 py-2 text-[11px] text-cyan-100/85">{notice}</p>}
        {error && <p role="alert" className="mb-3 rounded-xl border border-rose-100/15 bg-rose-100/[0.04] px-3 py-2 text-[11px] leading-relaxed text-rose-100/85">{error}</p>}

        {draft && (
          <section className="mb-4 rounded-2xl border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-4">
            <h2 className="mb-3 font-display text-sm">{draft.id ? 'ПАРАМЕТРЫ ЛИГИ' : 'НОВАЯ ЛИГА'}</h2>
            <form onSubmit={saveLeague} className="space-y-3">
              <label className="block text-xs text-slate-300">Название<input required minLength={2} maxLength={60} className={`${inputClass} mt-1`} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label>
              <label className="block text-xs text-slate-300">Уровень Лиги<input required maxLength={40} placeholder="Например, Серебряная" className={`${inputClass} mt-1`} value={draft.level} onChange={(event) => setDraft({ ...draft, level: event.target.value })} /></label>
              <label className="block text-xs text-slate-300">Девиз<input maxLength={160} className={`${inputClass} mt-1`} value={draft.motto} onChange={(event) => setDraft({ ...draft, motto: event.target.value })} /></label>
              <label className="block text-xs text-slate-300">Объявление<textarea maxLength={2000} rows={3} className={`${inputClass} mt-1 h-auto py-2`} value={draft.announcement} onChange={(event) => setDraft({ ...draft, announcement: event.target.value })} /></label>
              <label className="flex items-center gap-2 rounded-xl border border-sky-100/10 bg-slate-950/20 p-3 text-xs text-slate-200"><input type="checkbox" checked={draft.acceptsNewMembers} onChange={(event) => setDraft({ ...draft, acceptsNewMembers: event.target.checked })} className="accent-sky-300" />Принимает новых участниц</label>
              <label className="block text-xs text-slate-300">Условия вступления<textarea maxLength={1200} rows={2} className={`${inputClass} mt-1 h-auto py-2`} value={draft.joinConditions} onChange={(event) => setDraft({ ...draft, joinConditions: event.target.value })} /></label>
              <label className="block text-xs text-slate-300">Бонусы Лиги <span className="text-slate-500">(необязательно)</span><textarea maxLength={800} rows={2} className={`${inputClass} mt-1 h-auto py-2`} value={draft.bonusDescription} onChange={(event) => setDraft({ ...draft, bonusDescription: event.target.value })} /></label>
              <div className="flex gap-2"><button type="submit" disabled={saving} className="h-10 flex-1 rounded-xl border border-sky-100/25 bg-sky-100/10 text-xs font-semibold text-sky-50 disabled:opacity-50">{saving ? 'Сохраняем…' : 'Сохранить'}</button><button type="button" onClick={() => setDraft(null)} className="h-10 rounded-xl border border-white/10 px-4 text-xs text-slate-300">Отмена</button></div>
            </form>
          </section>
        )}

        {loading && leagues.length === 0 ? <p className="py-8 text-center text-sm text-slate-400">Загружаем Лиги…</p> : leagues.length === 0 && !error ? (
          <section className="rounded-2xl border border-dashed border-sky-100/15 bg-slate-900/30 p-5 text-center text-sm text-slate-400">Лиги пока не созданы.</section>
        ) : (
          <div className="space-y-3">
            {leagues.map((league) => {
              const expanded = expandedId === league.id;
              const status = membershipStatus(league.id);
              const mayEdit = isAdmin || league.owner_id === userId;
              const mayReview = isAdmin || league.owner_id === userId;
              return (
                <article key={league.id} className="overflow-hidden rounded-2xl border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 shadow-[0_8px_24px_rgba(0,0,0,0.25)] backdrop-blur-md">
                  <button type="button" onClick={() => { const next = expanded ? null : league.id; setExpandedId(next); if (next && mayReview) void loadRequests(league.id); }} className="block w-full p-4 text-left">
                    <div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-100/20 bg-sky-100/[0.06] text-cyan-100"><Crown className="h-5 w-5" /></span><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate font-display text-lg font-semibold text-sky-50">{league.name}</span><span className="shrink-0 rounded-full border border-sky-100/15 bg-sky-100/[0.05] px-2 py-1 text-[10px] text-cyan-100">{league.level}</span></span><span className="mt-1 block truncate text-[11px] text-slate-400">{league.motto || 'Девиз не указан'}</span><span className="mt-2 flex items-center gap-1 text-[10px] text-slate-500"><UsersRound className="h-3.5 w-3.5" />{Number(league.participant_count).toLocaleString('ru-RU')} участниц · владелец: {league.owner_name}</span></span></div>
                  </button>
                  {expanded && (
                    <div className="space-y-3 border-t border-white/10 px-4 pb-4 pt-3">
                      {league.announcement && <div><h3 className="text-[10px] font-bold uppercase tracking-wide text-sky-200/65">Объявление</h3><p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-200">{league.announcement}</p></div>}
                      <div className="rounded-xl border border-sky-100/10 bg-slate-950/20 p-3"><p className="text-xs font-semibold text-sky-100">{league.accepts_new_members ? 'Принимает новых участниц' : 'Набор закрыт'}</p>{league.accepts_new_members && <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-slate-300">{league.join_conditions || 'Условия вступления уточняются у владельца.'}</p>}</div>
                      {league.bonus_description && <div className="rounded-xl border border-cyan-100/10 bg-cyan-100/[0.035] p-3"><h3 className="text-[10px] font-bold uppercase tracking-wide text-cyan-100/75">Бонусы Лиги</h3><p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-slate-300">{league.bonus_description}</p></div>}
                      {!mayEdit && league.accepts_new_members && status !== 'active' && <button type="button" onClick={() => void requestToJoin(league.id)} className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-sky-100/25 bg-sky-100/10 text-xs font-semibold text-sky-50"><DoorOpen className="h-4 w-4" />{status === 'pending' ? 'Заявка отправлена' : status === 'rejected' ? 'Подать заявку повторно' : 'Подать заявку'}</button>}
                      {!mayEdit && status === 'active' && <p className="text-center text-xs font-semibold text-cyan-100">Вы участница этой Лиги</p>}
                      {mayEdit && <button type="button" onClick={() => setDraft({ id: league.id, name: league.name, level: league.level, motto: league.motto, announcement: league.announcement, acceptsNewMembers: league.accepts_new_members, joinConditions: league.join_conditions, bonusDescription: league.bonus_description })} className="inline-flex h-9 items-center gap-2 rounded-xl border border-sky-100/20 bg-sky-100/[0.06] px-3 text-xs text-sky-100"><Pencil className="h-3.5 w-3.5" />Изменить параметры</button>}
                      {mayReview && <div className="border-t border-white/10 pt-3"><h3 className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-sky-200/70"><ShieldCheck className="h-3.5 w-3.5" />Заявки на вступление</h3>{requests.length ? <div className="space-y-2">{requests.map((request) => <div key={request.user_id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/20 p-2"><span className="min-w-0 flex-1 truncate text-xs text-slate-200">{request.display_name}</span><button type="button" onClick={() => void reviewRequest(league.id, request.user_id, true)} className="rounded-lg border border-cyan-100/20 bg-cyan-100/[0.06] px-2 py-1 text-[10px] text-cyan-100">Принять</button><button type="button" onClick={() => void reviewRequest(league.id, request.user_id, false)} className="rounded-lg border border-white/10 px-2 py-1 text-[10px] text-slate-400">Отклонить</button></div>)}</div> : <p className="text-[11px] text-slate-500">Новых заявок нет.</p>}</div>}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
