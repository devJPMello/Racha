import { type ComponentProps, type ReactNode, useId } from 'react';
import { cx } from '../../lib/cx';

/** Aparência dos controles. A largura fica por conta de quem usa. */
export const controlClasses =
  'min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-base aria-invalid:border-red-600 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900';

interface FieldProps {
  label: string;
  error?: string;
  hint?: ReactNode;
}

/** Rótulo, dica e erro ligados ao controle para leitores de tela. */
function Field({
  label,
  error,
  hint,
  id,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-note`} className="text-sm text-slate-600 dark:text-slate-400">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-note`} className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

function useControl({ label, error, hint, id }: FieldProps & { id?: string }) {
  const generated = useId();
  const controlId = id ?? generated;

  return {
    field: { label, error, hint, id: controlId },
    control: {
      id: controlId,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': error || hint ? `${controlId}-note` : undefined,
    },
  };
}

export function TextField({
  label,
  error,
  hint,
  id,
  className,
  ...props
}: ComponentProps<'input'> & FieldProps) {
  const { field, control } = useControl({ label, error, hint, id });

  return (
    <Field {...field}>
      <input className={cx(controlClasses, 'w-full', className)} {...control} {...props} />
    </Field>
  );
}

export function SelectField({
  label,
  error,
  hint,
  id,
  className,
  children,
  ...props
}: ComponentProps<'select'> & FieldProps) {
  const { field, control } = useControl({ label, error, hint, id });

  return (
    <Field {...field}>
      <select className={cx(controlClasses, 'w-full', className)} {...control} {...props}>
        {children}
      </select>
    </Field>
  );
}
