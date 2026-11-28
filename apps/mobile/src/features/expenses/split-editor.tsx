import {
  type ExpenseFormValues,
  formatCents,
  previewSplit,
  SPLIT_LABELS,
  type SplitType,
  splitTypeSchema,
} from '@racha/shared';
import { type Control, Controller, useWatch } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '../../ui/avatar';
import { CheckRow, Segmented } from '../../ui/choice';
import { MoneyField } from '../../ui/money-field';
import { AppText } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { spacing } from '../../ui/theme';

export interface Participant {
  id: string;
  /** Como aparece na tela: "Você" para quem está usando. */
  label: string;
  /** O nome, para o avatar. */
  name: string;
}

const HINTS: Record<SplitType, string> = {
  EQUAL: 'Todos os marcados pagam o mesmo valor.',
  EXACT: 'Informe quanto cada pessoa paga. A soma precisa fechar com o total.',
  PERCENTAGE: 'Informe a porcentagem de cada pessoa, somando 100%.',
  SHARES: 'Quem tem 2 partes paga o dobro de quem tem 1.',
};

interface SplitEditorProps {
  control: Control<ExpenseFormValues>;
  /** Quem pode participar, em ordem de entrada no grupo. */
  people: Participant[];
  /** Mensagem da tentativa de salvar com a divisão incompleta. */
  submitError?: string;
  disabled?: boolean;
}

/** O campo de valor que cada tipo de divisão pede, para uma pessoa. */
function ShareInput({
  control,
  type,
  person,
  disabled,
}: Pick<SplitEditorProps, 'control' | 'disabled'> & {
  type: Exclude<SplitType, 'EQUAL'>;
  person: Participant;
}) {
  if (type === 'EXACT') {
    return (
      <Controller
        control={control}
        name={`participants.${person.id}.amountCents`}
        render={({ field }) => (
          <MoneyField
            label={`Valor de ${person.label}`}
            hideLabel
            value={field.value}
            onChange={field.onChange}
            editable={!disabled}
            style={styles.input}
          />
        )}
      />
    );
  }

  const percent = type === 'PERCENTAGE';
  return (
    <View style={styles.suffixed}>
      <Controller
        control={control}
        name={`participants.${person.id}.${percent ? 'percent' : 'shares'}`}
        render={({ field }) => (
          <TextField
            label={`${percent ? 'Porcentagem' : 'Partes'} de ${person.label}`}
            hideLabel
            value={field.value}
            onChangeText={field.onChange}
            keyboardType={percent ? 'decimal-pad' : 'number-pad'}
            editable={!disabled}
            style={styles.short}
          />
        )}
      />
      <AppText color="muted">{percent ? '%' : '×'}</AppText>
    </View>
  );
}

export function SplitEditor({ control, people, submitError, disabled }: SplitEditorProps) {
  const values = useWatch({ control }) as ExpenseFormValues;
  const preview = previewSplit(
    values,
    people.map((person) => person.id),
  );
  const type = values.splitType;

  return (
    <View style={styles.editor}>
      <AppText variant="label">Como dividir</AppText>
      <Controller
        control={control}
        name="splitType"
        render={({ field }) => (
          <Segmented
            label="Como dividir"
            options={splitTypeSchema.options.map((value) => ({
              value,
              label: SPLIT_LABELS[value],
            }))}
            value={field.value}
            onChange={field.onChange}
            disabled={disabled}
          />
        )}
      />
      <AppText variant="caption">{HINTS[type]}</AppText>

      {people.map((person) => {
        const amount = preview.amounts.get(person.id);
        return (
          <View key={person.id} style={styles.row}>
            <Controller
              control={control}
              name={`participants.${person.id}.selected`}
              render={({ field }) => (
                <CheckRow
                  label={person.label}
                  detail={
                    amount !== undefined && type !== 'EXACT' ? formatCents(amount) : undefined
                  }
                  adornment={<Avatar id={person.id} name={person.name} size="sm" />}
                  checked={field.value}
                  onToggle={() => field.onChange(!field.value)}
                  disabled={disabled}
                />
              )}
            />
            {values.participants[person.id]?.selected && type !== 'EQUAL' && (
              <ShareInput control={control} type={type} person={person} disabled={disabled} />
            )}
          </View>
        );
      })}

      {preview.problem && !disabled && (
        <AppText
          variant="label"
          color={submitError ? 'negative' : 'warning'}
          accessibilityRole={submitError ? 'alert' : undefined}
          accessibilityLiveRegion="polite"
        >
          {preview.problem}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  editor: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: { width: 116, textAlign: 'right' },
  short: { width: 80, textAlign: 'right' },
  suffixed: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
