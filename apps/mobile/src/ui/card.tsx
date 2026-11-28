import type { ReactNode } from 'react';
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { radius, spacing, useTheme } from './theme';

function useCardStyle(): ViewStyle[] {
  const theme = useTheme();
  return [styles.card, { backgroundColor: theme.surface, borderColor: theme.border }];
}

interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function Card({ children, style }: CardProps) {
  return <View style={[useCardStyle(), style]}>{children}</View>;
}

/** Cartão que leva a outra tela. */
export function PressableCard({ children, style, onPress }: CardProps & { onPress: () => void }) {
  const base = useCardStyle();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [base, style, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.xs },
  pressed: { opacity: 0.7, transform: [{ scale: 0.99 }] },
});
