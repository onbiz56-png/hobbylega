import type { TournamentEvent } from './store';
export type { TournamentEvent, TournamentFormatFilter } from './store';

// Каталог начинается пустым. Все турниры создаются и сохраняются участницей в админке.
export const ACTIVE_TOURNAMENTS: TournamentEvent[] = [];
