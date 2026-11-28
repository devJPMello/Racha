import { zodResolver } from '@hookform/resolvers/zod';
import { expenseFormSchema, type ExpenseFormValues, today } from '@racha/shared';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { showRequestError } from '../../lib/form-errors';
import { Avatar } from '../../ui/avatar';
import { Button } from '../../ui/button';
import { Chips } from '../../ui/choice';
import { DateField } from '../../ui/date-field';
import { Notice } from '../../ui/feedback';
import { MoneyField } from '../../ui/money-field';
import { TextField } from '../../ui/text-field';
import { CategoryPicker } from './category-picker';
import { type Participant, SplitEditor } from './split-editor';

interface ExpenseFormProps {
  initial: ExpenseFormValues;
  people: Participant[];
  submitLabel: string;
  onSubmit: (values: ExpenseFormValues) => Promise<unknown>;
  /** Foca o valor ao abrir, para o lançamento rápido. */
  autoFocus?: boolean;
}

/** Atalhos para as datas mais comuns, fixados na abertura do formulário. */
function recentDays(now = new Date()) {
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return [
    { value: today(now), label: 'Hoje' },
    { value: today(yesterday), label: 'Ontem' },
  ];
}

export function ExpenseForm({
  initial,
  people,
  submitLabel,
  onSubmit,
  autoFocus,
}: ExpenseFormProps) {
  const [days] = useState(recentDays);
  const { control, handleSubmit, formState, setError } = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: initial,
  });
  const { errors, isSubmitting } = formState;

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch (error) {
      showRequestError(error, setError, {
        description: 'description',
        amountCents: 'amountCents',
        date: 'date',
        payerId: 'payerId',
        split: 'splitType',
      });
    }
  });

  return (
    <>
      <Controller
        control={control}
        name="amountCents"
        render={({ field }) => (
          <MoneyField
            label="Valor (R$)"
            large
            autoFocus={autoFocus}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            error={errors.amountCents?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="description"
        render={({ field }) => (
          <TextField
            label="Descrição"
            placeholder="Mercado, jantar, gasolina…"
            maxLength={140}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.description?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="category"
        render={({ field }) => <CategoryPicker value={field.value} onChange={field.onChange} />}
      />
      <Controller
        control={control}
        name="date"
        render={({ field }) => (
          <>
            <Chips label="Quando" options={days} value={field.value} onChange={field.onChange} />
            <DateField
              label="Data"
              value={field.value}
              onChange={field.onChange}
              error={errors.date?.message}
            />
          </>
        )}
      />
      <Controller
        control={control}
        name="payerId"
        render={({ field }) => (
          <Chips
            label="Quem pagou"
            options={people.map((person) => ({
              value: person.id,
              label: person.label,
              adornment: <Avatar id={person.id} name={person.name} size="sm" />,
            }))}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <SplitEditor control={control} people={people} submitError={errors.splitType?.message} />

      {errors.root?.message && <Notice message={errors.root.message} />}
      <Button title={submitLabel} busy={isSubmitting} onPress={() => void submit()} />
    </>
  );
}
