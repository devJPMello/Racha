import { type ComponentProps, type ReactNode, useId } from 'react';
import { cx } from '../../lib/cx';

/** Aparência dos controles. A largura fica por conta de quem usa. */
export const controlClasses =
  'min-h-12 rounded-xl border border-line bg-surface px-4 text-base text-ink transition-colors placeholder:text-muted/70 hover:border-muted focus:border-primary aria-invalid:border-negative disabled:opacity-60';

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
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-note`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-note`} className="text-sm font-medium text-negative">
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
