import { zodResolver } from '@hookform/resolvers/zod';
import { errorMessage, type LoginInput, loginSchema } from '@racha/shared';
import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { session } from '../../lib/api/session';
import { Button } from '../../ui/button';
import { Notice } from '../../ui/feedback';
import { TextField, type TextInputHandle } from '../../ui/text-field';
import { AuthFrame } from './auth-frame';

export function SignInScreen() {
  const router = useRouter();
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
    <AuthFrame title="Entrar">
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

      {formState.errors.root?.message && <Notice message={formState.errors.root.message} />}
      <Button title="Entrar" busy={formState.isSubmitting} onPress={() => void submit()} />
      <Button title="Criar uma conta" variant="ghost" onPress={() => router.push('/sign-up')} />
    </AuthFrame>
  );
}
