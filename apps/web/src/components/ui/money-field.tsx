import type { ComponentProps } from 'react';
import { formatCentsInput, parseCentsInput } from '../../lib/decimal';
import { TextField } from './field';

type MoneyFieldProps = Omit<ComponentProps<typeof TextField>, 'value' | 'onChange' | 'type'> & {
  /** Em centavos; `null` quando vazio. */
  value: number | null;
  onChange: (cents: number | null) => void;
};

export function MoneyField({ value, onChange, ...props }: MoneyFieldProps) {
  return (
    <TextField
      {...props}
      inputMode="numeric"
      placeholder="0,00"
      autoComplete="off"
      value={formatCentsInput(value)}
      onChange={(event) => onChange(parseCentsInput(event.target.value))}
    />
  );
}
