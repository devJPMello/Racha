import type { ColorName } from '@racha/shared';
import { StyleSheet, Text, type TextProps } from 'react-native';
import { fonts, useTheme } from './theme';

interface AppTextProps extends TextProps {
  variant?: 'display' | 'title' | 'heading' | 'body' | 'label' | 'caption';
  weight?: keyof typeof fonts;
  color?: ColorName;
}

/** Todo texto do app passa por aqui, para acompanhar o tema e a fonte. */
export function AppText({ variant = 'body', weight, color, style, ...props }: AppTextProps) {
  const theme = useTheme();
  const tone = color ?? (variant === 'caption' ? 'muted' : 'text');
  const isHeader = variant === 'title' || variant === 'heading';

  return (
    <Text
      accessibilityRole={isHeader ? 'header' : undefined}
      style={[
        styles[variant],
        weight && { fontFamily: fonts[weight] },
        { color: theme[tone] },
        style,
      ]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  display: { fontFamily: fonts.extrabold, fontSize: 36, letterSpacing: -0.5 },
  title: { fontFamily: fonts.extrabold, fontSize: 26, letterSpacing: -0.3 },
  heading: { fontFamily: fonts.bold, fontSize: 17 },
  body: { fontFamily: fonts.regular, fontSize: 16 },
  label: { fontFamily: fonts.semibold, fontSize: 14 },
  caption: { fontFamily: fonts.regular, fontSize: 13.5 },
});
