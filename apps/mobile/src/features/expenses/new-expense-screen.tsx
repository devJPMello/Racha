import { zodResolver } from '@hookform/resolvers/zod';
import {
  CATEGORY_LABELS,
  type CreateExpenseInput,
  errorMessage,
  expenseCategorySchema,
  formatCents,
  formatCentsInput,
  type Group,
  parseCentsInput,
  today,
} from '@racha/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { queryKeys } from '../../lib/query-keys';
import { useUuidParam } from '../../lib/use-uuid-param';
import { Button } from '../../ui/button';
import { CheckRow, Chips } from '../../ui/choice';
import { ErrorNotice, LoadError, Loading } from '../../ui/feedback';
import { FormScreen } from '../../ui/screen';
import { AppText } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { spacing } from '../../ui/theme';
import { useGroupQuery } from '../groups/api';
import { memberLabel } from '../groups/members';
import { NotFound } from '../groups/not-found';
import { createExpense } from './api';
import {
  previewShares,
  quickExpenseSchema,
  type QuickExpenseValues,
  toExpenseInput,
} from './quick-expense';

const CATEGORIES = expenseCategorySchema.options.map((value) => ({
  value,
  label: CATEGORY_LABELS[value],
}));

/** Datas fixadas na abertura: reenviar depois da meia-noite precisa mandar o mesmo pedido. */
function recentDays(now = new Date()) {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return [
    { value: today(now), label: 'Hoje' },
    { value: today(yesterday), label: 'Ontem' },
  ];
}

function QuickExpenseForm({ group }: { group: Group }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const members = group.members.filter((member) => !member.leftAt);
  const memberIds = members.map((member) => member.id);

  const [days] = useState(recentDays);
  // Um por formulário aberto: tentar salvar de novo não lança a despesa duas vezes.
  const [clientRequestId] = useState(randomUUID);

  const [defaultValues] = useState<QuickExpenseValues>(() => ({
    description: '',
    amountCents: null,
    date: days[0]!.value,
    category: 'OTHER',
    payerId: group.myMemberId,
    participantIds: memberIds,
  }));
  const { control, handleSubmit, formState, setError } = useForm({
    resolver: zodResolver(quickExpenseSchema),
    defaultValues,
  });
  const [amountCents, participantIds] = useWatch({
    control,
    name: ['amountCents', 'participantIds'],
  });
  const shares = previewShares({ amountCents, participantIds }, memberIds);

  const create = useMutation({
    mutationFn: (input: CreateExpenseInput) => createExpense(group.id, input),
    // Mesmo na falha: o servidor pode ter salvo sem que a resposta chegasse.
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.groups }),
  });

  const submit = handleSubmit(async (values) => {
    try {
      await create.mutateAsync(toExpenseInput(values, memberIds, clientRequestId));
    } catch (error) {
      setError('root', { message: errorMessage(error) });
      return;
    }
    router.back();
  });

  return (
    <FormScreen>
      <Controller
        control={control}
        name="amountCents"
        render={({ field, fieldState }) => (
          <TextField
            label="Valor (R$)"
            value={formatCentsInput(field.value)}
            onChangeText={(text) => field.onChange(parseCentsInput(text))}
            error={fieldState.error?.message}
            keyboardType="number-pad"
            placeholder="0,00"
            autoFocus
            style={styles.amount}
          />
        )}
      />
      <Controller
        control={control}
        name="description"
        render={({ field, fieldState }) => (
          <TextField
            label="Descrição"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            maxLength={140}
            placeholder="Mercado, jantar, gasolina…"
          />
        )}
      />
      <Controller
        control={control}
        name="category"
        render={({ field }) => (
          <Chips
            label="Categoria"
            options={CATEGORIES}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name="date"
        render={({ field }) => (
          <Chips label="Quando" options={days} value={field.value} onChange={field.onChange} />
        )}
      />
      <Controller
        control={control}
        name="payerId"
        render={({ field }) => (
          <Chips
            label="Quem pagou"
            options={memberIds.map((id) => ({ value: id, label: memberLabel(group, id) }))}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name="participantIds"
        render={({ field, fieldState }) => (
          <View>
            <AppText variant="caption">Dividir igualmente entre</AppText>
            {memberIds.map((id) => {
              const checked = field.value.includes(id);
              const share = shares.get(id);
              return (
                <CheckRow
                  key={id}
                  label={memberLabel(group, id)}
                  detail={share === undefined ? undefined : formatCents(share)}
                  checked={checked}
                  onToggle={() =>
                    field.onChange(
                      checked ? field.value.filter((other) => other !== id) : [...field.value, id],
                    )
                  }
                />
              );
            })}
            {fieldState.error && (
              <AppText variant="caption" color="danger" style={styles.error}>
                {fieldState.error.message}
              </AppText>
            )}
          </View>
        )}
      />

      {formState.errors.root?.message && <ErrorNotice message={formState.errors.root.message} />}
      <Button title="Salvar despesa" busy={formState.isSubmitting} onPress={() => void submit()} />
    </FormScreen>
  );
}

export function NewExpenseScreen() {
  const groupId = useUuidParam('groupId');
  return groupId ? <LoadGroup groupId={groupId} /> : <NotFound />;
}

function LoadGroup({ groupId }: { groupId: string }) {
  const group = useGroupQuery(groupId);

  if (group.isPending) return <Loading />;
  if (!group.data) {
    return <LoadError error={group.error} onRetry={() => void group.refetch()} />;
  }
  return <QuickExpenseForm group={group.data} />;
}

const styles = StyleSheet.create({
  amount: { fontSize: 28, fontWeight: '700' },
  error: { paddingTop: spacing.xs },
});
