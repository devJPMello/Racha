import type { ComponentRef, Ref } from 'react';
import { StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import { AppText } from './text';
import { radius, spacing, TOUCH_TARGET, useTheme } from './theme';

/** O que um `ref` de campo de texto recebe, para poder focá-lo. */
export type TextInputHandle = ComponentRef<typeof TextInput>;

interface TextFieldProps extends Omit<TextInputProps, 'ref'> {
  label: string;
  error?: string;
  ref?: Ref<TextInputHandle>;
}

export function TextField({ label, error, style, ...props }: TextFieldProps) {
  const theme = useTheme();

  return (
    <View style={styles.field}>
      <AppText variant="caption">{label}</AppText>
      <TextInput
        // O leitor de tela fala o rótulo, e também o problema quando houver.
        accessibilityLabel={label}
        accessibilityHint={error}
        placeholderTextColor={theme.muted}
        style={[
          styles.input,
          {
            color: theme.text,
            backgroundColor: theme.surface,
            borderColor: error ? theme.danger : theme.border,
          },
          style,
        ]}
        {...props}
      />
      {error && (
        <AppText variant="caption" color="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  input: {
    minHeight: TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: radius,
    paddingHorizontal: spacing.md,
    fontSize: 16,
  },
});
