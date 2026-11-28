import { type ColorName, PALETTE } from '@racha/shared';
import { useColorScheme } from 'react-native';

export type Theme = Record<ColorName, string> & { scheme: 'light' | 'dark' };

/** As cores da identidade compartilhada com a web, seguindo o tema do aparelho. */
export function useTheme(): Theme {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { ...PALETTE[scheme], scheme };
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, full: 999 } as const;
/** Altura mínima de qualquer alvo de toque. */
export const TOUCH_TARGET = 48;

/** No Android, cada peso é um arquivo de fonte próprio; `fontWeight` não os escolhe. */
export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
} as const;
