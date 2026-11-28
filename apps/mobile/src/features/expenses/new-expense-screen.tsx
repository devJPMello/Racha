import { type ExpenseFormValues, newExpenseValues, today, toExpenseInput } from '@racha/shared';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FormScreen } from '../../ui/screen';
import { useGroupMutation } from '../groups/api';
import { useGroup, WithGroup } from '../groups/group-context';
import { createExpense } from './api';
import { ExpenseForm } from './expense-form';
import { peopleFor } from './people';

function NewExpense() {
  const group = useGroup();
  const router = useRouter();
  const people = peopleFor(group);
  const ids = people.map((person) => person.id);
  // Um por formulário aberto: tentar salvar de novo não lança a despesa duas vezes.
  const [clientRequestId] = useState(randomUUID);
  const [initial] = useState(() => newExpenseValues(ids, group.myMemberId, today()));
  const create = useGroupMutation((values: ExpenseFormValues) =>
    createExpense(group.id, { ...toExpenseInput(values, ids), clientRequestId }),
  );

  return (
    <FormScreen>
      <ExpenseForm
        initial={initial}
        people={people}
        submitLabel="Salvar despesa"
        autoFocus
        onSubmit={async (values) => {
          await create.mutateAsync(values);
          router.back();
        }}
      />
    </FormScreen>
  );
}

export function NewExpenseScreen() {
  return (
    <WithGroup>
      <NewExpense />
    </WithGroup>
  );
}
