import { formatCentsInput, parseCentsInput } from '@racha/shared';
import type { ComponentProps } from 'react';
import { StyleSheet } from 'react-native';
import { TextField } from './text-field';
import { fonts } from './theme';

type MoneyFieldProps = Omit<
  ComponentProps<typeof TextField>,
  'value' | 'onChange' | 'onChangeText'
> & {
  /** Em centavos; `null` quando vazio. */
  value: number | null;
  onChange: (cents: number | null) => void;
  large?: boolean;
};

export function MoneyField({ value, onChange, large, style, ...props }: MoneyFieldProps) {
  return (
    <TextField
      {...props}
      keyboardType="number-pad"
      placeholder="0,00"
      value={formatCentsInput(value)}
      onChangeText={(text) => onChange(parseCentsInput(text))}
      style={[large && styles.large, style]}
    />
  );
}

const styles = StyleSheet.create({
  large: { fontSize: 32, fontFamily: fonts.extrabold, minHeight: 68 },
});
