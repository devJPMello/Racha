import { CATEGORY_LABELS, type Expense, formatCents, formatDay, type Group } from '@racha/shared';
import { StyleSheet, View } from 'react-native';
import { useUuidParam } from '../../lib/use-uuid-param';
import { Card } from '../../ui/card';
import { LoadError, Loading } from '../../ui/feedback';
import { FormScreen } from '../../ui/screen';
import { AppText } from '../../ui/text';
import { spacing } from '../../ui/theme';
import { useGroupQuery } from '../groups/api';
import { memberLabel } from '../groups/members';
import { NotFound } from '../groups/not-found';
import { useExpenseQuery } from './api';

function ExpenseDetail({ group, expense }: { group: Group; expense: Expense }) {
  return (
    <FormScreen>
      <View style={styles.summary}>
        <AppText variant="heading">{expense.description}</AppText>
        <AppText variant="title">{formatCents(expense.amountCents)}</AppText>
        <AppText variant="caption">
          {memberLabel(group, expense.payerId)} pagou · {formatDay(expense.date)} ·{' '}
          {CATEGORY_LABELS[expense.category]}
        </AppText>
      </View>
      <Card>
        <AppText variant="heading">Divisão</AppText>
        {expense.shares.map((share) => (
          <View key={share.memberId} style={styles.share}>
            <AppText style={styles.name}>{memberLabel(group, share.memberId)}</AppText>
            <AppText>{formatCents(share.amountCents)}</AppText>
          </View>
        ))}
      </Card>
      <AppText variant="caption">Para editar ou excluir, use a versão web.</AppText>
    </FormScreen>
  );
}

function LoadExpense({ groupId, expenseId }: { groupId: string; expenseId: string }) {
  const group = useGroupQuery(groupId);
  const expense = useExpenseQuery(groupId, expenseId);

  if (group.isPending || expense.isPending) return <Loading />;
  if (!group.data || !expense.data) {
    return (
      <LoadError
        error={group.error ?? expense.error}
        onRetry={() => void Promise.all([group.refetch(), expense.refetch()])}
      />
    );
  }
  return <ExpenseDetail group={group.data} expense={expense.data} />;
}

export function ExpenseScreen() {
  const groupId = useUuidParam('groupId');
  const expenseId = useUuidParam('expenseId');
  return groupId && expenseId ? (
    <LoadExpense groupId={groupId} expenseId={expenseId} />
  ) : (
    <NotFound />
  );
}

const styles = StyleSheet.create({
  summary: { gap: spacing.xs },
  share: { flexDirection: 'row', gap: spacing.md, paddingVertical: spacing.xs },
  name: { flex: 1 },
});
