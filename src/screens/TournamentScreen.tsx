import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Clock3,
  Crown,
  ExternalLink,
  FileCheck2,
  Grid3X3,
  Heart,
  MessageCircle,
  ShieldCheck,
  Snowflake,
  Spool,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import {
  countStitched,
  createTournamentReportCode,
  createTournamentReportLedger,
  isJoinedTournament,
  joinTournament,
  makeId,
  reportScoreMultiplier,
  schemeTotal,
  TOURNAMENT_REPORT_ATTEMPT_MS,
  TOURNAMENT_REPORT_WINDOW_MS,
  usePersistent,
} from '@/lib/store';
import type { Scheme, TournamentReportLedger, TournamentReportRecord, TournamentState } from '@/lib/store';
import type { TournamentEvent } from '@/lib/tournaments';

interface Props {
  schemes: Scheme[];
  tournament: TournamentState;
  tournamentEvent: TournamentEvent;
  setTournament: (v: TournamentState) => void;
  onOpenTracker: (id: string) => void;
  onBack?: () => void;
  userName?: string;
  onReportSubmitted?: (result: { onTime: boolean; multiplier: number; leaguePointsAwarded: number }) => void;
}

const DEFAULT_CHAT_URL = import.meta.env.VITE_TOURNAMENT_CHAT_URL?.trim() || '';

