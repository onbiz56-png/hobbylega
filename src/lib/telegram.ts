// Интеграция с Telegram Web App (Mini App).
// Когда приложение открыто внутри Telegram, Telegram передаёт нам данные пользователя.

interface TelegramUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
}

interface TelegramWebApp {
  ready: () => void;
  expand: () => void;
  initData: string;
  initDataUnsafe: { user?: TelegramUser };
  setHeaderColor?: (color: string) => void;
  setBackgroundColor?: (color: string) => void;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

export interface TgProfile {
  name: string;
  username?: string;
  photo?: string;
}

export function getTelegramProfile(): TgProfile | null {
  try {
    const wa = window.Telegram?.WebApp;
    if (!wa) return null;
    wa.ready();
    wa.expand();
    wa.setHeaderColor?.('#f8f4ee');
    wa.setBackgroundColor?.('#f8f4ee');
    const u = wa.initDataUnsafe?.user;
    if (!u) return null;
    return {
      name: [u.first_name, u.last_name].filter(Boolean).join(' ') || `@${u.username}` || 'Участница',
      username: u.username,
      photo: u.photo_url,
    };
  } catch {
    return null;
  }
}

export function isInTelegram(): boolean {
  return !!window.Telegram?.WebApp?.initData;
}
