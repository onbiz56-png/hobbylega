import { Button } from '@/components/ui/button';

interface Props {
  onLogin: () => void;
  inTelegram: boolean;
}

export function LoginScreen({ onLogin, inTelegram }: Props) {
  return (
    <div className="min-h-100dvh flex flex-col items-center justify-center px-6 py-10 max-w-md mx-auto">
      <img
        src="/icon.svg"
        alt="ХоббиЛига"
        className="w-24 h-24 rounded-3xl shadow-lg mb-6"
      />
      <h1 className="font-display text-4xl text-center leading-tight mb-2">
        Хобби
        <span className="text-primary">Лига</span>
      </h1>
      <p className="text-muted-foreground text-center text-sm mb-8 max-w-xs">
        Лига для рукодельниц: вышивай свои схемы, участвуй в турнирах, копи баллы и расти
        от Новичка до Легенды
      </p>

      <div className="w-full space-y-3 mb-8">
        {[
          ['Турниры «ВышиБаттл»', 'Спринт, Моно, Хард — форматы на любой темп'],
          ['Честные правила', 'Приложение само считает цвета и крестики твоей схемы'],
          ['Одна карточка навсегда', 'Твой уровень и репутация копятся с каждым стежком'],
        ].map(([title, text]) => (
          <div key={title} className="bg-card rounded-2xl p-4 border">
            <div className="font-bold text-sm">{title}</div>
            <div className="text-muted-foreground text-xs mt-1">{text}</div>
          </div>
        ))}
      </div>

      <Button
        onClick={onLogin}
        className="w-full h-12 rounded-2xl text-base font-bold"
        size="lg"
      >
        {inTelegram ? 'Продолжить в ХоббиЛиге' : 'Войти через Telegram'}
      </Button>
      <p className="text-muted-foreground text-xs text-center mt-4">
        {inTelegram
          ? 'Вход автоматически через твой Telegram-аккаунт — пароли не нужны.'
          : 'Сейчас ты смотришь демо в браузере. Настоящий вход сработает, когда приложение открыто через бота в Telegram.'}
      </p>
    </div>
  );
}
