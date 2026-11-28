import { type ComponentRef, type Ref, useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import { AppText } from './text';
import { fonts, radius, spacing, TOUCH_TARGET, useTheme } from './theme';

/** O que um `ref` de campo de texto recebe, para poder focá-lo. */
export type TextInputHandle = ComponentRef<typeof TextInput>;

interface TextFieldProps extends Omit<TextInputProps, 'ref'> {
  label: string;
  error?: string;
  hint?: string;
  /** Esconde o rótulo na tela, mantendo-o para o leitor de tela. */
  hideLabel?: boolean;
  ref?: Ref<TextInputHandle>;
}

export function TextField({
  label,
  error,
  hint,
  hideLabel,
  style,
  onFocus,
  onBlur,
  ...props
}: TextFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const border = error ? theme.negative : focused ? theme.primary : theme.border;

  return (
    <View style={styles.field}>
      {!hideLabel && <AppText variant="label">{label}</AppText>}
      <TextInput
        // O leitor de tela fala o rótulo, e também o problema quando houver.
        accessibilityLabel={label}
        accessibilityHint={error}
        placeholderTextColor={theme.muted}
        selectionColor={theme.primary}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          styles.input,
          { color: theme.text, backgroundColor: theme.surface, borderColor: border },
          style,
        ]}
        {...props}
      />
      {error ? (
        <AppText variant="caption" color="negative" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : (
        hint && <AppText variant="caption">{hint}</AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs + 2 },
  input: {
    minHeight: TOUCH_TARGET + 4,
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    fontSize: 16,
    fontFamily: fonts.medium,
  },
});
