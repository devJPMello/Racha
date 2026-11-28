import { zodResolver } from '@hookform/resolvers/zod';
import { errorMessage, type LoginInput, loginSchema } from '@racha/shared';
import { useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { session } from '../../lib/api/session';
import { Button } from '../../ui/button';
import { ErrorNotice } from '../../ui/feedback';
import { FormScreen } from '../../ui/screen';
import { AppText } from '../../ui/text';
import { TextField, type TextInputHandle } from '../../ui/text-field';
import { spacing } from '../../ui/theme';

export function SignInScreen() {
  const insets = useSafeAreaInsets();
  const password = useRef<TextInputHandle>(null);
  const { control, handleSubmit, formState, setError } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const submit = handleSubmit(async (values: LoginInput) => {
    try {
      await session.signIn(values);
    } catch (error) {
      setError('root', { message: errorMessage(error) });
    }
  });

  return (
    <FormScreen>
      <View style={[styles.header, { paddingTop: insets.top + spacing.xl }]}>
        <AppText variant="title">Racha</AppText>
        <AppText variant="caption">Contas divididas, sem planilha.</AppText>
      </View>

      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <TextField
            label="E-mail"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            keyboardType="email-address"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => password.current?.focus()}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <TextField
            ref={password}
            label="Senha"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoCapitalize="none"
            autoComplete="current-password"
            secureTextEntry
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
          />
        )}
      />

      {formState.errors.root?.message && <ErrorNotice message={formState.errors.root.message} />}
      <Button title="Entrar" busy={formState.isSubmitting} onPress={() => void submit()} />
      <AppText variant="caption" style={styles.hint}>
        Ainda não tem conta? Crie pela versão web.
      </AppText>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.xs },
  hint: { textAlign: 'center' },
});
