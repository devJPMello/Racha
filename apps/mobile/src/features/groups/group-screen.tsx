import { CATEGORY_LABELS, type Expense, formatCents, formatDay, type Group } from '@racha/shared';
import { Stack, useRouter } from 'expo-router';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUuidParam } from '../../lib/use-uuid-param';
import { Button } from '../../ui/button';
import { Card, PressableCard } from '../../ui/card';
import { ErrorNotice, LoadError, Loading } from '../../ui/feedback';
import { AppText } from '../../ui/text';
import { spacing, useTheme } from '../../ui/theme';
import { useExpenses } from '../expenses/api';
import { useBalances, useGroupQuery } from './api';
import { BalanceText } from './balance-text';
import { memberLabel } from './members';
import { NotFound } from './not-found';

function ExpenseRow({ group, expense }: { group: Group; expense: Expense }) {
  const router = useRouter();
  const mine = expense.shares.find((share) => share.memberId === group.myMemberId);

  return (
    <PressableCard
      onPress={() =>
        router.push({
          pathname: '/groups/[groupId]/expenses/[expenseId]',
          params: { groupId: group.id, expenseId: expense.id },
        })
      }
    >
      <View style={styles.line}>
        <AppText variant="heading" style={styles.description}>
          {expense.description}
        </AppText>
        <AppText variant="heading">{formatCents(expense.amountCents)}</AppText>
      </View>
      <AppText variant="caption">
        {memberLabel(group, expense.payerId)} pagou · {formatDay(expense.date)} ·{' '}
        {CATEGORY_LABELS[expense.category]}
      </AppText>
      <AppText variant="caption">
        {mine ? `Sua parte: ${formatCents(mine.amountCents)}` : 'Você não participou'}
      </AppText>
    </PressableCard>
  );
}

function GroupView({ group }: { group: Group }) {
  const router = useRouter();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const balances = useBalances(group.id);
  const expenses = useExpenses(group.id);
  const mine = balances.data?.members.find((member) => member.memberId === group.myMemberId);

  const reload = () => void Promise.all([balances.refetch(), expenses.refetch()]);

  return (
    <View style={styles.fill}>
      <FlatList
        data={expenses.items ?? []}
        keyExtractor={(expense) => expense.id}
        contentContainerStyle={styles.content}
        onEndReached={expenses.loadMore}
        refreshControl={
          <RefreshControl
            refreshing={expenses.isRefetching && !expenses.isFetchingNextPage}
            onRefresh={reload}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Card>
              <AppText variant="caption">Seu saldo</AppText>
              {mine ? <BalanceText cents={mine.balanceCents} /> : <AppText>—</AppText>}
            </Card>
            {expenses.isError && <ErrorNotice message="Não foi possível atualizar as despesas." />}
          </View>
        }
        ListEmptyComponent={
          expenses.isPending ? (
            <Loading />
          ) : (
            <AppText color="muted" style={styles.empty}>
              {expenses.isError ? 'Puxe a lista para tentar de novo.' : 'Nenhuma despesa ainda.'}
            </AppText>
          )
        }
        renderItem={({ item }) => <ExpenseRow group={group} expense={item} />}
      />
      <View
        style={[
          styles.action,
          { borderColor: theme.border, paddingBottom: insets.bottom + spacing.md },
        ]}
      >
        <Button
          title="Nova despesa"
          onPress={() =>
            router.push({
              pathname: '/groups/[groupId]/new-expense',
              params: { groupId: group.id },
            })
          }
        />
      </View>
    </View>
  );
}

function LoadGroup({ groupId }: { groupId: string }) {
  const group = useGroupQuery(groupId);

  if (group.isPending) return <Loading />;
  if (!group.data) {
    return <LoadError error={group.error} onRetry={() => void group.refetch()} />;
  }
  return (
    <>
      <Stack.Screen options={{ title: group.data.name }} />
      <GroupView group={group.data} />
    </>
  );
}

export function GroupScreen() {
  const groupId = useUuidParam('groupId');
  return groupId ? <LoadGroup groupId={groupId} /> : <NotFound />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.md },
  line: { flexDirection: 'row', gap: spacing.md },
  description: { flex: 1 },
  empty: { textAlign: 'center', paddingVertical: spacing.xl },
  action: { padding: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
});
