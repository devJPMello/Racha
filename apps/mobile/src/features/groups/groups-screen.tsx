import { useRouter } from 'expo-router';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableCard } from '../../ui/card';
import { LoadError, Loading } from '../../ui/feedback';
import { AppText } from '../../ui/text';
import { spacing, useTheme } from '../../ui/theme';
import { SignOutButton } from '../auth/sign-out-button';
import { PushNotice } from '../notifications/push-notice';
import { useGroups } from './api';
import { BalanceText } from './balance-text';

export function GroupsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const groups = useGroups();

  if (groups.isPending) return <Loading />;
  if (!groups.items) {
    return <LoadError error={groups.error} onRetry={() => void groups.refetch()} />;
  }

  return (
    <FlatList
      data={groups.items}
      keyExtractor={(group) => group.id}
      contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.lg }]}
      onEndReached={groups.loadMore}
      refreshControl={
        <RefreshControl
          refreshing={groups.isRefetching && !groups.isFetchingNextPage}
          onRefresh={() => void groups.refetch()}
          tintColor={theme.primary}
          colors={[theme.primary]}
        />
      }
      ListHeaderComponent={<PushNotice />}
      ListEmptyComponent={
        <AppText color="muted" style={styles.empty}>
          Nenhum grupo ainda. Crie um ou aceite um convite pela versão web.
        </AppText>
      }
      ListFooterComponent={
        <View style={styles.footer}>
          <SignOutButton />
        </View>
      }
      renderItem={({ item }) => (
        <PressableCard
          onPress={() =>
            router.push({ pathname: '/groups/[groupId]', params: { groupId: item.id } })
          }
        >
          <AppText variant="heading">{item.name}</AppText>
          <AppText variant="caption">
            {item.memberCount} {item.memberCount === 1 ? 'pessoa' : 'pessoas'}
          </AppText>
          <BalanceText cents={item.myBalanceCents} />
        </PressableCard>
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  empty: { textAlign: 'center', paddingVertical: spacing.xl },
  footer: { paddingTop: spacing.xl },
});
