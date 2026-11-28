import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card } from '../../ui/card';
import { Hero } from '../../ui/hero';
import { Logo } from '../../ui/logo';
import { AppText } from '../../ui/text';
import { radius, spacing, useTheme } from '../../ui/theme';

/** Telas de quem ainda não entrou: a marca no alto e o formulário em um cartão sobre ela. */
export function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={[styles.fill, { backgroundColor: theme.background }]}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
      >
        <Hero style={[styles.hero, { paddingTop: insets.top + spacing.xl }]}>
          <Logo size={72} />
          <AppText variant="display" color="onHero">
            Racha
          </AppText>
          <AppText color="onHeroMuted">Contas divididas, sem planilha.</AppText>
        </Hero>
        <View style={styles.body}>
          <Card style={styles.card}>
            <AppText variant="title">{title}</AppText>
            {children}
          </Card>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hero: {
    alignItems: 'center',
    borderRadius: 0,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
    paddingBottom: 56,
    gap: spacing.sm,
  },
  body: { paddingHorizontal: spacing.lg, marginTop: -32 },
  card: { padding: spacing.xl, gap: spacing.lg, borderRadius: radius.xl },
});
