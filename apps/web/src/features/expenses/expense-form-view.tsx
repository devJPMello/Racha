import { zodResolver } from '@hookform/resolvers/zod';
import { expenseCategorySchema } from '@racha/shared';
import { Controller, useForm } from 'react-hook-form';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { SelectField, TextField } from '../../components/ui/field';
import { MoneyField } from '../../components/ui/money-field';
import { showRequestError } from '../../lib/form-errors';
import { CATEGORY_LABELS } from '../../lib/labels';
import { expenseFormSchema, type ExpenseFormValues } from './expense-form';
import { SplitEditor } from './split-editor';

interface ExpenseFormViewProps {
  initial: ExpenseFormValues;
  people: { id: string; label: string }[];
  readOnly?: boolean;
  submitLabel: string;
  onSubmit: (values: ExpenseFormValues) => Promise<unknown>;
}

export function ExpenseFormView({
  initial,
  people,
  readOnly = false,
  submitLabel,
  onSubmit,
}: ExpenseFormViewProps) {
  const form = useForm<ExpenseFormValues>({
    resolver: zodResolver(expenseFormSchema),
    defaultValues: initial,
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch (error) {
      showRequestError(error, form.setError, {
        description: 'description',
        amountCents: 'amountCents',
        date: 'date',
        payerId: 'payerId',
        split: 'splitType',
      });
    }
  });

  return (
    <form onSubmit={(event) => void submit(event)} noValidate>
      <fieldset disabled={readOnly} className="space-y-4">
        <TextField
          label="Descrição"
          placeholder="Mercado, aluguel, jantar..."
          error={errors.description?.message}
          {...form.register('description')}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            control={form.control}
            name="amountCents"
            render={({ field }) => (
              <MoneyField
                label="Valor (R$)"
                error={errors.amountCents?.message}
                ref={field.ref}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
          <TextField
            label="Data"
            type="date"
            error={errors.date?.message}
            {...form.register('date')}
          />
          <SelectField
            label="Quem pagou"
            error={errors.payerId?.message}
            {...form.register('payerId')}
          >
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.label}
              </option>
            ))}
          </SelectField>
          <SelectField label="Categoria" {...form.register('category')}>
            {expenseCategorySchema.options.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABELS[category]}
              </option>
            ))}
          </SelectField>
        </div>

        <SplitEditor form={form} people={people} />

        {errors.root && <Alert>{errors.root.message}</Alert>}
        {!readOnly && (
          <Button type="submit" loading={isSubmitting} className="w-full">
            {submitLabel}
          </Button>
        )}
      </fieldset>
    </form>
  );
}
