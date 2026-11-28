import { errorMessage } from '@racha/shared';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button } from './button';
import { AppText } from './text';
import { radius, spacing, useTheme } from './theme';

export function Loading() {
  const theme = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: theme.background }]}>
      <ActivityIndicator size="large" color={theme.primary} accessibilityLabel="Carregando" />
    </View>
  );
}

/** Uma tela que não pôde ser carregada. */
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const theme = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: theme.background }]}>
      <AppText accessibilityRole="alert" style={styles.message}>
        {errorMessage(error)}
      </AppText>
      <Button title="Tentar de novo" onPress={onRetry} />
    </View>
  );
}

/** Falha de uma ação, junto do formulário ou do botão que a pediu. */
export function ErrorNotice({ message }: { message: string }) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityRole="alert"
      style={[styles.notice, { borderColor: theme.danger }]}
    >
      <AppText color="danger">{message}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
  },
  message: { textAlign: 'center' },
  notice: { borderWidth: 1, borderRadius: radius, padding: spacing.md },
});
