import DateTimePicker from '@react-native-community/datetimepicker';
import { formatDay, today } from '@racha/shared';
import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from './text';
import { radius, spacing, TOUCH_TARGET, useTheme } from './theme';

interface DateFieldProps {
  label: string;
  /** `AAAA-MM-DD`, ou vazio. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
}

/** O dia no calendário local, sem que o fuso o empurre. */
const toDate = (value: string) => {
  const [year, month, day] = value.split('-').map(Number);
  return value ? new Date(year!, month! - 1, day) : new Date();
};

export function DateField({ label, value, onChange, error, disabled }: DateFieldProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const shown = value ? formatDay(value) : 'Escolher';

  return (
    <View style={styles.field}>
      <AppText variant="label">{label}</AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${shown}`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          styles.button,
          { backgroundColor: theme.surface, borderColor: error ? theme.negative : theme.border },
        ]}
      >
        <CalendarDays size={19} color={theme.primary} />
        <AppText weight="medium">{shown}</AppText>
      </Pressable>
      {error && (
        <AppText variant="caption" color="negative">
          {error}
        </AppText>
      )}
      {open && (
        <DateTimePicker
          value={toDate(value)}
          mode="date"
          onValueChange={(_event, date) => {
            setOpen(false);
            onChange(today(date));
          }}
          onDismiss={() => setOpen(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs + 2 },
  button: {
    minHeight: TOUCH_TARGET + 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
  },
});
