import type { HeroSelection, WorkshopItemId } from '@/lib/store';

export interface WorkshopItem {
  id: WorkshopItemId;
  icon: string;
  title: string;
  subtitle: string;
  shortLabel: string;
  unlockCondition: string;
  bonusDescription: string;
  bonusAtLevel: (level: 1 | 2) => string;
}

export const WORKSHOP_ITEMS: readonly WorkshopItem[] = [
  {
    id: 'hoop', icon: '/workshop/level-1/embroidery-hoop.webp', title: 'Пяльцы', subtitle: 'для вышивки', shortLabel: 'Пяльцы',
    unlockCondition: 'Доступны на старте · открывают участие в турнирах',
    bonusDescription: 'Фора на старте состязаний Лиг',
    bonusAtLevel: (level) => `+${level === 1 ? 5 : 10} сек.`,
  },
  {
    id: 'needle', icon: '/workshop/needle.svg', title: 'Игла', subtitle: 'для точных стежков', shortLabel: 'Игла',
    unlockCondition: 'Загрузите хотя бы одну схему',
    bonusDescription: 'Дополнительные стежки в личный зачёт Лиги',
    bonusAtLevel: (level) => `+${level * 100} стежков`,
  },
  {
    id: 'thread', icon: '/workshop/level-1/thread-spool.webp', title: 'Нить', subtitle: 'мулине', shortLabel: 'Нить',
    unlockCondition: '100 крестиков в трекере или первый сданный отчёт',
    bonusDescription: 'Дополнительные попытки в активностях Лиг',
    bonusAtLevel: (level) => `+${level} попытк${level === 1 ? 'а' : 'и'}`,
  },
  {
    id: 'needle-case', icon: '/workshop/needle-case.svg', title: 'Ёмкость', subtitle: 'для игл', shortLabel: 'Ёмкость',
    unlockCondition: 'Завершите хотя бы один турнир',
    bonusDescription: 'Стежки в общий командный зачёт Лиги',
    bonusAtLevel: (level) => `+${level * 100} командных стежков`,
  },
];


export function getWorkshopItems(_selection: HeroSelection): readonly WorkshopItem[] {
  return WORKSHOP_ITEMS;
}
