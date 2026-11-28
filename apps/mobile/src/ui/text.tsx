import { StyleSheet, Text, type TextProps } from 'react-native';
import { type Theme, useTheme } from './theme';

interface AppTextProps extends TextProps {
  variant?: 'title' | 'heading' | 'body' | 'caption';
  color?: keyof Theme;
}

/** Todo texto do app passa por aqui, para acompanhar o tema. */
export function AppText({ variant = 'body', color, style, ...props }: AppTextProps) {
  const theme = useTheme();
  const tone = color ?? (variant === 'caption' ? 'muted' : 'text');

  return (
    <Text
      accessibilityRole={variant === 'title' || variant === 'heading' ? 'header' : undefined}
      style={[styles[variant], { color: theme[tone] }, style]}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 28, fontWeight: '700' },
  heading: { fontSize: 18, fontWeight: '600' },
  body: { fontSize: 16 },
  caption: { fontSize: 14 },
});
