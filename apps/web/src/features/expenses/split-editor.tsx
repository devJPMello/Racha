import { formatCents, type SplitType, splitTypeSchema } from '@racha/shared';
import { Controller, type UseFormReturn, useWatch } from 'react-hook-form';
import { Avatar } from '../../components/ui/avatar';
import { controlClasses } from '../../components/ui/field';
import { MoneyField } from '../../components/ui/money-field';
import { cx } from '../../lib/cx';
import { SPLIT_LABELS } from '../../lib/labels';
import { type ExpenseFormValues, previewSplit } from './expense-form';

export interface Participant {
  id: string;
  /** Como aparece na tela: "Você" para quem está usando. */
  label: string;
  /** O nome, para o avatar. */
  name: string;
}

interface SplitEditorProps {
  form: UseFormReturn<ExpenseFormValues>;
  /** Quem pode participar, em ordem de entrada no grupo. */
  people: Participant[];
}

const HINTS: Record<SplitType, string> = {
  EQUAL: 'Todos os marcados pagam o mesmo valor.',
  EXACT: 'Informe quanto cada pessoa paga. A soma precisa fechar com o total.',
  PERCENTAGE: 'Informe a porcentagem de cada pessoa, somando 100%.',
  SHARES: 'Quem tem 2 partes paga o dobro de quem tem 1.',
};

/** O campo de valor que cada tipo de divisão pede, para uma pessoa. */
function ShareInput({
  form,
  type,
  person,
}: {
  form: SplitEditorProps['form'];
  type: Exclude<SplitType, 'EQUAL'>;
  person: SplitEditorProps['people'][number];
}) {
  if (type === 'EXACT') {
    return (
      <Controller
        control={form.control}
        name={`participants.${person.id}.amountCents`}
        render={({ field }) => (
          <div className="w-28 [&_label]:sr-only">
            <MoneyField
              label={`Valor de ${person.label}`}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              className="text-right"
            />
          </div>
        )}
      />
    );
  }

  const percent = type === 'PERCENTAGE';
  return (
    <span className="flex items-center gap-1">
      <input
        aria-label={`${percent ? 'Porcentagem' : 'Partes'} de ${person.label}`}
        inputMode={percent ? 'decimal' : 'numeric'}
        autoComplete="off"
        className={cx(controlClasses, 'w-20 text-right')}
        {...form.register(`participants.${person.id}.${percent ? 'percent' : 'shares'}`)}
      />
      <span aria-hidden className="w-4 text-sm">
        {percent ? '%' : '×'}
      </span>
    </span>
  );
}

export function SplitEditor({ form, people }: SplitEditorProps) {
  const values = useWatch({ control: form.control }) as ExpenseFormValues;
  const preview = previewSplit(
    values,
    people.map((person) => person.id),
  );
  const type = values.splitType;
  const submitError = form.formState.errors.splitType?.message;

  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-sm font-semibold">Como dividir</legend>
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-surface-muted p-1 sm:grid-cols-4">
        {splitTypeSchema.options.map((option) => (
          <label
            key={option}
            className="flex min-h-10 cursor-pointer items-center justify-center rounded-xl px-2 text-sm font-semibold text-muted has-checked:bg-surface has-checked:text-primary has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-primary"
          >
            <input
              type="radio"
              value={option}
              className="sr-only"
              {...form.register('splitType')}
            />
            {SPLIT_LABELS[option]}
          </label>
        ))}
      </div>
      <p className="text-sm text-muted">{HINTS[type]}</p>

      <ul className="divide-y divide-line">
        {people.map((person) => {
          const selected = values.participants[person.id]?.selected;
          const amount = preview.amounts.get(person.id);

          return (
            <li key={person.id} className="flex min-h-14 items-center gap-3 py-1">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-primary"
                  {...form.register(`participants.${person.id}.selected`)}
                />
                <Avatar id={person.id} name={person.name} size="sm" />
                <span className="min-w-0">
                  <span className="block font-semibold break-words">{person.label}</span>
                  {amount !== undefined && type !== 'EXACT' && (
                    <output className="block text-sm text-muted tabular-nums">
                      {formatCents(amount)}
                    </output>
                  )}
                </span>
              </label>
              {selected && type !== 'EQUAL' && (
                <ShareInput form={form} type={type} person={person} />
              )}
            </li>
          );
        })}
      </ul>

      {preview.problem && (
        <p
          role={submitError ? 'alert' : 'status'}
          className={cx('text-sm font-medium', submitError ? 'text-negative' : 'text-warning')}
        >
          {preview.problem}
        </p>
      )}
    </fieldset>
  );
}
