import { BadgeCheck, ShieldCheck, Snowflake, Trophy } from 'lucide-react';
import { useSeasonTheme } from '@/lib/season';

interface Props {
  onLogin: () => void;
  inTelegram: boolean;
}

const highlights = [
  {
    icon: Trophy,
    title: 'Турниры «ВышиБаттл»',
    text: 'Спринт, Моно, Хард — форматы на любой темп',
  },
  {
    icon: ShieldCheck,
    title: 'Честные правила',
    text: 'Приложение само считает цвета и крестики твоей схемы',
  },
  {
    icon: BadgeCheck,
    title: 'Одна карточка навсегда',
    text: 'Твой уровень и репутация растут с каждым стежком',
  },
];

export function LoginScreen({ onLogin, inTelegram }: Props) {
  const season = useSeasonTheme();

  return (
    <div
      className="relative isolate min-h-dvh overflow-hidden bg-[#081625] text-slate-100"
      style={{
        backgroundImage: `url("${season.heroImage}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center 20%',
      }}
    >
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#061322]/75 via-[#07192a]/65 to-[#06111e]/95" />
      <div className="pointer-events-none absolute -left-20 top-20 h-72 w-72 rounded-full bg-sky-400/15 blur-[100px]" />
      <div className="pointer-events-none absolute -right-24 bottom-20 h-80 w-80 rounded-full bg-cyan-300/10 blur-[110px]" />

      <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-5 py-8">
        <header className="mb-7 flex flex-col items-center text-center">
          <div className="mb-5 rounded-[28px] border border-white/50 bg-sky-50/85 p-3.5 shadow-[0_12px_34px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-xl">
            <img src="/icon.svg" alt="" className="h-[58px] w-[58px] object-contain" />
          </div>
          <h1 className="font-hero text-[42px] font-bold leading-none tracking-tight text-[#f4f8ff] drop-shadow-[0_3px_12px_rgba(0,0,0,0.65)]">
            Хобби<span className="text-cyan-200">Лига</span>
          </h1>
          <p className="mt-4 max-w-[340px] text-[14px] leading-[1.55] text-slate-100/85 drop-shadow-[0_2px_5px_rgba(0,0,0,0.6)]">
            Лига для рукодельниц: вышивай свои схемы, участвуй в турнирах, копи баллы и расти от Новичка до Легенды
          </p>
          <div className="mt-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-100/75">
            <Snowflake className="h-3.5 w-3.5" />
            Твоя {season.adjective} лига мастерства
            <Snowflake className="h-3.5 w-3.5" />
          </div>
        </header>

        <section className="mb-6 space-y-3" aria-label="Возможности ХоббиЛиги">
          {highlights.map(({ icon: Icon, title, text }) => (
            <article
              key={title}
              className="flex items-center gap-3.5 rounded-2xl border border-sky-100/25 bg-slate-800/55 px-4 py-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.13),0_8px_24px_rgba(0,0,0,0.2)] backdrop-blur-xl"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sky-100/25 bg-sky-100/10 text-cyan-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 text-left">
                <span className="block text-[14px] font-bold text-slate-50">{title}</span>
                <span className="mt-1 block text-[12px] leading-[1.35] text-slate-200/75">{text}</span>
              </span>
            </article>
          ))}
        </section>

        <button
          type="button"
          onClick={onLogin}
          className="relative flex h-[54px] w-full items-center justify-center overflow-hidden rounded-2xl border border-[#dcf8ff]/90 bg-gradient-to-b from-[#c4f4ff] via-[#85dcf7] to-[#5cbce3] px-5 text-[17px] font-extrabold tracking-wide text-[#0c2740] shadow-[0_0_26px_rgba(125,211,252,0.5),inset_0_2px_4px_rgba(255,255,255,0.9),inset_0_-2px_6px_rgba(14,116,144,0.35)] transition hover:brightness-105 active:scale-[0.98]"
        >
          <Snowflake className="absolute left-3 h-5 w-5 text-white/65" />
          <span className="relative z-10">{inTelegram ? 'Продолжить в ХоббиЛиге' : 'Войти через Telegram'}</span>
          <Snowflake className="absolute right-3 h-5 w-5 text-white/65" />
        </button>

        <p className="mx-auto mt-4 max-w-sm text-center text-[12px] leading-[1.5] text-slate-200/75 drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
          {inTelegram
            ? 'Вход автоматически через твой Telegram-аккаунт — пароли не нужны.'
            : 'Сейчас ты смотришь демо в браузере. Настоящий вход сработает, когда приложение открыто через бота в Telegram.'}
        </p>
      </main>
    </div>
  );
}