function formatDateTime(timestamp: number | null): string {
  if (timestamp === null) return 'ещё не сдавался';
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(timestamp);
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return '00:00:00';
  const seconds = Math.floor(ms / 1000);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return days > 0
    ? `${days} д ${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
    : `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function uniqueThreadCount(schemes: Scheme[]): number {
  return new Set(schemes.flatMap((scheme) => scheme.colors
    .filter((color) => color.count > 0)
    .map((color) => color.blend?.length
      ? color.blend.map((part) => `${part.brand}-${part.number}-${part.strands}`).join('+')
      : `${color.brand ?? 'DMC'}-${color.number ?? color.hex}`))).size;
}

export function TournamentScreen({ schemes, tournament, tournamentEvent, setTournament, onOpenTracker, onBack, userName = 'Ты', onReportSubmitted }: Props) {
  const savedMembership = tournament.tournamentMemberships?.[tournamentEvent.id]
    ?? (tournament.joinedTournamentId === tournamentEvent.id && tournament.joinedSchemeId
      ? { schemeId: tournament.joinedSchemeId, joinedAt: tournament.joinedAt ?? Date.now() }
      : null);
  const [now, setNow] = useState(Date.now());
  const [joinSchemeId, setJoinSchemeId] = useState<string | null>(() => savedMembership?.schemeId ?? null);
  const [ledger, setLedger] = usePersistent<TournamentReportLedger>(
    `hobbyleague:tournament:report-ledger:${tournamentEvent.id}`,
    createTournamentReportLedger(savedMembership?.joinedAt ?? null),
  );
  const reports = ledger.reports;
  const chatUrl = tournamentEvent.chatUrl ?? DEFAULT_CHAT_URL;
  const [reportOpen, setReportOpen] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState<Blob | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraStream = useRef<MediaStream | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [formError, setFormError] = useState('');
  const [attemptNotice, setAttemptNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isJoined = isJoinedTournament(tournament, tournamentEvent.id);
  const membershipJoinedAt = savedMembership?.joinedAt
    ?? (tournament.joinedTournamentId === tournamentEvent.id ? tournament.joinedAt : null);
  const mySchemeId = savedMembership?.schemeId
    ?? (tournament.joinedTournamentId === tournamentEvent.id ? tournament.joinedSchemeId : null);
  const myScheme = isJoined && mySchemeId ? schemes.find((scheme) => scheme.id === mySchemeId) : undefined;
  const myDone = myScheme ? countStitched(myScheme) : 0;
  const myTotal = myScheme ? schemeTotal(myScheme) : 0;
  const points = ledger.accumulatedPoints;
  const nextMilestone = (Math.floor(points / 1000) + 1) * 1000;
  const milestoneProgress = points % 1000;
  const lastReportAt = ledger.lastSubmittedAt;
  const reportDueAt = ledger.nextDeadlineAt ?? (isJoined && tournament.joinedAt ? tournament.joinedAt + TOURNAMENT_REPORT_WINDOW_MS : null);
  const reportWindowLeft = reportDueAt === null ? null : reportDueAt - now;
  const deadlineLabel = reportDueAt === null ? 'после вступления в турнир' : formatDateTime(reportDueAt);
  const crosses = schemes.reduce((sum, scheme) => sum + countStitched(scheme), 0);
  const threads = useMemo(() => uniqueThreadCount(schemes), [schemes]);
  const totalParticipants = tournamentEvent.participantCount + (isJoined ? 1 : 0);
  const isFull = tournamentEvent.participantLimit != null && totalParticipants >= tournamentEvent.participantLimit;
  const isFinished = now >= tournamentEvent.endsAt;
  const attempt = ledger.attempt;
  const attemptSecondsLeft = attempt ? Math.max(0, Math.ceil((attempt.expiresAt - now) / 1000)) : 0;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Start the first reporting window when a member joins; later windows are fixed at submission time.
  useEffect(() => {
    if (!isJoined || !membershipJoinedAt || ledger.lastSubmittedAt !== null || ledger.nextDeadlineAt !== null) return;
    setLedger((previous) => previous.lastSubmittedAt !== null || previous.nextDeadlineAt !== null
      ? previous
      : { ...previous, nextDeadlineAt: membershipJoinedAt! + TOURNAMENT_REPORT_WINDOW_MS });
  }, [isJoined, membershipJoinedAt, ledger.lastSubmittedAt, ledger.nextDeadlineAt, setLedger]);

  // Attempts are persisted with an absolute expiry, so a reload does not restart the five minutes.
  useEffect(() => {
    if (!attempt) return;
    const timer = window.setTimeout(() => {
      setLedger((previous) => previous.attempt?.code === attempt.code
        ? { ...previous, attempt: null }
        : previous);
      setReportOpen(false);
      setCapturedPhoto(null);
      setAttemptNotice('Пять минут истекли. Код аннулирован — нажмите «Отчёт», чтобы начать новую попытку.');
    }, Math.max(0, attempt.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [attempt, setLedger]);

  // Open only the live rear camera. No gallery or file input is offered in the report dialog.
  useEffect(() => {
    if (!reportOpen || !attempt || capturedPhoto) return;
    setCameraReady(false);
    setCameraError('');
    let cancelled = false;
    let stream: MediaStream | null = null;
    requestCameraStream()
      .then((mediaStream) => {
        if (cancelled) {
          mediaStream.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = mediaStream;
        cameraStream.current = mediaStream;
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          void videoRef.current.play().then(() => setCameraReady(true)).catch(() => {
            setCameraError('Не удалось включить предпросмотр. Проверьте разрешение на камеру и попробуйте снова.');
          });
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setCameraError(cameraErrorMessage(error));
      });
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
      const currentStream = cameraStream.current;
      if (currentStream && currentStream !== stream) currentStream.getTracks().forEach((track) => track.stop());
      cameraStream.current = null;
      setCameraReady(false);
    };
  }, [reportOpen, attempt?.code, attempt?.expiresAt, capturedPhoto]);

  useEffect(() => {
    if (!capturedPhoto) {
      setPhotoPreview(null);
      return;
    }
    const url = URL.createObjectURL(capturedPhoto);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [capturedPhoto]);

  const confirmTournamentJoin = () => {
    if (!joinSchemeId || isFull || isFinished || tournamentEvent.status === 'draft') return;
    setTournament(joinTournament(tournament, tournamentEvent.id, joinSchemeId, Date.now()));
  };

  const startReportAttempt = () => {
    if (!myScheme || isFinished) return;
    const startedAt = Date.now();
    if (ledger.attempt && ledger.attempt.expiresAt > startedAt) {
      setAttemptNotice('');
      setFormError('');
      setReportOpen(true);
      return;
    }
    if (ledger.attempt) {
      setLedger((previous) => ({ ...previous, attempt: null }));
      setAttemptNotice('Предыдущая попытка истекла. Выдан новый код.');
    } else {
      setAttemptNotice('');
    }
    const code = createTournamentReportCode([
      ...ledger.reports.map((report) => report.code),
      ...(ledger.attempt ? [ledger.attempt.code] : []),
    ]);
    setLedger((previous) => ({
      ...previous,
      attempt: { code, startedAt, expiresAt: startedAt + TOURNAMENT_REPORT_ATTEMPT_MS },
    }));
    setCapturedPhoto(null);
    setFormError('');
    setReportOpen(true);
  };

  const retryCameraFromGesture = async () => {
    const activeAttempt = ledger.attempt;
    if (!activeAttempt || Date.now() >= activeAttempt.expiresAt) return;
    setCameraError('');
    setCameraReady(false);
    cameraStream.current?.getTracks().forEach((track) => track.stop());
    cameraStream.current = null;
    try {
      const stream = await requestCameraStream();
      if (Date.now() >= activeAttempt.expiresAt || !reportOpen) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      cameraStream.current = stream;
      if (!videoRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        cameraStream.current = null;
        setCameraError('Окно камеры не готово. Закройте и снова откройте отчёт.');
        return;
      }
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setCameraReady(true);
    } catch (error) {
      setCameraError(cameraErrorMessage(error));
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('Камера ещё не готова. Подождите немного и попробуйте снова.');
      return;
    }
    const maxDimension = 1600;
    const scale = Math.min(1, maxDimension / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) {
      setCameraError('Не получилось подготовить фото. Попробуйте ещё раз.');
      return;
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) {
        setCameraError('Не получилось сохранить фото с камеры. Попробуйте ещё раз.');
        return;
      }
      setCapturedPhoto(blob);
      setCameraError('');
      setFormError('');
    }, 'image/jpeg', 0.76);
  };

  const submitReport = async () => {
    if (Date.now() >= tournamentEvent.endsAt) {
      setReportOpen(false);
      setCapturedPhoto(null);
      setAttemptNotice('Турнир завершён: новые отчёты больше не принимаются.');
      return;
    }
    if (!myScheme || !attempt || !capturedPhoto) {
      setFormError('Сделайте фото камерой перед отправкой.');
      return;
    }
    const submittedAt = Date.now();
    if (submittedAt >= attempt.expiresAt) {
      setLedger((previous) => ({ ...previous, attempt: null }));
      setCapturedPhoto(null);
      setReportOpen(false);
      setAttemptNotice('Пять минут истекли. Код аннулирован — нажмите «Отчёт», чтобы начать новую попытку.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      const imageDataUrl = await fileToDataUrl(capturedPhoto);
      if (Date.now() >= tournamentEvent.endsAt) {
        setLedger((previous) => ({ ...previous, attempt: null }));
        setCapturedPhoto(null);
        setReportOpen(false);
        setAttemptNotice('Турнир завершён: отчёт не был отправлен.');
        return;
      }
      if (Date.now() >= attempt.expiresAt) {
        setLedger((previous) => ({ ...previous, attempt: null }));
        setCapturedPhoto(null);
        setReportOpen(false);
        setAttemptNotice('Пять минут истекли во время отправки. Код аннулирован — начните новую попытку.');
        return;
      }
      const cycleDeadline = ledger.nextDeadlineAt
        ?? (ledger.lastSubmittedAt ?? membershipJoinedAt ?? submittedAt) + TOURNAMENT_REPORT_WINDOW_MS;
      const latenessMs = Math.max(0, submittedAt - cycleDeadline);
      const onTime = latenessMs === 0;
      const scoreNow = countStitched(myScheme);
      const basePoints = Math.max(0, scoreNow - ledger.scoreSnapshot);
      const scoreMultiplier = reportScoreMultiplier(latenessMs);
      const pointsAwarded = Math.round(basePoints * scoreMultiplier);
      const nextStreak = onTime ? ledger.onTimeStreak + 1 : 0;
      const report: TournamentReportRecord = {
        id: makeId(),
        code: attempt.code,
        startedAt: attempt.startedAt,
        submittedAt,
        imageDataUrl,
        onTime,
        scoreBeforePenalty: basePoints,
        scoreMultiplier,
        pointsAwarded,
        streakAtSubmission: nextStreak,
        author: userName,
        schemeName: myScheme.name,
        comments: [{
          id: makeId(),
          text: `Код ${attempt.code} зафиксирован ${formatDateTime(submittedAt)}.`,
          createdAt: submittedAt,
        }],
        reactions: { stitches: 0, beauty: 0 },
        reacted: { stitches: false, beauty: false },
      };
      setLedger((previous) => ({
        ...previous,
        reports: [report, ...previous.reports],
        attempt: null,
        lastSubmittedAt: submittedAt,
        nextDeadlineAt: submittedAt + TOURNAMENT_REPORT_WINDOW_MS,
        onTimeStreak: nextStreak,
        accumulatedPoints: previous.accumulatedPoints + pointsAwarded,
        scoreSnapshot: Math.max(previous.scoreSnapshot, scoreNow),
      }));
      onReportSubmitted?.({ onTime, multiplier: scoreMultiplier, leaguePointsAwarded: pointsAwarded });
      setCapturedPhoto(null);
      setReportOpen(false);
      setAttemptNotice(onTime
        ? 'Отчёт сдан вовремя: +50 XP и серия +1. Следующее 12-часовое окно началось сейчас.'
        : `Отчёт сдан с опозданием: применён коэффициент ${scoreMultiplier.toFixed(1)} (${Math.round(scoreMultiplier * 100)}% Очков Лиги), серия сброшена. Следующее 12-часовое окно началось сейчас.`);
    } catch {
      setFormError('Не удалось подготовить снимок. Сделайте фото ещё раз и повторите отправку.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleReaction = (reportId: string, kind: 'stitches' | 'beauty') => {
    setLedger((previous) => ({
      ...previous,
      reports: previous.reports.map((report) => {
        if (report.id !== reportId) return report;
        const active = report.reacted[kind];
        return {
          ...report,
          reactions: { ...report.reactions, [kind]: report.reactions[kind] + (active ? -1 : 1) },
          reacted: { ...report.reacted, [kind]: !active },
        };
      }),
    }));
  };

  return (
    <div className="min-h-dvh bg-[#0c1624] font-montserrat text-slate-100">
      <main className="mx-auto min-h-dvh w-full max-w-[430px] px-4 pb-36 pt-[max(12px,env(safe-area-inset-top))]">
        <header className="mb-4 rounded-b-2xl border-x border-b border-sky-100/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/90 px-3 pb-3 pt-2 shadow-[0_8px_25px_rgba(0,0,0,0.24)] backdrop-blur-md">
          <div className="grid grid-cols-[40px_1fr_auto] items-center gap-2">
            <button type="button" onClick={onBack} aria-label="Назад" className="flex h-10 w-10 items-center justify-center rounded-full border border-sky-100/25 bg-sky-100/10 text-sky-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_4px_12px_rgba(0,0,0,0.2)]">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="text-center font-hero text-[24px] font-semibold leading-none text-sky-50">Турнир</h1>
            <div className="flex min-w-[93px] flex-col gap-1">
              <ResourcePill icon={<Grid3X3 className="h-3 w-3" />} value={`${crosses.toLocaleString('ru-RU')} кр.`} />
              <ResourcePill icon={<Spool className="h-3 w-3" />} value={`${threads} нитей`} />
            </div>
          </div>
          <div className="mt-3 flex justify-end">
            {chatUrl ? (
              <a href={chatUrl} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-full border border-sky-100/25 bg-sky-100/[0.07] px-3 text-[14px] font-semibold text-sky-100 transition hover:bg-sky-100/15">
                <MessageCircle className="h-3.5 w-3.5" /> Чат в ТГ <ExternalLink className="h-3 w-3 opacity-70" />
              </a>
            ) : (
              <span title="Добавьте VITE_TOURNAMENT_CHAT_URL, чтобы подключить чат" className="inline-flex h-8 items-center gap-1.5 rounded-full border border-sky-100/15 bg-sky-100/[0.035] px-3 text-[14px] font-semibold text-slate-400">
                <MessageCircle className="h-3.5 w-3.5" /> Чат в ТГ <ExternalLink className="h-3 w-3 opacity-50" />
              </span>
            )}
          </div>
        </header>

        <section className="mb-3 overflow-hidden rounded-[26px] border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-4 shadow-[0_12px_28px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-md">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[14px] font-bold uppercase tracking-[0.16em] text-sky-200/65">{tournamentEvent.subtitle} · АКТИВНЫЙ ЭТАП</p>
              <h2 className="mt-1 font-hero text-[23px] font-semibold leading-tight text-sky-50">{tournamentEvent.title}</h2>
              <p className="mt-1 text-[14px] leading-relaxed text-slate-400">{tournamentEvent.formatLabel}. Отчёт раз в {tournamentEvent.reportIntervalHours} ч.</p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-sky-100/25 bg-sky-100/[0.08] text-cyan-100 shadow-[0_0_18px_rgba(125,211,252,0.12)]"><Trophy className="h-5 w-5" /></span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-sky-100/10 bg-slate-950/20 p-2.5">
            <Stat label="До финиша" value={formatCountdown(tournamentEvent.endsAt - now)} />
            <Stat label="Место" value={myScheme ? '—' : '—'} small={myScheme ? 'нет таблицы участников' : 'не участвуете'} />
            <Stat label="Очки Лиги" value={myScheme ? points.toLocaleString('ru-RU') : '—'} small={myScheme ? 'только отшитые крестики' : 'выберите схему'} />
          </div>
          <p className="mt-2 text-right text-[14px] text-slate-500">Финиш: {formatDateTime(tournamentEvent.endsAt)}</p>
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-sky-100/10 bg-slate-950/20 p-2.5"><Trophy className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-100" /><div><p className="text-[14px] font-bold uppercase tracking-wide text-sky-100/75">Призы турнира</p><p className="mt-0.5 text-[14px] leading-relaxed text-slate-200">{tournamentEvent.prizes.join(' · ')}</p><p className="mt-1 text-[14px] leading-relaxed text-cyan-100/85">За финиш: +150 XP, +100 ОЛ и звезда героини (до 5). Первый завершённый турнир откроет Игольницу.</p>{tournamentEvent.rewardNote && <p className="mt-0.5 text-[14px] text-slate-500">{tournamentEvent.rewardNote}</p>}</div></div>

          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[14px]">
              <span className="text-slate-400">Следующий порог очков</span>
              <span className="font-semibold tabular-nums text-sky-100">{myScheme ? `${milestoneProgress.toLocaleString('ru-RU')} / 1 000` : 'после выбора схемы'}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full border border-white/5 bg-slate-950/70">
              <div className="h-full rounded-full bg-gradient-to-r from-sky-500 via-cyan-200 to-white shadow-[0_0_12px_rgba(125,211,252,0.7)] transition-all" style={{ width: `${myScheme ? milestoneProgress / 10 : 0}%` }} />
            </div>
            <p className="mt-1 text-right text-[14px] text-slate-500">{myScheme ? `до ${nextMilestone.toLocaleString('ru-RU')} очков` : 'Порог — каждые 1 000 личных очков'}</p>
          </div>
        </section>

        <section className="mb-3 rounded-[22px] border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-3.5 shadow-[0_8px_22px_rgba(0,0,0,0.2)] backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-100/20 bg-sky-100/[0.07] text-sky-100"><Clock3 className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-sky-50">Личное окно отчётов</h3>
              <p className="text-[14px] text-slate-400">Периодичность — каждые 12 часов</p>
            </div>
            <span className={`rounded-full border px-2 py-1 text-[14px] font-semibold ${reportWindowLeft === null ? 'border-slate-400/20 bg-slate-400/5 text-slate-400' : reportWindowLeft > 0 ? 'border-cyan-100/20 bg-cyan-100/[0.07] text-cyan-100' : 'border-amber-100/20 bg-amber-100/[0.06] text-amber-100'}`}>
              {reportWindowLeft === null ? 'Не начато' : reportWindowLeft > 0 ? 'В рамках окна' : 'Время вышло / Опоздание'}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-2.5">
            <div><p className="text-[14px] text-slate-500">Последний отчёт</p><p className="mt-0.5 text-[14px] font-medium text-slate-200">{formatDateTime(lastReportAt)}</p></div>
            <div className="text-right"><p className="text-[14px] text-slate-500">Следующая сдача до</p><p className="mt-0.5 text-[14px] font-medium text-slate-200">{deadlineLabel}</p></div>
          </div>
          {reportWindowLeft !== null && <p className={`mt-2 text-right text-[14px] tabular-nums ${reportWindowLeft > 0 ? 'text-sky-100/80' : 'text-amber-100/80'}`}>{reportWindowLeft > 0 ? 'До дедлайна' : 'Просрочка'}: {formatCountdown(Math.abs(reportWindowLeft))}</p>}
          <div className="mt-2 flex justify-between border-t border-white/10 pt-2 text-[14px] text-slate-400"><span>Серия в срок: <b className="text-sky-100">{ledger.onTimeStreak}</b></span><span>Накоплено очков: <b className="text-sky-100">{ledger.accumulatedPoints.toLocaleString('ru-RU')}</b></span></div>
        </section>

        {isJoined && myScheme ? (
          <section className="mb-3 flex items-center gap-3 rounded-2xl border border-cyan-100/25 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 px-3 py-2.5 shadow-[0_0_16px_rgba(125,211,252,0.08)]">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-100/15 bg-sky-100/[0.06] text-cyan-100"><Snowflake className="h-4 w-4" /></span>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-sky-50">{myScheme.name}</p><p className="text-[14px] text-slate-400">{myDone.toLocaleString('ru-RU')} / {myTotal.toLocaleString('ru-RU')} крестиков · {myScheme.colors.length} цветов</p><p className="mt-1 text-[14px] font-semibold text-cyan-100">Вы участвуете</p></div>
            <button type="button" onClick={() => onOpenTracker(myScheme.id)} className="rounded-full border border-sky-100/20 bg-sky-100/[0.06] px-3 py-1.5 text-[14px] font-semibold text-sky-100">Вышивать</button>
          </section>
        ) : (
          <section className="mb-3 rounded-2xl border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-3.5 backdrop-blur-md">
            <div className="mb-2 flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-sky-200" /><p className="text-[14px] font-semibold text-sky-50">{isJoined ? 'Выберите схему участия' : 'Вступление в турнир'}</p></div>
            {schemes.length ? (
              <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
                {schemes.map((scheme) => {
                  const selected = joinSchemeId === scheme.id;
                  return <button key={scheme.id} type="button" aria-pressed={selected} onClick={() => setJoinSchemeId(scheme.id)} className={`shrink-0 rounded-full border px-3 py-2 text-[14px] transition ${selected ? 'border-sky-200/55 bg-sky-100/15 text-sky-50 shadow-[0_0_12px_rgba(125,211,252,0.16)]' : 'border-sky-100/15 bg-sky-100/[0.04] text-slate-300'}`}>{scheme.name}</button>;
                })}
              </div>
            ) : <p className="mb-3 text-[14px] text-slate-400">Сначала добавьте схему во вкладке «Схемы».</p>}
            <button type="button" disabled={!joinSchemeId || !schemes.some((scheme) => scheme.id === joinSchemeId) || isFull || isFinished || tournamentEvent.status === 'draft'} onClick={confirmTournamentJoin} className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-sky-300/40 bg-gradient-to-b from-sky-100/20 to-sky-300/10 px-4 text-sm font-bold text-sky-50 shadow-[0_0_18px_rgba(125,211,252,0.15),inset_0_1px_0_rgba(255,255,255,0.14)] transition hover:border-sky-200/65 hover:bg-sky-100/15 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40">{tournamentEvent.status === 'draft' ? 'Черновик' : isFinished ? 'Турнир завершён' : isFull ? 'Мест нет' : 'Участвовать в турнире'}</button>
          </section>
        )}

        {attemptNotice && <p role="status" className={`mb-2 rounded-xl border px-3 py-2 text-[14px] leading-relaxed ${attemptNotice.includes('опозданием') ? 'border-amber-100/25 bg-amber-100/[0.07] text-amber-100' : 'border-sky-100/15 bg-sky-100/[0.05] text-sky-100/85'}`}>{attemptNotice}</p>}
        <button type="button" disabled={!myScheme || isFinished} onClick={startReportAttempt} className="relative mb-4 flex h-[50px] w-full items-center justify-center gap-2 overflow-hidden rounded-full border border-[#dcf8ff]/75 bg-gradient-to-b from-[#c4f4ff] via-[#85dcf7] to-[#5cbce3] text-[14px] font-extrabold tracking-[0.08em] text-[#0c2740] shadow-[0_0_22px_rgba(125,211,252,0.36),inset_0_2px_4px_rgba(255,255,255,0.85)] transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40">
          <Snowflake className="absolute left-4 h-4 w-4 text-white/75" /><FileCheck2 className="h-4 w-4" /> {isFinished ? 'ТУРНИР ЗАВЕРШЁН' : attempt && attemptSecondsLeft > 0 ? `ПРОДОЛЖИТЬ · ${formatCountdown(attemptSecondsLeft * 1000)}` : 'ОТЧЁТ'} <Snowflake className="absolute right-4 h-4 w-4 text-white/75" />
        </button>

        <section className="mb-4">
          <div className="mb-2 flex items-end justify-between">
            <div><h3 className="font-hero text-[21px] font-semibold text-sky-50">Турнирная таблица</h3><p className="text-[14px] text-slate-500">Общие позиции появятся после подключения турнирного сервера</p></div>
            <span className="text-[14px] text-slate-500">{totalParticipants} участник</span>
          </div>
          {myScheme ? (
            <article className="rounded-2xl border border-cyan-100/35 bg-gradient-to-r from-sky-100/[0.1] to-[#101b29]/95 p-3 shadow-[0_0_18px_rgba(125,211,252,0.1)]">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-cyan-100/30 bg-cyan-100/10 text-cyan-50"><Crown className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold text-sky-50">{userName} <span className="font-normal text-slate-400">· вы</span></p><p className="truncate text-[14px] text-slate-400">{myScheme.name} · личный результат</p></div>
                <div className="text-right"><p className="font-hero text-[19px] font-semibold leading-none text-sky-50">{points.toLocaleString('ru-RU')}</p><p className="mt-1 text-[14px] text-slate-400">очков · место —</p></div>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-950/60"><div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-100" style={{ width: `${myTotal ? Math.min(100, myDone / myTotal * 100) : 0}%` }} /></div>
            </article>
          ) : <EmptyCard icon={<Trophy className="h-4 w-4" />} title="Пока нет участников" text="Выберите схему, чтобы начать личный турнирный зачёт." />}
        </section>

        <section className="mb-4">
          <div className="mb-2 flex items-end justify-between"><div><h3 className="font-hero text-[21px] font-semibold text-sky-50">Фотоотчёты</h3><p className="text-[14px] text-slate-500">Лента отчётов без чата и переписки</p></div><span className="text-[14px] text-slate-500">{reports.length}</span></div>
          {reports.length ? <div className="space-y-2.5">{reports.map((report) => <ReportCard key={report.id} report={report} onReact={toggleReaction} />)}</div> : <EmptyCard icon={<Camera className="h-4 w-4" />} title="Фотоотчётов пока нет" text="Сдайте первый отчёт — он появится в ленте на этом устройстве." />}
        </section>

        <p className="pb-2 text-center text-[14px] leading-relaxed text-slate-600">Локальный режим: отчёты и реакции сохраняются только на этом устройстве, глобальная таблица ещё не подключена.</p>
      </main>

      {reportOpen && attempt && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 px-3 pb-[calc(env(safe-area-inset-bottom)+12px)] backdrop-blur-sm visual-safe-scroll" role="presentation" onClick={() => setReportOpen(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="report-dialog-title" className="max-h-[92dvh] w-full max-w-[430px] overflow-y-auto rounded-[26px] border border-sky-100/25 bg-gradient-to-b from-[#1a2b40] to-[#101b29] p-4 shadow-[0_18px_50px_rgba(0,0,0,0.55)]" onClick={(event) => event.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <div><p className="text-[14px] font-bold uppercase tracking-[0.15em] text-sky-200/65">ПОПЫТКА ОТЧЁТА</p><h2 id="report-dialog-title" className="font-hero text-[23px] font-semibold text-sky-50">Фотофиксация вышивки</h2></div>
              <button type="button" onClick={() => setReportOpen(false)} aria-label="Закрыть" className="flex h-9 w-9 items-center justify-center rounded-full border border-sky-100/20 bg-white/5 text-sky-100"><X className="h-4 w-4" /></button>
            </div>
            <div className="mb-3 rounded-2xl border border-cyan-100/30 bg-cyan-100/[0.07] p-3 text-center shadow-[0_0_20px_rgba(125,211,252,0.1)]">
              <p className="text-[14px] font-semibold uppercase tracking-[0.16em] text-sky-100/70">Ваш одноразовый код</p>
              <p className="my-1 font-mono text-[30px] font-bold tracking-[0.28em] text-white">{attempt.code}</p>
              <p className="text-[14px] text-slate-300">Осталось <b className="tabular-nums text-cyan-100">{formatCountdown(attemptSecondsLeft * 1000)}</b> · до {formatDateTime(attempt.expiresAt)}</p>
            </div>
            <p className="mb-3 rounded-xl border border-sky-100/10 bg-slate-950/20 px-3 py-2.5 text-[14px] leading-relaxed text-slate-300">Положите рядом с вышивкой листок с написанным <b className="text-sky-100">от руки кодом {attempt.code}</b> и сфотографируйте работу камерой.</p>

            <div className="relative flex min-h-[190px] items-center justify-center overflow-hidden rounded-2xl border border-sky-100/20 bg-slate-950/50">
              {capturedPhoto && photoPreview ? (
                <img src={photoPreview} alt="Снимок вышивки для фотоотчёта" className="max-h-[42vh] w-full object-contain" />
              ) : (
                <>
                  <video ref={videoRef} autoPlay playsInline muted className={`max-h-[42vh] min-h-[190px] w-full object-contain ${cameraReady ? '' : 'hidden'}`} onCanPlay={() => setCameraReady(true)} />
                  {!cameraReady && !cameraError && <div className="px-5 text-center text-[14px] text-slate-400"><Camera className="mx-auto mb-2 h-7 w-7 text-sky-200/70" />Подключаем основную камеру…</div>}
                </>
              )}
            </div>
            {cameraError && !capturedPhoto && <div role="alert" className="mt-2 rounded-xl border border-amber-100/20 bg-amber-100/[0.06] p-3 text-[14px] leading-relaxed text-amber-50/90">{cameraError}<button type="button" onClick={() => void retryCameraFromGesture()} className="mt-2 block font-bold text-sky-100 underline underline-offset-2">Повторить доступ к камере</button></div>}
            {formError && <p role="alert" className="mt-2 text-[14px] text-rose-200">{formError}</p>}

            {!capturedPhoto ? (
              <button type="button" disabled={!cameraReady || attemptSecondsLeft <= 0} onClick={capturePhoto} className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-sky-100/35 bg-sky-100/[0.08] text-sm font-bold text-sky-50 disabled:opacity-40"><Camera className="h-4 w-4" />Сделать фото</button>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" disabled={attemptSecondsLeft <= 0} onClick={() => { setCapturedPhoto(null); setFormError(''); }} className="flex h-11 items-center justify-center gap-2 rounded-full border border-sky-100/25 bg-sky-100/[0.06] text-[14px] font-semibold text-sky-100 disabled:opacity-40"><Camera className="h-4 w-4" />Переснять</button>
                <button type="button" disabled={submitting || attemptSecondsLeft <= 0} onClick={() => void submitReport()} className="flex h-11 items-center justify-center gap-2 rounded-full border border-sky-50/60 bg-gradient-to-b from-sky-100 to-sky-400 text-[14px] font-extrabold text-[#10263b] shadow-[0_0_18px_rgba(125,211,252,0.25)] disabled:opacity-40"><Upload className="h-4 w-4" />{submitting ? 'Отправляем…' : 'Отправить отчёт'}</button>
              </div>
            )}
            <p className="mt-2 text-center text-[14px] text-slate-500">Код действителен только для этой попытки и аннулируется через 5 минут.</p>
          </section>
        </div>
      )}
    </div>
  );
}

async function requestCameraStream(): Promise<MediaStream> {
  if (!window.isSecureContext) throw new Error('SecureContextRequired');
  const mediaDevices = navigator.mediaDevices;
  if (!mediaDevices?.getUserMedia) throw new Error('GetUserMediaUnavailable');
  try {
    return await mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch (error) {
    const name = error instanceof DOMException ? error.name : '';
    if (name !== 'OverconstrainedError' && name !== 'NotFoundError') throw error;
    try {
      return await mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    } catch {
      return mediaDevices.getUserMedia({ video: true, audio: false });
    }
  }
}

function cameraErrorMessage(error: unknown): string {
  const name = error instanceof Error ? error.message === 'SecureContextRequired' || error.message === 'GetUserMediaUnavailable' ? error.message : error.name : '';
  if (name === 'SecureContextRequired') return 'Камере нужен защищённый адрес HTTPS. Откройте опубликованную версию сайта, а не HTTP-ссылку.';
  if (name === 'GetUserMediaUnavailable') return 'Этот браузер или встроенное окно не предоставляет камеру. Откройте страницу напрямую в Safari или Chrome по HTTPS.';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') return 'Доступ к камере запрещён. В настройках сайта разрешите камеру, затем нажмите «Повторить доступ к камере». В iPhone: Настройки → Safari → Камера.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'Камера не найдена или недоступна. Проверьте устройство и повторите попытку.';
  if (name === 'NotReadableError') return 'Камера занята другим приложением. Закройте его и попробуйте ещё раз.';
  return 'Не удалось открыть камеру. Проверьте разрешение в настройках браузера и повторите попытку.';
}

function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Invalid image'));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read image'));
    reader.readAsDataURL(file);
  });
}

function ResourcePill({ icon, value }: { icon: React.ReactNode; value: string }) {
  return <span className="flex items-center justify-between gap-1 rounded-full border border-sky-100/15 bg-slate-950/35 px-2 py-1 text-[14px] text-sky-50/90 shadow-inner backdrop-blur-md"><span className="text-sky-100">{icon}</span><span className="whitespace-nowrap tabular-nums">{value}</span></span>;
}

function Stat({ label, value, small }: { label: string; value: string; small?: string }) {
  return <div className="min-w-0 text-center"><p className="text-[14px] text-slate-400">{label}</p><p className="mt-1 truncate font-hero text-[16px] font-semibold leading-none text-sky-50 tabular-nums">{value}</p>{small && <p className="mt-1 truncate text-[14px] text-slate-500">{small}</p>}</div>;
}

function EmptyCard({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return <div className="flex items-center gap-3 rounded-2xl border border-dashed border-sky-100/15 bg-slate-900/20 p-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-sky-100/15 bg-sky-100/[0.05] text-sky-200/80">{icon}</span><div><p className="text-[14px] font-semibold text-slate-300">{title}</p><p className="mt-0.5 text-[14px] leading-relaxed text-slate-500">{text}</p></div></div>;
}

function ReportCard({ report, onReact }: { report: TournamentReportRecord; onReact: (id: string, kind: 'stitches' | 'beauty') => void }) {
  return <article className="overflow-hidden rounded-2xl border border-sky-200/15 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 shadow-[0_8px_20px_rgba(0,0,0,0.18)]">
    <div className="flex items-center gap-2.5 p-3 pb-2"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-sky-100/20 bg-sky-100/[0.07] text-sky-100"><Snowflake className="h-4 w-4" /></div><div className="min-w-0 flex-1"><p className="truncate text-[14px] font-bold text-sky-50">{report.author}</p><p className="truncate text-[14px] text-slate-400">{report.schemeName} · {formatDateTime(report.submittedAt)}</p></div><span className={`shrink-0 rounded-full border px-2 py-1 text-[14px] font-semibold ${report.onTime ? 'border-cyan-100/20 bg-cyan-100/[0.07] text-cyan-100' : 'border-amber-100/20 bg-amber-100/[0.06] text-amber-100'}`}>{report.onTime ? 'В срок' : 'Опоздание'}</span></div>
    <img src={report.imageDataUrl} alt={`Фотоотчёт ${report.code}`} className="max-h-72 w-full bg-slate-950/40 object-contain" />
    <div className="flex flex-wrap items-center justify-between gap-2 p-3 pb-2"><span className="flex items-center gap-1 text-[14px] text-slate-300"><Check className="h-3 w-3 text-sky-200/70" /> Код {report.code} · {report.pointsAwarded.toLocaleString('ru-RU')} очк.</span><div className="flex gap-1.5"><ReactionButton active={report.reacted.stitches} count={report.reactions.stitches} label="Лёгких крестиков" onClick={() => onReact(report.id, 'stitches')} /><ReactionButton active={report.reacted.beauty} count={report.reactions.beauty} label="Красота" onClick={() => onReact(report.id, 'beauty')} /></div></div>
    {!report.onTime && <p className="px-3 pb-2 text-[14px] text-amber-100/80">Мягкий коэффициент {Math.round(report.scoreMultiplier * 100)}% · серия в срок сброшена</p>}
    <div className="mx-3 mb-3 rounded-xl border border-sky-100/10 bg-slate-950/25 px-2.5 py-2"><p className="text-[14px] font-bold uppercase tracking-wide text-sky-100/60">Комментарий к отчёту</p>{report.comments.map((comment) => <p key={comment.id} className="mt-1 text-[14px] leading-relaxed text-slate-300">{comment.text}</p>)}</div>
  </article>;
}

function ReactionButton({ active, count, label, onClick }: { active: boolean; count: number; label: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[14px] transition ${active ? 'border-cyan-100/35 bg-cyan-100/10 text-cyan-50' : 'border-sky-100/10 bg-slate-950/20 text-slate-400'}`}><Heart className={`h-3 w-3 ${active ? 'fill-cyan-100' : ''}`} />{label}{count > 0 && <span className="tabular-nums">{count}</span>}</button>;
}
