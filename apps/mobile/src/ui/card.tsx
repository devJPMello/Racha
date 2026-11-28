import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { radius, spacing, useTheme } from './theme';

function useCardStyle(): ViewStyle[] {
  const theme = useTheme();
  return [styles.card, { backgroundColor: theme.surface, borderColor: theme.border }];
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={useCardStyle()}>{children}</View>;
}

/** Cartão que leva a outra tela. */
export function PressableCard({ children, onPress }: { children: ReactNode; onPress: () => void }) {
  const style = useCardStyle();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [...style, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius, padding: spacing.lg, gap: spacing.xs },
  pressed: { opacity: 0.7 },
});
