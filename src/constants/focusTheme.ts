import type { ThemeMode } from '@/types';

export interface FocusPalette {
  mode: ThemeMode;
  background: string;
  surface: string;
  card: string;
  cardElevated: string;
  border: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  warning: string;
  warningSoft: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  tabBar: string;
  tabBorder: string;
  overlay: string;
}

export const DarkPalette: FocusPalette = {
  mode: 'dark',
  background: '#10131C',
  surface: '#161A26',
  card: '#202637',
  cardElevated: '#272E42',
  border: '#2E364D',
  primary: '#8075FF',
  primarySoft: 'rgba(128, 117, 255, 0.16)',
  primaryText: '#FFFFFF',
  text: '#FFFFFF',
  textSecondary: '#9299AA',
  textMuted: '#6A7285',
  warning: '#FFB547',
  warningSoft: 'rgba(255, 181, 71, 0.15)',
  danger: '#FF5C70',
  dangerSoft: 'rgba(255, 92, 112, 0.15)',
  success: '#40C98A',
  successSoft: 'rgba(64, 201, 138, 0.15)',
  tabBar: '#141824',
  tabBorder: '#242A3D',
  overlay: 'rgba(6, 8, 14, 0.72)',
};

export const LightPalette: FocusPalette = {
  mode: 'light',
  background: '#F4F6FB',
  surface: '#ECEFF7',
  card: '#FFFFFF',
  cardElevated: '#F9FAFD',
  border: '#E1E6F0',
  primary: '#675AE8',
  primarySoft: 'rgba(103, 90, 232, 0.12)',
  primaryText: '#FFFFFF',
  text: '#131722',
  textSecondary: '#5B6478',
  textMuted: '#8891A6',
  warning: '#D98A16',
  warningSoft: 'rgba(217, 138, 22, 0.14)',
  danger: '#E23E54',
  dangerSoft: 'rgba(226, 62, 84, 0.12)',
  success: '#1FA369',
  successSoft: 'rgba(31, 163, 105, 0.13)',
  tabBar: '#FFFFFF',
  tabBorder: '#E3E8F2',
  overlay: 'rgba(16, 19, 28, 0.5)',
};

export const Radii = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const Space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export function getPalette(mode: ThemeMode): FocusPalette {
  return mode === 'light' ? LightPalette : DarkPalette;
}
