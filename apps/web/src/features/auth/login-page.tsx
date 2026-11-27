import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema } from '@racha/shared';
import { useForm } from 'react-hook-form';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';
import { showRequestError } from '../../lib/form-errors';
import { login } from './api';
import { AuthCard } from './auth-card';

export function LoginPage() {
  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await login(values);
    } catch (error) {
      showRequestError(error, form.setError);
    }
  });

  return (
    <AuthCard
      title="Entrar"
      alternative={{ question: 'Ainda não tem conta?', label: 'Criar conta', path: '/criar-conta' }}
    >
      <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...form.register('email')}
        />
        <TextField
          label="Senha"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...form.register('password')}
        />
        <Button type="submit" loading={isSubmitting} className="w-full">
          Entrar
        </Button>
      </form>
    </AuthCard>
  );
}
