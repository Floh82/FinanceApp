import { Platform, useColorScheme } from 'react-native';

import { useApp } from '@/store/app-store';

const light = {
  bg: '#F4F6FA',
  card: '#FFFFFF',
  cardAlt: '#EEF1F6',
  border: '#E2E6EE',
  text: '#0F172A',
  textMuted: '#64748B',
  accent: '#2563EB',
  accentSoft: '#DBEAFE',
  up: '#059669',
  upSoft: '#D1FAE5',
  down: '#DC2626',
  downSoft: '#FEE2E2',
  warn: '#D97706',
  warnSoft: '#FEF3C7',
  tabBar: '#FFFFFF',
};

const dark: typeof light = {
  bg: '#0B0F17',
  card: '#151B26',
  cardAlt: '#1E2633',
  border: '#232C3A',
  text: '#F1F5F9',
  textMuted: '#8C98AB',
  accent: '#60A5FA',
  accentSoft: '#1E3A5F',
  up: '#34D399',
  upSoft: '#0F3B2E',
  down: '#F87171',
  downSoft: '#4A1D1D',
  warn: '#FBBF24',
  warnSoft: '#45360F',
  tabBar: '#10151F',
};

export type Palette = typeof light;

export function usePalette(): { c: Palette; dark: boolean } {
  const system = useColorScheme();
  const mode = useApp((s) => s.themeMode);
  const isDark = mode === 'system' ? system === 'dark' : mode === 'dark';
  return { c: isDark ? dark : light, dark: isDark };
}

export const radius = { sm: 8, md: 12, lg: 18, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

export const mono = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

/** Tabellarische Ziffern, damit Kurse sauber untereinander stehen. */
export const tabular = { fontVariant: ['tabular-nums' as const] };
