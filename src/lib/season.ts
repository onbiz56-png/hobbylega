import { useEffect, useState } from 'react';

export type SeasonKey = 'spring' | 'summer' | 'autumn' | 'winter';

export interface SeasonTheme {
  key: SeasonKey;
  adjective: string;
  championship: string;
  heroImage: string;
}

export function getSeasonTheme(date = new Date()): SeasonTheme {
  const month = date.getMonth();
  if (month >= 2 && month <= 4) {
    return {
      key: 'spring',
      adjective: 'весенняя',
      championship: 'Весенний чемпионат',
      heroImage: '/seasonal/hero-spring.jpg',
    };
  }
  if (month >= 5 && month <= 7) {
    return {
      key: 'summer',
      adjective: 'летняя',
      championship: 'Летний чемпионат',
      heroImage: '/seasonal/hero-summer.jpg',
    };
  }
  if (month >= 8 && month <= 10) {
    return {
      key: 'autumn',
      adjective: 'осенняя',
      championship: 'Осенний чемпионат',
      heroImage: '/seasonal/hero-autumn.jpg',
    };
  }
  return {
    key: 'winter',
    adjective: 'зимняя',
    championship: 'Зимний чемпионат',
    heroImage: '/embroiderer-portrait.jpeg',
  };
}

export function useSeasonTheme(): SeasonTheme {
  const [theme, setTheme] = useState(() => getSeasonTheme());

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = getSeasonTheme();
      setTheme((current) => (current.key === next.key ? current : next));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return theme;
}
