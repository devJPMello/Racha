import { fonts, useTheme } from './theme';

/** Cabeçalhos no mesmo fundo das telas, com a fonte do app. */
export function useScreenOptions() {
  const theme = useTheme();

  return {
    headerStyle: { backgroundColor: theme.background },
    headerShadowVisible: false,
    headerTintColor: theme.text,
    headerTitleStyle: { color: theme.text, fontFamily: fonts.bold, fontSize: 18 },
    contentStyle: { backgroundColor: theme.background },
  };
}
