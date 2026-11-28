import {
  CATEGORY_LABELS,
  type Expense,
  type ExpenseFormValues,
  formatCents,
  formatDay,
  memberLabel,
  queryKeys,
  RequestError,
  toExpenseInput,
  valuesFromExpense,
} from '@racha/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useUuidParam } from '../../lib/use-uuid-param';
import { Avatar } from '../../ui/avatar';
import { Button } from '../../ui/button';
import { Card } from '../../ui/card';
import { CategoryIcon } from '../../ui/category-icon';
import { confirmAction } from '../../ui/confirm';
import { LoadError, Loading, Notice } from '../../ui/feedback';
import { FormScreen } from '../../ui/screen';
import { AppText } from '../../ui/text';
import { spacing } from '../../ui/theme';
import { useGroupMutation } from '../groups/api';
import { useGroup, WithGroup } from '../groups/group-context';
import { NotFound } from '../groups/not-found';
import { deleteExpense, updateExpense, useExpenseQuery } from './api';
import { ExpenseForm } from './expense-form';
import { peopleFor } from './people';

/** Para quem não pode alterar: os mesmos dados, só para ler. */
function ExpenseDetail({ expense }: { expense: Expense }) {
  const group = useGroup();

  return (
    <FormScreen>
      <View style={styles.summary}>
        <CategoryIcon category={expense.category} size={64} />
        <AppText variant="heading" style={styles.centered}>
          {expense.description}
        </AppText>
        <AppText variant="display">{formatCents(expense.amountCents)}</AppText>
        <AppText variant="caption" style={styles.centered}>
          {memberLabel(group, expense.payerId)} pagou · {formatDay(expense.date)} ·{' '}
          {CATEGORY_LABELS[expense.category]}
        </AppText>
      </View>
      <Card style={styles.shares}>
        <AppText variant="heading">Divisão</AppText>
        {expense.shares.map((share) => (
          <View key={share.memberId} style={styles.share}>
            <Avatar
              id={share.memberId}
              name={group.members.find((member) => member.id === share.memberId)?.name ?? '?'}
              size="sm"
            />
            <AppText weight="semibold" style={styles.name}>
              {memberLabel(group, share.memberId)}
            </AppText>
            <AppText weight="bold">{formatCents(share.amountCents)}</AppText>
          </View>
        ))}
      </Card>
      <AppText variant="caption" style={styles.centered}>
        Só {memberLabel(group, expense.createdById)}, que lançou, ou um admin pode alterar.
      </AppText>
    </FormScreen>
  );
}

function EditExpense({ expense, onReload }: { expense: Expense; onReload: () => void }) {
  const group = useGroup();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [conflict, setConflict] = useState(false);
  const people = peopleFor(group, expense);
  const ids = people.map((person) => person.id);
  const [initial] = useState(() => valuesFromExpense(expense, ids));

  const update = useGroupMutation((values: ExpenseFormValues) =>
    updateExpense(group.id, expense.id, {
      ...toExpenseInput(values, ids),
      version: expense.version,
    }),
  );
  const remove = useGroupMutation(() => deleteExpense(group.id, expense.id));

  const askToDelete = () =>
    confirmAction({
      title: 'Excluir despesa',
      message: `“${expense.description}” sairá dos saldos. A exclusão aparece no histórico do grupo.`,
      confirmLabel: 'Excluir',
      onConfirm: async () => {
        await remove.mutateAsync(undefined);
        // Sai da tela antes de o cache recarregar uma despesa que já não existe.
        router.back();
        queryClient.removeQueries({ queryKey: queryKeys.expense(group.id, expense.id) });
      },
    });

  return (
    <FormScreen>
      {conflict && (
        <>
          <Notice message="Outra pessoa alterou esta despesa. Recarregue para ver a versão atual." />
          <Button title="Recarregar" variant="secondary" onPress={onReload} />
        </>
      )}
      <ExpenseForm
        initial={initial}
        people={people}
        submitLabel="Salvar alterações"
        onSubmit={async (values) => {
          try {
            await update.mutateAsync(values);
          } catch (error) {
            if (error instanceof RequestError && error.code === 'VERSION_CONFLICT') {
              setConflict(true);
            }
            throw error;
          }
          router.back();
        }}
      />
      <Button title="Excluir despesa" variant="danger" icon={Trash2} onPress={askToDelete} />
    </FormScreen>
  );
}

function LoadExpense({ expenseId }: { expenseId: string }) {
  const group = useGroup();
  const expense = useExpenseQuery(group.id, expenseId);
  const [reloads, setReloads] = useState(0);

  if (expense.isPending) return <Loading />;
  if (!expense.data) {
    return <LoadError error={expense.error} onRetry={() => void expense.refetch()} />;
  }
  if (!expense.data.canEdit) return <ExpenseDetail expense={expense.data} />;

  return (
    <EditExpense
      // Recomeça o formulário com os dados novos quando a pessoa pede para recarregar.
      key={`${expense.data.id}:${reloads}`}
      expense={expense.data}
      onReload={() => void expense.refetch().then(() => setReloads((count) => count + 1))}
    />
  );
}

export function ExpenseScreen() {
  const expenseId = useUuidParam('expenseId');
  return expenseId ? (
    <WithGroup>
      <LoadExpense expenseId={expenseId} />
    </WithGroup>
  ) : (
    <NotFound />
  );
}

const styles = StyleSheet.create({
  summary: { alignItems: 'center', gap: spacing.sm },
  centered: { textAlign: 'center' },
  shares: { gap: spacing.md },
  share: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  name: { flex: 1 },
});
