import { Check } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from './text';
import { radius, spacing, TOUCH_TARGET, useTheme } from './theme';

interface Option<T extends string> {
  value: T;
  label: string;
  /** Enfeite antes do nome, como um avatar. */
  adornment?: ReactNode;
}

interface ChipsProps<T extends string> {
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}

/** Escolha de uma opção entre poucas, todas à vista. */
export function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: ChipsProps<T>) {
  const theme = useTheme();

  return (
    <View style={styles.group}>
      <AppText variant="label">{label}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.chips}>
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked, disabled }}
              disabled={disabled}
              onPress={() => onChange(option.value)}
              style={[
                styles.chip,
                option.adornment !== undefined && styles.adorned,
                {
                  backgroundColor: checked ? theme.primary : theme.surface,
                  borderColor: checked ? theme.primary : theme.border,
                },
              ]}
            >
              {option.adornment}
              <AppText variant="label" color={checked ? 'onPrimary' : 'text'}>
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Opções lado a lado em uma barra só, como abas. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: ChipsProps<T>) {
  const theme = useTheme();

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.bar, { backgroundColor: theme.surfaceMuted }]}
    >
      {options.map((option) => {
        const checked = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked, disabled }}
            disabled={disabled}
            onPress={() => onChange(option.value)}
            style={[styles.segment, checked && { backgroundColor: theme.surface, elevation: 1 }]}
          >
            <AppText
              variant="label"
              color={checked ? 'primary' : 'muted'}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

interface CheckRowProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
  /** Texto abaixo do nome, como o valor que cabe à pessoa. */
  detail?: string;
  adornment?: ReactNode;
  disabled?: boolean;
}

export function CheckRow({ label, checked, onToggle, detail, adornment, disabled }: CheckRowProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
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
        {checked && <Check size={15} strokeWidth={3.5} color={theme.onPrimary} />}
      </View>
      {adornment}
      <View style={styles.name}>
        <AppText weight="semibold">{label}</AppText>
        {detail && <AppText variant="caption">{detail}</AppText>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.full,
    paddingHorizontal: spacing.lg,
  },
  adorned: { paddingLeft: spacing.xs + 1 },
  bar: { flexDirection: 'row', borderRadius: radius.md, padding: spacing.xs, gap: spacing.xs },
  segment: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.sm,
    paddingHorizontal: spacing.xs,
  },
  row: {
    minHeight: TOUCH_TARGET + 8,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  box: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { flex: 1 },
});
