import { useMemo, useState } from 'react';
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { ArrowLeft, CalendarClock, Check, CirclePlus, Gift, Grid3X3, Mail, Plus, ShieldCheck, Snowflake, Spool, Trash2, Trophy, UsersRound } from 'lucide-react';
import { countStitched, makeId } from '@/lib/store';
import type { Scheme, TournamentEvent, TournamentFormatFilter, TournamentState } from '@/lib/store';
import type { AccountRole } from '@/lib/auth';

interface Props {
  schemes: Scheme[];
  events: TournamentEvent[];
  setEvents: Dispatch<SetStateAction<TournamentEvent[]>>;
  tournament: TournamentState;
  userId: string;
  userRole: AccountRole;
  onAssignOrganizer: (email: string, role: 'organizer' | 'member') => Promise<void>;
  onBack: () => void;
  onOpenTournament: (id: string) => void;
}

type FormatOption = '45plus' | 'multicolor' | 'monochrome' | '48hours' | 'open';

const FORMATS: { id: FormatOption; label: string }[] = [
  { id: '45plus', label: 'Сложные схемы (45+ цветов)' },
  { id: 'multicolor', label: 'Многоцветки' },
  { id: 'monochrome', label: 'Монохром' },
  { id: '48hours', label: 'Быстрый (48 часов)' },
  { id: 'open', label: 'Свободный отшив' },
];

function uniqueThreadCount(schemes: Scheme[]): number {
  return new Set(schemes.flatMap((scheme) => scheme.colors
    .filter((color) => color.count > 0)
    .map((color) => color.blend?.length
      ? color.blend.map((part) => `${part.brand}-${part.number}-${part.strands}`).join('+')
      : `${color.brand ?? 'DMC'}-${color.number ?? color.hex}`))).size;
}

