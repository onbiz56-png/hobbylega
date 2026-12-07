import type { HeroSelection } from '@/lib/store';

export interface WorkshopItem {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  shortLabel: string;
  imageBackground?: string;
}

const vyunaLevelOneWorkshop: WorkshopItem[] = [
  { id: 'hoop', icon: '/workshop/level-1/embroidery-hoop.webp', title: 'Пяльцы', subtitle: 'с вышивкой', shortLabel: 'Пяльцы', imageBackground: '#0f1925' },
  { id: 'scissors', icon: '/workshop/level-1/scissors.webp', title: 'Ножницы', subtitle: 'для рукоделия', shortLabel: 'Ножницы', imageBackground: '#0c1929' },
  { id: 'thread', icon: '/workshop/level-1/thread-spool.webp', title: 'Нитки', subtitle: 'мулине', shortLabel: 'Мулине', imageBackground: '#0c1929' },
  { id: 'needle-case', icon: '/workshop/level-1/wooden-spool.webp', title: 'Футляр', subtitle: 'для игл', shortLabel: 'Футляр', imageBackground: '#0e1927' },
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
