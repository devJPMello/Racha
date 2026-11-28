import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from './text';
import { radius, spacing, TOUCH_TARGET, useTheme } from './theme';

interface ChipsProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Escolha de uma opção entre poucas, todas à vista. */
export function Chips<T extends string>({ label, options, value, onChange }: ChipsProps<T>) {
  const theme = useTheme();

  return (
    <View style={styles.group}>
      <AppText variant="caption">{label}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.chips}>
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked }}
              onPress={() => onChange(option.value)}
              style={[
                styles.chip,
                {
                  backgroundColor: checked ? theme.primary : theme.surface,
                  borderColor: checked ? theme.primary : theme.border,
                },
              ]}
            >
              <AppText variant="caption" color={checked ? 'onPrimary' : 'text'}>
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

interface CheckRowProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
  /** Texto à direita, como o valor que cabe à pessoa. */
  detail?: string;
}

export function CheckRow({ label, checked, onToggle, detail }: CheckRowProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      accessibilityState={{ checked }}
      onPress={onToggle}
      style={styles.row}
    >
      <View
        style={[
          styles.box,
          {
            borderColor: checked ? theme.primary : theme.muted,
            backgroundColor: checked ? theme.primary : 'transparent',
          },
        ]}
      >
        {checked && (
          <AppText color="onPrimary" style={styles.mark}>
            ✓
          </AppText>
        )}
      </View>
      <AppText style={styles.name}>{label}</AppText>
      {detail && <AppText color="muted">{detail}</AppText>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: TOUCH_TARGET / 2,
    paddingHorizontal: spacing.lg,
  },
  row: { minHeight: TOUCH_TARGET, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  box: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderRadius: radius / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: { fontSize: 14, lineHeight: 18, fontWeight: '700' },
  name: { flex: 1 },
});
