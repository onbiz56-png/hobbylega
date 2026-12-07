import type { TournamentEvent } from './store';
export type { TournamentEvent, TournamentFormatFilter } from './store';
const hour = 60 * 60 * 1000;
const day = 24 * hour;
const now = Date.now();

// Стартовый каталог-демо; подключение сервера позволит заменить его реальными турнирами.
export const ACTIVE_TOURNAMENTS: TournamentEvent[] = [
  {
    id: 'ice-45',
    title: 'Ледяной марафон',
    subtitle: 'Зимний сезон · этап I',
    formatLabel: 'Сложные схемы · более 45 цветов',
    filters: ['45plus'],
    participantCount: 84,
    endsAt: now + day + 14 * hour,
    durationLabel: '1д 14ч',
    reportIntervalHours: 12,
    prizes: ['+250 очков Лиги', '15 нитей', 'Осколок станка'],
    rewardNote: 'Редкая награда за финиш в призовой тройке',
  },
  {
    id: 'winter-palette',
    title: 'Палитра зимы',
    subtitle: 'Многоцветный вызов',
    formatLabel: 'Многоцветки · от 21 цвета',
    filters: ['multicolor'],
    participantCount: 52,
    endsAt: now + 9 * hour,
    durationLabel: '9ч',
    reportIntervalHours: 12,
    prizes: ['+180 очков Лиги', '10 нитей', '5 звёзд героини'],
    rewardNote: 'Бонус зависит от личного прогресса',
  },
  {
    id: 'silver-monochrome',
    title: 'Серебряный монохром',
    subtitle: 'Точность в каждом стежке',
    formatLabel: 'Монохром · один основной цвет',
    filters: ['monochrome'],
    participantCount: 31,
    endsAt: now + 2 * day + 3 * hour,
    durationLabel: '2д 3ч',
    reportIntervalHours: 12,
    prizes: ['+150 очков Лиги', 'Набор серебристых нитей', '3 звезды героини'],
  },
  {
    id: 'quick-48',
    title: 'Спринт 48 часов',
    subtitle: 'Короткий турнир выходного дня',
    formatLabel: 'Любая схема · 48 часов',
    filters: ['48hours'],
    participantCount: 106,
    endsAt: now + 48 * hour,
    durationLabel: '48ч',
    reportIntervalHours: 12,
    prizes: ['+120 очков Лиги', 'Нити на выбор', 'Осколок станка'],
    rewardNote: 'Успейте сдать отчёты в каждом окне',
  },
];
