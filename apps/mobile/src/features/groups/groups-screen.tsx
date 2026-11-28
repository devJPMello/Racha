import type { GroupSummary } from '@racha/shared';
import { useRouter } from 'expo-router';
import { ChevronRight, Hand, Link2, Plus, UsersRound } from 'lucide-react-native';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '../../ui/avatar';
import { Button } from '../../ui/button';
import { PressableCard } from '../../ui/card';
import { EmptyState, LoadError, Loading } from '../../ui/feedback';
import { Logo } from '../../ui/logo';
import { AppText } from '../../ui/text';
import { spacing, useTheme } from '../../ui/theme';
import { useCurrentUser } from '../auth/use-session';
import { PushNotice } from '../notifications/push-notice';
import { useGroups } from './api';
import { BalanceText } from './balance-text';

function Header() {
  const router = useRouter();
  const user = useCurrentUser();
  const theme = useTheme();

  return (
    <View style={styles.header}>
      <View style={styles.top}>
        <View style={styles.brand}>
          <Logo size={36} />
          <AppText variant="heading">Racha</AppText>
        </View>
        {user && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Meu perfil"
            hitSlop={spacing.sm}
            onPress={() => router.push('/profile')}
          >
            <Avatar id={user.id} name={user.name} />
          </Pressable>
        )}
      </View>
      {user && (
        <View>
          <View style={styles.greeting}>
            <AppText color="muted" numberOfLines={1} style={styles.greetingText}>
              Olá, {user.name.split(' ')[0]}
            </AppText>
            <Hand size={18} color={theme.primary} />
          </View>
          <AppText variant="title">Meus grupos</AppText>
        </View>
      )}
      <View style={styles.actions}>
        <Button
          title="Novo grupo"
          icon={Plus}
          onPress={() => router.push('/new-group')}
          style={styles.action}
        />
        <Button
          title="Tenho um convite"
          icon={Link2}
          variant="secondary"
          onPress={() => router.push('/join')}
          style={styles.action}
        />
      </View>
      <PushNotice />
    </View>
  );
}

function GroupRow({ group }: { group: GroupSummary }) {
  const router = useRouter();
  const theme = useTheme();

  return (
    <PressableCard
      style={styles.row}
      onPress={() => router.push({ pathname: '/groups/[groupId]', params: { groupId: group.id } })}
    >
      <Avatar id={group.id} name={group.name} square />
      <View style={styles.info}>
        <AppText variant="heading">{group.name}</AppText>
        <AppText variant="caption">
          {group.memberCount} {group.memberCount === 1 ? 'pessoa' : 'pessoas'}
        </AppText>
        <BalanceText cents={group.myBalanceCents} mine />
      </View>
      <ChevronRight size={20} color={theme.muted} />
    </PressableCard>
  );
}

export function GroupsScreen() {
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
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xl },
      ]}
      onEndReached={groups.loadMore}
      refreshControl={
        <RefreshControl
          refreshing={groups.isRefetching && !groups.isFetchingNextPage}
          onRefresh={() => void groups.refetch()}
          tintColor={theme.primary}
          colors={[theme.primary]}
          progressViewOffset={insets.top}
        />
      }
      ListHeaderComponent={<Header />}
      ListEmptyComponent={
        <EmptyState
          icon={UsersRound}
          message="Você ainda não participa de nenhum grupo. Crie um ou entre com um convite."
        />
      }
      renderItem={({ item }) => <GroupRow group={item} />}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, gap: spacing.md },
  header: { gap: spacing.lg, paddingBottom: spacing.xs },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  greeting: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  greetingText: { flexShrink: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  action: { flexGrow: 1, paddingHorizontal: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  info: { flex: 1, gap: 2 },
});
