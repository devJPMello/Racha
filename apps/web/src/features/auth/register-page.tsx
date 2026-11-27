import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema } from '@racha/shared';
import { useForm } from 'react-hook-form';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';
import { RequestError } from '../../lib/api/errors';
import { showRequestError } from '../../lib/form-errors';
import { register as createAccount } from './api';
import { AuthCard } from './auth-card';

export function RegisterPage() {
  const form = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await createAccount(values);
    } catch (error) {
      if (error instanceof RequestError && error.code === 'EMAIL_IN_USE') {
        form.setError('email', { message: error.message });
      } else {
        showRequestError(error, form.setError, {
          name: 'name',
          email: 'email',
          password: 'password',
        });
      }
    }
  });

  return (
    <AuthCard
      title="Criar conta"
      alternative={{ question: 'Já tem conta?', label: 'Entrar', path: '/entrar' }}
    >
      <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
        {errors.root && <Alert>{errors.root.message}</Alert>}
        <TextField
          label="Nome"
          autoComplete="name"
          error={errors.name?.message}
          {...form.register('name')}
        />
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
          autoComplete="new-password"
          hint="Pelo menos 8 caracteres"
          error={errors.password?.message}
          {...form.register('password')}
        />
        <Button type="submit" loading={isSubmitting} className="w-full">
          Criar conta
        </Button>
      </form>
    </AuthCard>
  );
}
