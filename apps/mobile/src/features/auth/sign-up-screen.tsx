import { zodResolver } from '@hookform/resolvers/zod';
import { errorMessage, type RegisterInput, registerSchema, RequestError } from '@racha/shared';
import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { session } from '../../lib/api/session';
import { showRequestError } from '../../lib/form-errors';
import { Button } from '../../ui/button';
import { Notice } from '../../ui/feedback';
import { TextField, type TextInputHandle } from '../../ui/text-field';
import { AuthFrame } from './auth-frame';

export function SignUpScreen() {
  const router = useRouter();
  const email = useRef<TextInputHandle>(null);
  const password = useRef<TextInputHandle>(null);
  const { control, handleSubmit, formState, setError } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const submit = handleSubmit(async (values: RegisterInput) => {
    try {
      await session.register(values);
    } catch (error) {
      if (error instanceof RequestError && error.code === 'EMAIL_IN_USE') {
        setError('email', { message: errorMessage(error) });
      } else {
        showRequestError(error, setError, {
          name: 'name',
          email: 'email',
          password: 'password',
        });
      }
    }
  });

  return (
    <AuthFrame title="Criar conta">
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <TextField
            label="Nome"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoCapitalize="words"
            autoComplete="name"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => email.current?.focus()}
          />
        )}
      />
      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <TextField
            ref={email}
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
            hint="Pelo menos 8 caracteres"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            autoCapitalize="none"
            autoComplete="new-password"
            secureTextEntry
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
          />
        )}
      />

      {formState.errors.root?.message && <Notice message={formState.errors.root.message} />}
      <Button title="Criar conta" busy={formState.isSubmitting} onPress={() => void submit()} />
      <Button
        title="Já tenho conta"
        variant="ghost"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/sign-in'))}
      />
    </AuthFrame>
  );
}
