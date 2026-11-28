import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { AppText } from './text';
import { radius, spacing, TOUCH_TARGET, useTheme } from './theme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  /** Mostra que está trabalhando e ignora novos toques. */
  busy?: boolean;
  disabled?: boolean;
}

export function Button({ title, onPress, variant = 'primary', busy, disabled }: ButtonProps) {
  const theme = useTheme();
  const primary = variant === 'primary';
  const blocked = Boolean(busy || disabled);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: blocked, busy: Boolean(busy) }}
      disabled={blocked}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary
          ? { backgroundColor: theme.primary, borderColor: theme.primary }
          : { backgroundColor: theme.surface, borderColor: theme.border },
        (pressed || blocked) && styles.faded,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={primary ? theme.onPrimary : theme.text} />
      ) : (
        <AppText color={primary ? 'onPrimary' : 'text'} style={styles.title}>
          {title}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH_TARGET,
    borderRadius: radius,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faded: { opacity: 0.6 },
  title: { fontWeight: '600' },
});
