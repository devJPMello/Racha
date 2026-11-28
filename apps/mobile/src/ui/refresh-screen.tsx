import { type ReactNode, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet } from 'react-native';
import { spacing, useTheme } from './theme';

interface RefreshScreenProps {
  children: ReactNode;
  /** Recarrega o que a tela mostra, ao puxar para baixo. */
  onRefresh: () => Promise<unknown>;
}

/** Tela rolável de leitura, que atualiza ao ser puxada. */
export function RefreshScreen({ children, onRefresh }: RefreshScreenProps) {
  const theme = useTheme();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = () => {
    setRefreshing(true);
    void onRefresh().finally(() => setRefreshing(false));
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          tintColor={theme.primary}
          colors={[theme.primary]}
        />
      }
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: spacing.xl * 2, gap: spacing.lg },
});
