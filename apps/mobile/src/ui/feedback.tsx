import { errorMessage } from '@racha/shared';
import { CircleAlert, CircleCheck, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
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
      <AppText accessibilityRole="alert" style={styles.centered}>
        {errorMessage(error)}
      </AppText>
      <Button title="Tentar de novo" onPress={onRetry} />
    </View>
  );
}

/** Falha ou sucesso de uma ação, junto do formulário ou do botão que a pediu. */
export function Notice({
  message,
  tone = 'error',
}: {
  message: string;
  tone?: 'error' | 'success';
}) {
  const theme = useTheme();
  const error = tone === 'error';
  const Icon = error ? CircleAlert : CircleCheck;
  const ink = error ? 'negative' : 'primaryStrong';

  return (
    <View
      accessible
      accessibilityRole={error ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: error ? theme.negativeSoft : theme.primarySoft }]}
    >
      <Icon size={20} color={theme[ink]} />
      <AppText color={ink} weight="semibold" variant="caption" style={styles.fill}>
        {message}
      </AppText>
    </View>
  );
}

/** O que aparece onde ainda não há nada, com o que fazer a respeito. */
export function EmptyState({
  icon: Icon,
  message,
  children,
}: {
  icon: LucideIcon;
  message: string;
  children?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.empty, { borderColor: theme.border }]}>
      <View style={[styles.badge, { backgroundColor: theme.primarySoft }]}>
        <Icon size={28} color={theme.primaryStrong} />
      </View>
      <AppText color="muted" style={styles.centered}>
        {message}
      </AppText>
      {children}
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
  centered: { textAlign: 'center' },
  fill: { flex: 1 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: radius.lg,
  },
  badge: {
    width: 60,
    height: 60,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
