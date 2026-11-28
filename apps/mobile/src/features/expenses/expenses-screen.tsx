import { CATEGORY_LABELS, type Expense, formatCents, formatDay, memberLabel } from '@racha/shared';
import { useRouter } from 'expo-router';
import { Plus, ReceiptText } from 'lucide-react-native';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { Button } from '../../ui/button';
import { PressableCard } from '../../ui/card';
import { CategoryIcon } from '../../ui/category-icon';
import { EmptyState, Loading, Notice } from '../../ui/feedback';
import { AppText } from '../../ui/text';
import { radius, spacing, useTheme } from '../../ui/theme';
import { useBalances } from '../groups/api';
import { useGroup } from '../groups/group-context';
import { GroupHero } from '../groups/group-hero';
import { useExpenses } from './api';

function ExpenseRow({ expense }: { expense: Expense }) {
  const group = useGroup();
  const router = useRouter();
  const theme = useTheme();
  const mine = expense.shares.find((share) => share.memberId === group.myMemberId);

  return (
    <PressableCard
      style={styles.row}
      onPress={() =>
        router.push({
          pathname: '/groups/[groupId]/expenses/[expenseId]',
          params: { groupId: group.id, expenseId: expense.id },
        })
      }
    >
      <CategoryIcon category={expense.category} />
      <View style={styles.info}>
        <View style={styles.line}>
          <AppText variant="heading" style={styles.grow}>
            {expense.description}
          </AppText>
          <AppText variant="heading" weight="extrabold">
            {formatCents(expense.amountCents)}
          </AppText>
        </View>
        <AppText variant="caption">{memberLabel(group, expense.payerId)} pagou</AppText>
        <AppText variant="caption">
          {formatDay(expense.date)} · {CATEGORY_LABELS[expense.category]}
        </AppText>
        <View
          style={[styles.pill, { backgroundColor: mine ? theme.primarySoft : theme.surfaceMuted }]}
        >
          <AppText variant="caption" weight="semibold" color={mine ? 'primaryStrong' : 'muted'}>
            {mine ? `Sua parte ${formatCents(mine.amountCents)}` : 'Você não participa'}
          </AppText>
        </View>
      </View>
    </PressableCard>
  );
}

export function ExpensesScreen() {
  const group = useGroup();
  const router = useRouter();
  const theme = useTheme();
  const balances = useBalances(group.id);
  const expenses = useExpenses(group.id);

  const reload = () => void Promise.all([balances.refetch(), expenses.refetch()]);

  return (
    <View style={styles.grow}>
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
            <GroupHero />
            {expenses.isError && <Notice message="Não foi possível atualizar as despesas." />}
          </View>
        }
        ListEmptyComponent={
          expenses.isPending ? (
            <Loading />
          ) : (
            <EmptyState
              icon={ReceiptText}
              message={
                expenses.isError
                  ? 'Puxe a lista para tentar de novo.'
                  : 'Nenhuma despesa ainda. Lance a primeira.'
              }
            />
          )
        }
        renderItem={({ item }) => <ExpenseRow expense={item} />}
      />
      <Button
        title="Nova despesa"
        icon={Plus}
        style={styles.fab}
        onPress={() =>
          router.push({ pathname: '/groups/[groupId]/new-expense', params: { groupId: group.id } })
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  // Espaço para o botão flutuante não cobrir a última despesa.
  content: { padding: spacing.lg, paddingBottom: 96, gap: spacing.md },
  header: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md, padding: spacing.md },
  info: { flex: 1, gap: 2 },
  line: { flexDirection: 'row', gap: spacing.md },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 2,
    marginTop: spacing.xs,
  },
  fab: { position: 'absolute', right: spacing.lg, bottom: spacing.lg, elevation: 4 },
});
