import { useState } from 'react';
import type { FormEvent } from 'react';
import { Eye, EyeOff, LockKeyhole, Mail, Snowflake, UserRound } from 'lucide-react';
import { hasCloudAuth, validateNickname } from '@/lib/auth';
import type { AuthResult } from '@/lib/auth';

export type AuthFormMode = 'login' | 'register';

interface Props {
  onSubmit: (mode: AuthFormMode, email: string, password: string, nickname: string) => Promise<AuthResult>;
  cloudReady: boolean;
  notice?: string;
}

export function LoginScreen({ onSubmit, cloudReady, notice }: Props) {
  const [mode, setMode] = useState<AuthFormMode>('login');
  const [email, setEmail] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Введите корректный адрес электронной почты.');
      return;
    }
    if (mode === 'register') {
      const nicknameError = validateNickname(nickname);
      if (nicknameError) {
        setError(nicknameError);
        return;
      }
    }
    if (mode === 'register' && password.length < 6) {
      setError('Пароль должен содержать не менее 6 символов.');
      return;
    }
    if (password.length > 128) {
      setError('Пароль не должен быть длиннее 128 символов.');
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setError('Пароли не совпадают. Проверьте оба поля.');
      return;
    }
    setBusy(true);
    try {
      const result = await onSubmit(mode, email, password, nickname);
      if (result.confirmationRequired) setSuccess(result.message || 'Проверьте почту, чтобы подтвердить аккаунт.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось выполнить вход. Попробуйте ещё раз.');
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (next: AuthFormMode) => {
    setMode(next);
    setError('');
    setSuccess('');
  };

  return (
    <div className="relative isolate flex min-h-dvh items-center justify-center overflow-hidden bg-[#0c1624] px-4 pt-[max(32px,env(safe-area-inset-top))] pb-[max(32px,env(safe-area-inset-bottom))] font-montserrat text-slate-100">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_10%,rgba(125,211,252,0.18),transparent_48%),linear-gradient(180deg,#0c1624_0%,#101e30_55%,#091522_100%)]" />
      <div className="pointer-events-none absolute -left-24 top-28 h-64 w-64 rounded-full bg-sky-400/10 blur-[100px]" />
      <main className="relative w-full max-w-[420px]">
        <header className="relative z-30 mb-5 text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border border-sky-100/25 bg-sky-100/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.17),0_8px_26px_rgba(0,0,0,0.32)] backdrop-blur-md">
            <img src="/icon.svg" alt="" className="h-12 w-12 object-contain" />
          </div>
          <h1 className="font-hero text-4xl font-semibold text-sky-50">Хобби<span className="text-cyan-200">Лига</span></h1>
          <p className="mt-2 text-xs text-slate-300">Войдите, чтобы продолжить вышивку и сохранить прогресс</p>
        </header>

        <section className="rounded-3xl border border-sky-200/20 bg-gradient-to-b from-[#172536]/90 to-[#101b29]/95 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_16px_42px_rgba(0,0,0,0.35)] backdrop-blur-md">
          <div className="mb-5 grid grid-cols-2 rounded-xl border border-sky-100/10 bg-slate-950/35 p-1" role="tablist" aria-label="Авторизация">
            {(['login', 'register'] as const).map((tab) => (
              <button key={tab} type="button" role="tab" aria-selected={mode === tab} onClick={() => switchMode(tab)} className={`rounded-lg px-3 py-2.5 text-sm font-bold transition ${mode === tab ? 'bg-sky-100/15 text-cyan-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]' : 'text-slate-400 hover:text-slate-200'}`}>
                {tab === 'login' ? 'Вход' : 'Регистрация'}
              </button>
            ))}
          </div>

          <form onSubmit={(event) => void submit(event)} className="space-y-3.5" noValidate>
            {mode === 'register' && (
              <label className="block text-xs font-semibold text-slate-300">
                Никнейм — он будет виден в профиле и турнирах
                <span className="mt-1.5 flex h-12 items-center gap-2.5 rounded-xl border border-sky-100/15 bg-slate-950/35 px-3 focus-within:border-cyan-100/50">
                  <UserRound className="h-4 w-4 shrink-0 text-sky-200/75" />
                  <input autoComplete="nickname" type="text" value={nickname} onChange={(event) => setNickname(event.target.value)} maxLength={24} placeholder="Например, Лунная нить" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500" />
                </span>
                <span className="mt-1 block text-[10px] font-normal text-slate-500">От 2 до 24 символов</span>
              </label>
            )}
            <label className="block text-xs font-semibold text-slate-300">
              Электронная почта
              <span className="mt-1.5 flex h-12 items-center gap-2.5 rounded-xl border border-sky-100/15 bg-slate-950/35 px-3 focus-within:border-cyan-100/50">
                <Mail className="h-4 w-4 shrink-0 text-sky-200/75" />
                <input autoComplete="email" inputMode="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500" />
              </span>
            </label>
            <label className="block text-xs font-semibold text-slate-300">
              Пароль
              <span className="mt-1.5 flex h-12 items-center gap-2.5 rounded-xl border border-sky-100/15 bg-slate-950/35 px-3 focus-within:border-cyan-100/50">
                <LockKeyhole className="h-4 w-4 shrink-0 text-sky-200/75" />
                <input autoComplete={mode === 'login' ? 'current-password' : 'new-password'} type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === 'register' ? 'Не менее 6 символов' : 'Ваш пароль'} className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500" />
                <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'} className="text-slate-400 hover:text-sky-100">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
              </span>
            </label>
            {mode === 'register' && (
              <label className="block text-xs font-semibold text-slate-300">
                Повторите пароль
                <span className="mt-1.5 flex h-12 items-center gap-2.5 rounded-xl border border-sky-100/15 bg-slate-950/35 px-3 focus-within:border-cyan-100/50">
                  <LockKeyhole className="h-4 w-4 shrink-0 text-sky-200/75" />
                  <input autoComplete="new-password" type={showPassword ? 'text' : 'password'} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Введите пароль ещё раз" className="w-full bg-transparent text-sm text-white outline-none placeholder:text-slate-500" />
                </span>
              </label>
            )}

            {(error || notice) && <p role="alert" className="rounded-xl border border-amber-200/20 bg-amber-200/[0.07] px-3 py-2.5 text-xs leading-relaxed text-amber-100">{error || notice}</p>}
            {success && <p role="status" className="rounded-xl border border-emerald-200/20 bg-emerald-200/[0.07] px-3 py-2.5 text-xs leading-relaxed text-emerald-100">{success}</p>}

            <button disabled={busy} type="submit" className="relative mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-sky-100/45 bg-gradient-to-b from-sky-100/25 to-sky-400/10 px-4 text-sm font-extrabold text-sky-50 shadow-[0_0_18px_rgba(125,211,252,0.12),inset_0_1px_0_rgba(255,255,255,0.14)] transition hover:border-cyan-100/70 disabled:cursor-wait disabled:opacity-50">
              <Snowflake className="h-4 w-4" />{busy ? 'Проверяем…' : mode === 'login' ? 'Войти' : 'Создать аккаунт'}
            </button>
          </form>
        </section>

        {!cloudReady && (
          <p className="mt-4 rounded-2xl border border-amber-100/15 bg-[#172536]/65 px-4 py-3 text-center text-[11px] leading-relaxed text-slate-300 backdrop-blur-md">
            {hasCloudAuth()
              ? 'Облачный сервис временно недоступен. Проверьте соединение; локальные данные остаются сохранены на устройстве.'
              : 'Облачное хранилище не подключено. Доступен безопасный локальный аккаунт на этом устройстве; синхронизация между устройствами появится после настройки Supabase.'}
          </p>
        )}
        <p className="mt-3 text-center text-[10px] text-slate-500">Вход только по электронной почте и паролю</p>
      </main>
    </div>
  );
}
