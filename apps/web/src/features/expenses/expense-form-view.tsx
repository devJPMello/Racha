import {
  CATEGORY_LABELS,
  expenseCategorySchema,
  expenseFormSchema,
  type ExpenseFormValues,
} from '@racha/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { CategoryIcon } from '../../components/ui/category-icon';
import { SelectField, TextField } from '../../components/ui/field';
import { MoneyField } from '../../components/ui/money-field';
import { showRequestError } from '../../lib/form-errors';
import { type Participant, SplitEditor } from './split-editor';

interface ExpenseFormViewProps {
  initial: ExpenseFormValues;
  people: Participant[];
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
      <fieldset disabled={readOnly}>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:items-start xl:gap-8">
          <div className="space-y-4">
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
            </div>

            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Categoria</legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {expenseCategorySchema.options.map((category) => (
                  <label
                    key={category}
                    className="flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border border-line p-2 text-center text-xs font-semibold text-muted has-checked:border-primary has-checked:bg-primary-soft has-checked:text-primary-strong has-focus-visible:outline-2 has-focus-visible:outline-primary"
                  >
                    <input
                      type="radio"
                      value={category}
                      className="sr-only"
                      {...form.register('category')}
                    />
                    <CategoryIcon category={category} size="sm" />
                    {CATEGORY_LABELS[category]}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="space-y-4">
            <SplitEditor form={form} people={people} />

            {errors.root && <Alert>{errors.root.message}</Alert>}
            {!readOnly && (
              <Button type="submit" loading={isSubmitting} className="w-full">
                {submitLabel}
              </Button>
            )}
          </div>
        </div>
      </fieldset>
    </form>
  );
}
