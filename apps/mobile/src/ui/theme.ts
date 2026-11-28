import { useColorScheme } from 'react-native';

// As mesmas cores da web (escalas slate e emerald).
const light = {
  background: '#f8fafc',
  surface: '#ffffff',
  border: '#cbd5e1',
  text: '#0f172a',
  muted: '#475569',
  primary: '#047857',
  onPrimary: '#ffffff',
  positive: '#047857',
  danger: '#b91c1c',
};

export type Theme = typeof light;

const dark: Theme = {
  background: '#020617',
  surface: '#0f172a',
  border: '#334155',
  text: '#f1f5f9',
  muted: '#94a3b8',
  primary: '#34d399',
  onPrimary: '#022c22',
  positive: '#34d399',
  danger: '#f87171',
};

/** Segue o tema claro ou escuro do aparelho. */
export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = 10;
/** Altura mínima de qualquer alvo de toque. */
export const TOUCH_TARGET = 48;