export function AdminTournamentsScreen({ schemes, events, setEvents, tournament, userId, userRole, onAssignOrganizer, onBack, onOpenTournament }: Props) {
  const [title, setTitle] = useState('');
  const [format, setFormat] = useState<FormatOption>('45plus');
  const [participantCount, setParticipantCount] = useState(0);
  const [participantLimit, setParticipantLimit] = useState(100);
  const [noLimit, setNoLimit] = useState(false);
  const [duration, setDuration] = useState(7);
  const [durationUnit, setDurationUnit] = useState<'hours' | 'days'>('days');
  const [status, setStatus] = useState<'active' | 'draft'>('active');
  const [prizes, setPrizes] = useState(['+100 ОЛ за завершение', '+150 XP', 'Звезда героини', 'Игольница в мастерской']);
  const [formError, setFormError] = useState('');
  const [organizerEmail, setOrganizerEmail] = useState('');
  const [organizerAction, setOrganizerAction] = useState<'organizer' | 'member'>('organizer');
  const [roleSaving, setRoleSaving] = useState(false);
  const [roleNotice, setRoleNotice] = useState('');

  const crosses = schemes.reduce((sum, scheme) => sum + countStitched(scheme), 0);
  const threads = useMemo(() => uniqueThreadCount(schemes), [schemes]);
  const customEvents = events.filter((event) => userRole === 'admin' ? Boolean(event.createdByAdmin || event.createdBy) : event.createdBy === userId);

  const submitOrganizerRole = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRoleSaving(true);
    setRoleNotice('');
    try {
      await onAssignOrganizer(organizerEmail.trim(), organizerAction);
      setRoleNotice(organizerAction === 'organizer' ? 'Права организатора выданы. Они появятся после повторного входа пользователя.' : 'Права организатора сняты. Изменение вступит в силу после повторного входа пользователя.');
      setOrganizerEmail('');
    } catch (error) {
      setRoleNotice(error instanceof Error ? error.message : 'Не удалось изменить роль.');
    } finally {
      setRoleSaving(false);
    }
  };

  const createEvent = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    const validPrizes = prizes.map((prize) => prize.trim()).filter(Boolean);
    if (!cleanTitle) {
      setFormError('Введите название турнира.');
      return;
    }
    if (duration < 1 || !Number.isFinite(duration)) {
      setFormError('Укажите длительность от 1 часа.');
      return;
    }
    if (!noLimit && Math.floor(participantCount) > Math.floor(participantLimit)) {
      setFormError('Начальное число участниц не может превышать лимит мест.');
      return;
    }
    const selected = FORMATS.find((option) => option.id === format)!;
    const durationMs = duration * (durationUnit === 'days' ? 24 : 1) * 60 * 60 * 1000;
    const durationHours = duration * (durationUnit === 'days' ? 24 : 1);
    const filter: TournamentFormatFilter[] = format === 'open' ? [] : [format];
    const formatLabel = format === 'open'
      ? 'Свободный отшив · любая схема'
      : selected.id === '45plus'
        ? 'Сложные схемы · более 45 цветов'
        : selected.id === 'multicolor'
          ? 'Многоцветки'
          : selected.id === 'monochrome'
            ? 'Монохром'
            : 'Быстрый турнир · 48 часов';
    const createdAt = Date.now();
    const eventData: TournamentEvent = {
      id: `custom-${makeId()}`,
      title: cleanTitle,
      subtitle: 'Турнир сообщества · авторский формат',
      formatLabel,
      filters: filter,
      participantCount: Math.max(0, Math.floor(participantCount)),
      participantLimit: noLimit ? null : Math.max(1, Math.floor(participantLimit)),
      endsAt: createdAt + durationMs,
      durationLabel: durationHours >= 24 ? `${Math.floor(durationHours / 24)}д ${durationHours % 24}ч` : `${durationHours}ч`,
      durationHours,
      reportIntervalHours: 12,
      prizes: validPrizes,
      rewardNote: '12-часовые отчёты · 5 минут на фото · опоздание: 90% до 30 минут, затем 70%',
      status,
      createdByAdmin: userRole === 'admin',
      createdBy: userId,
    };
    setEvents((current) => [eventData, ...current]);
    setFormError('');
    setTitle('');
  };

  const toggleStatus = (id: string) => {
    setEvents((current) => current.map((event) => {
      if (event.id !== id) return event;
      if (event.status === 'draft') {
        const durationHours = event.durationHours ?? Math.max(1, Math.ceil((event.endsAt - Date.now()) / 3_600_000));
        const endsAt = Date.now() + durationHours * 3_600_000;
        return { ...event, status: 'active', endsAt };
      }
      return { ...event, status: 'draft' };
    }));
  };

  const removeEvent = (id: string) => {
    if (!window.confirm('Удалить этот созданный турнир?')) return;
    setEvents((current) => current.filter((event) => event.id !== id));
  };

  return (
    <div className="min-h-dvh bg-[#0c1624] font-montserrat text-slate-100">
      <main className="mx-auto min-h-dvh w-full max-w-[430px] px-4 pb-12 pt-[max(12px,env(safe-area-inset-top))]">
        <header className="mb-5 rounded-b-2xl border-x border-b border-sky-100/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/90 px-3 pb-3 pt-2 shadow-[0_8px_25px_rgba(0,0,0,0.24)] backdrop-blur-md">
          <div className="grid grid-cols-[40px_1fr_auto] items-center gap-2">
            <button type="button" onClick={onBack} aria-label="Назад" className="flex h-10 w-10 items-center justify-center rounded-full border border-sky-100/25 bg-sky-100/10 text-sky-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_4px_12px_rgba(0,0,0,0.2)]"><ArrowLeft className="h-5 w-5" /></button>
            <h1 className="text-center font-hero text-[23px] font-semibold leading-tight text-sky-50">{userRole === 'admin' ? 'Админка турниров' : 'Управление турнирами'}</h1>
            <div className="flex min-w-[93px] flex-col gap-1"><ResourcePill icon={<Grid3X3 className="h-3 w-3" />} value={`${crosses.toLocaleString('ru-RU')} кр.`} /><ResourcePill icon={<Spool className="h-3 w-3" />} value={`${threads} нитей`} /></div>
          </div>
        </header>

        {userRole === 'admin' && (
          <section className="mb-5 rounded-[25px] border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-4 shadow-[0_12px_28px_rgba(0,0,0,0.25)] backdrop-blur-md">
            <div className="mb-3 flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-100/20 bg-sky-100/[0.07] text-cyan-100"><ShieldCheck className="h-5 w-5" /></span><div><p className="text-[13px] font-medium uppercase tracking-[0.12em] text-sky-200/70">ДОСТУП</p><h2 className="font-hero text-[21px] font-semibold text-sky-50">Организаторы</h2></div></div>
            <form onSubmit={submitOrganizerRole} className="space-y-2.5">
              <Field label="Email существующего аккаунта"><input type="email" required value={organizerEmail} onChange={(event) => setOrganizerEmail(event.target.value)} placeholder="organizer@example.com" className={inputClass} /></Field>
              <Field label="Действие"><select value={organizerAction} onChange={(event) => setOrganizerAction(event.target.value as 'organizer' | 'member')} className={inputClass}><option value="organizer">Выдать права организатора</option><option value="member">Снять права организатора</option></select></Field>
              <button type="submit" disabled={roleSaving} className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-sky-100/25 bg-sky-100/10 text-xs font-semibold text-sky-50 disabled:opacity-50"><Mail className="h-4 w-4" />{roleSaving ? 'Сохраняем…' : 'Изменить доступ'}</button>
            </form>
            {roleNotice && <p role="status" className="mt-2 text-[11px] leading-relaxed text-cyan-100/80">{roleNotice}</p>}
            <p className="mt-2 text-[10px] leading-relaxed text-slate-500">Организатор управляет только своими турнирами. Права выдаются аккаунту по подтверждённой почте.</p>
          </section>
        )}

        <section className="mb-5 rounded-[25px] border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-4 shadow-[0_12px_28px_rgba(0,0,0,0.25),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-md">
          <div className="mb-4 flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-100/20 bg-sky-100/[0.07] text-cyan-100"><CirclePlus className="h-5 w-5" /></span><div><p className="text-[13px] font-medium uppercase leading-normal tracking-[0.12em] text-sky-200/70">НОВОЕ СОБЫТИЕ</p><h2 className="font-hero text-[23px] font-semibold leading-none text-sky-50">Создать турнир</h2></div></div>

          <form onSubmit={createEvent} className="space-y-3">
            <Field label="Название турнира"><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} placeholder="Например, Ледяной марафон" className={inputClass} /></Field>

            <Field label="Формат схем">
              <div className="flex flex-wrap gap-1.5">
                {FORMATS.map((option) => {
                  const selected = format === option.id;
                  return <button key={option.id} type="button" aria-pressed={selected} onClick={() => { setFormat(option.id); if (option.id === '48hours') { setDuration(48); setDurationUnit('hours'); } }} className={`rounded-full border px-3 py-2 text-[13px] leading-normal transition ${selected ? 'border-sky-100/55 bg-sky-100/15 text-sky-50 shadow-[0_0_12px_rgba(125,211,252,0.15)]' : 'border-sky-100/15 bg-slate-950/20 text-slate-300'}`}>{option.label}</button>;
                })}
              </div>
            </Field>

            <div className="grid grid-cols-2 gap-2">
              <Field label="Участниц на старте"><input type="number" min={0} step={1} value={participantCount} onChange={(event) => setParticipantCount(Number(event.target.value))} className={inputClass} /></Field>
              <Field label="Лимит мест"><input type="number" min={1} step={1} value={participantLimit} disabled={noLimit} onChange={(event) => setParticipantLimit(Number(event.target.value))} className={`${inputClass} disabled:opacity-35`} /></Field>
            </div>
            <label className="flex w-fit cursor-pointer items-center gap-2 text-sm leading-normal text-slate-200"><input type="checkbox" checked={noLimit} onChange={(event) => setNoLimit(event.target.checked)} className="accent-sky-300" />Без лимита</label>

            <Field label="Призы и награды">
              <div className="space-y-1.5">
                {prizes.map((prize, index) => <div key={index} className="flex items-center gap-1.5"><Gift className="h-3.5 w-3.5 shrink-0 text-sky-200/70" /><input value={prize} onChange={(event) => setPrizes((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} placeholder="Например, 100 очков Лиги" className={`${inputClass} h-9`} /><button type="button" aria-label="Удалить награду" onClick={() => setPrizes((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-sky-100/10 text-slate-500 hover:text-sky-100"><Trash2 className="h-3.5 w-3.5" /></button></div>)}
                <button type="button" onClick={() => setPrizes((current) => [...current, ''])} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-sky-100/20 px-3 py-2 text-[13px] font-medium leading-normal text-sky-100"><Plus className="h-3 w-3" />Добавить награду</button>
              </div>
            </Field>

            <div className="grid grid-cols-2 gap-2">
              <Field label="Длительность"><div className="flex gap-1"><input type="number" min={1} step={1} value={duration} onChange={(event) => setDuration(Number(event.target.value))} className={`${inputClass} min-w-0`} /><select value={durationUnit} onChange={(event) => setDurationUnit(event.target.value as 'hours' | 'days')} className={`${inputClass} w-[76px] px-2`}><option value="hours">часов</option><option value="days">дней</option></select></div></Field>
              <Field label="Статус"><select value={status} onChange={(event) => setStatus(event.target.value as 'active' | 'draft')} className={inputClass}><option value="active">Активен</option><option value="draft">Черновик</option></select></Field>
            </div>

            <div className="rounded-2xl border border-sky-100/12 bg-slate-950/20 p-3 text-[13px] leading-normal text-slate-300"><div className="mb-1 flex items-center gap-1.5 text-sm font-semibold leading-normal text-sky-100/90"><ShieldCheck className="h-3.5 w-3.5" />Правила отчётов</div>Отчёт каждые 12 часов от времени предыдущей сдачи. На фото — 5 минут: камера, код и листок с кодом от руки. Опоздание до 30 минут засчитывается с коэффициентом 90%, позже — 70%; серия в срок сбрасывается.</div>
            {formError && <p role="alert" className="text-sm leading-normal text-rose-200">{formError}</p>}
            <button type="submit" className="relative flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-full border border-[#dcf8ff]/80 bg-gradient-to-b from-[#c4f4ff] via-[#85dcf7] to-[#5cbce3] text-sm font-semibold tracking-[0.04em] text-[#0c2740] shadow-[0_0_22px_rgba(125,211,252,0.35),inset_0_2px_4px_rgba(255,255,255,0.85)]"><Snowflake className="absolute left-3 h-4 w-4 text-white/75" /><Check className="h-4 w-4" />СОЗДАТЬ ТУРНИР<Snowflake className="absolute right-3 h-4 w-4 text-white/75" /></button>
          </form>
        </section>

        <section>
          <div className="mb-3 flex items-end justify-between"><div><p className="text-[13px] font-bold uppercase tracking-[0.14em] text-sky-200/55">УПРАВЛЕНИЕ</p><h2 className="font-hero text-[22px] font-semibold text-sky-50">Созданные турниры</h2></div><span className="text-[13px] text-slate-500">{customEvents.length}</span></div>
          {customEvents.length ? <div className="space-y-2.5">{customEvents.map((event) => {
            const isParticipant = tournament.joinedTournamentIds?.includes(event.id) || tournament.joinedTournamentId === event.id;
            return <article key={event.id} className="rounded-2xl border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-3 shadow-[0_8px_20px_rgba(0,0,0,0.2)] backdrop-blur-md">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="truncate font-hero text-[19px] font-semibold text-sky-50">{event.title}</h3><p className="mt-0.5 text-[13px] text-slate-400">{event.formatLabel} · <UsersRound className="inline h-3 w-3" /> {event.participantCount + (isParticipant ? 1 : 0)} участниц · {event.participantLimit == null ? 'без лимита' : `лимит ${event.participantLimit}`}</p></div><span className={`shrink-0 rounded-full border px-2 py-1 text-[13px] font-semibold ${event.status === 'draft' ? 'border-slate-100/15 bg-slate-100/5 text-slate-400' : 'border-cyan-100/20 bg-cyan-100/[0.07] text-cyan-100'}`}>{event.status === 'draft' ? 'Черновик' : 'Активен'}</span></div>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-300"><Gift className="mr-1 inline h-3 w-3 text-sky-200" />{event.prizes.join(' · ') || 'Награды не заданы'}</p>
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/10 pt-2.5">
                <button type="button" onClick={() => onOpenTournament(event.id)} className="inline-flex h-8 items-center gap-1 rounded-full border border-sky-100/25 bg-sky-100/[0.06] px-3 text-[13px] font-semibold text-sky-100"><Trophy className="h-3 w-3" />Открыть</button>
                <button type="button" onClick={() => toggleStatus(event.id)} className="inline-flex h-8 items-center gap-1 rounded-full border border-sky-100/15 bg-slate-950/20 px-3 text-[13px] text-slate-300"><CalendarClock className="h-3 w-3" />{event.status === 'draft' ? 'Активировать' : 'В черновик'}</button>
                <button type="button" onClick={() => removeEvent(event.id)} className="ml-auto inline-flex h-8 items-center gap-1 rounded-full border border-sky-100/10 px-3 text-[13px] text-slate-500 hover:text-rose-200"><Trash2 className="h-3 w-3" />Удалить</button>
              </div>
            </article>;
          })}</div> : <div className="rounded-2xl border border-dashed border-sky-100/15 bg-slate-900/20 p-4 text-center text-[13px] text-slate-500">Созданные турниры появятся здесь.</div>}
          <p className="mt-3 text-center text-[13px] text-slate-600">Созданные турниры сохраняются в аккаунте. Черновики видны только в этой админке.</p>
        </section>
      </main>
    </div>
  );
}

const inputClass = 'h-11 w-full rounded-xl border border-sky-100/15 bg-slate-950/35 px-3 text-sm leading-normal text-slate-100 outline-none placeholder:text-slate-400 focus:border-sky-200/45 disabled:cursor-not-allowed';

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block min-w-0"><span className="mb-1 block text-[13px] font-medium leading-normal text-slate-300">{label}</span>{children}</label>;
}

function ResourcePill({ icon, value }: { icon: React.ReactNode; value: string }) {
  return <span className="flex items-center justify-between gap-1 rounded-full border border-sky-100/15 bg-slate-950/35 px-2 py-1 text-[13px] text-sky-50/90 shadow-inner backdrop-blur-md"><span className="text-sky-100">{icon}</span><span className="whitespace-nowrap tabular-nums">{value}</span></span>;
}
