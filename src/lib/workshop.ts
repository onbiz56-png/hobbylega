import type { HeroSelection } from '@/lib/store';

export interface WorkshopItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  shortLabel: string;
}

const vyunaLevelOneWorkshop: WorkshopItem[] = [
  { id: 'hoop', icon: '/workshop/level-1/embroidery-hoop.webp', title: 'Пяльцы', subtitle: 'для вышивки', shortLabel: 'Пяльцы' },
  { id: 'scissors', icon: '/workshop/level-1/scissors.webp', title: 'Ножницы', subtitle: 'для шитья', shortLabel: 'Ножницы' },
  { id: 'thread', icon: '/workshop/level-1/thread-spool.webp', title: 'Нитки', subtitle: 'мулине', shortLabel: 'Мулине' },
  { id: 'needle-case', icon: '/workshop/level-1/wooden-spool.webp', title: 'Футляр', subtitle: 'для игл', shortLabel: 'Футляр' },
];

// Keep the current second-stage art in place; it becomes visible again at Вьюна II and above.
const vyunaLevelTwoWorkshop: WorkshopItem[] = [
  { id: 'stand', icon: '/workshop/embroidery-stand.png', title: 'Настольный', subtitle: 'станок', shortLabel: 'Станок' },
  { id: 'scissors', icon: '/workshop/scissors.png', title: 'Ножницы', subtitle: 'цапли', shortLabel: 'Ножницы' },
  { id: 'magnet', icon: '/workshop/snowflake.png', title: 'Магнит-', subtitle: 'игольник', shortLabel: 'Магнит' },
  { id: 'lamp', icon: '/workshop/lamp.png', title: 'Лампа для', subtitle: 'рукоделия', shortLabel: 'Лампа' },
];

export function getWorkshopItems(selection: HeroSelection): readonly WorkshopItem[] {
  return selection.heroId === 'vyuna' && selection.stage === 1
    ? vyunaLevelOneWorkshop
    : vyunaLevelTwoWorkshop;
}
