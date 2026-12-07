import type { HeroSelection, WorkshopItemId } from '@/lib/store';

export interface WorkshopItem {
  id: WorkshopItemId;
  icon: string;
  title: string;
  subtitle: string;
  shortLabel: string;
  cardBenefit: string;
  unlockCondition: string;
  bonusDescription: string;
  bonusAtLevel: (level: 1 | 2) => string;
}

// Fixed user-approved workshop art. Keep these two image assignments and files unchanged unless the user explicitly asks.
export const WORKSHOP_ITEMS: readonly WorkshopItem[] = [
  {
    id: 'hoop', icon: '/workshop/level-1/embroidery-hoop.webp', title: 'Пяльцы', subtitle: 'для вышивки', shortLabel: 'Пяльцы', cardBenefit: 'Фора в турнирах',
    unlockCondition: 'Доступны на старте · открывают участие в турнирах',
    bonusDescription: 'Фора на старте состязаний Лиг',
    bonusAtLevel: (level) => `+${level === 1 ? 5 : 10} сек.`,
  },
  {
    id: 'needle', icon: '/workshop/scissors-with-needle.png', title: 'Ножницы с иглой', subtitle: 'для точных стежков', shortLabel: 'Ножницы', cardBenefit: 'Личные стежки',
    unlockCondition: 'Загрузите хотя бы одну схему',
    bonusDescription: 'Дополнительные стежки в личный зачёт Лиги',
    bonusAtLevel: (level) => `+${level * 100} стежков`,
  },
  {
    id: 'thread', icon: '/workshop/level-1/thread-spool.webp', title: 'Нить', subtitle: 'мулине', shortLabel: 'Нить', cardBenefit: 'Доп. попытки',
    unlockCondition: 'Вышейте 100 крестиков в трекере',
    bonusDescription: 'Дополнительные попытки в активностях Лиг',
    bonusAtLevel: (level) => `+${level} попытк${level === 1 ? 'а' : 'и'}`,
  },
  {
    id: 'needle-case', icon: '/workshop/wooden-needle-case.png', title: 'Игольница', subtitle: 'для игл', shortLabel: 'Игольница', cardBenefit: 'Командные стежки',
    unlockCondition: 'Завершите хотя бы один турнир',
    bonusDescription: 'Стежки в общий командный зачёт Лиги',
    bonusAtLevel: (level) => `+${level * 100} командных стежков`,
  },
];


export function getWorkshopItems(_selection: HeroSelection): readonly WorkshopItem[] {
  return WORKSHOP_ITEMS;
}
