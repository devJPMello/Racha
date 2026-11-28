import {
  MAX_PIX_CITY_LENGTH,
  PIX_KEY_LABELS,
  type PixKeyType,
  pixKeyTypeSchema,
  profileFormSchema,
  queryKeys,
  toProfileUpdate,
  type User,
  valuesFromUser,
} from '@racha/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Alert } from '../../components/ui/alert';
import { Avatar } from '../../components/ui/avatar';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { SelectField, TextField } from '../../components/ui/field';
import { api } from '../../lib/api/client';
import { session } from '../../lib/api/session';
import { showRequestError } from '../../lib/form-errors';
import { useCurrentUser } from '../auth/use-session';

const KEY_EXAMPLES: Record<PixKeyType, string> = {
  CPF: '000.000.000-00',
  CNPJ: '00.000.000/0000-00',
  EMAIL: 'voce@exemplo.com',
  PHONE: '(63) 99999-0000',
  RANDOM: '00000000-0000-0000-0000-000000000000',
};

function ProfileForm({ user }: { user: User }) {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);
  const form = useForm({
    resolver: zodResolver(profileFormSchema),
    defaultValues: valuesFromUser(user),
  });
  const { errors, isSubmitting } = form.formState;
  const type = useWatch({ control: form.control, name: 'pixType' });

  const submit = form.handleSubmit(async (values) => {
    setSaved(false);
    try {
      const updated = await api<User>('/users/me', {
        method: 'PATCH',
        body: toProfileUpdate(values),
      });
      session.setUser(updated);
      // Mostra a chave como o Pix a registra.
      form.reset(valuesFromUser(updated));
      setSaved(true);
      // Os grupos exibem o nome e se a pessoa tem chave.
      await queryClient.invalidateQueries({ queryKey: queryKeys.groups });
    } catch (error) {
      showRequestError(error, form.setError, {
        name: 'name',
        'pix.key': 'pixKey',
        'pix.city': 'pixCity',
      });
    }
  });

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
      <TextField
        label="Nome"
        autoComplete="name"
        error={errors.name?.message}
        {...form.register('name')}
      />

      <fieldset className="space-y-4">
        <legend className="mb-1 text-lg font-bold">Chave Pix</legend>
        <p className="text-sm text-muted">
          Opcional. Com ela, quem te deve recebe o QR Code pronto. A chave só aparece para quem vai
          te pagar e para os admins dos seus grupos.
        </p>
        <SelectField label="Tipo de chave" {...form.register('pixType')}>
          <option value="">Sem chave Pix</option>
          {pixKeyTypeSchema.options.map((option) => (
            <option key={option} value={option}>
              {PIX_KEY_LABELS[option]}
            </option>
          ))}
        </SelectField>
        {type !== '' && (
          <>
            <TextField
              label="Chave"
              placeholder={KEY_EXAMPLES[type]}
              autoComplete="off"
              error={errors.pixKey?.message}
              {...form.register('pixKey')}
            />
            <TextField
              label="Cidade (opcional)"
              hint="Vai dentro do código Pix."
              maxLength={MAX_PIX_CITY_LENGTH}
              error={errors.pixCity?.message}
              {...form.register('pixCity')}
            />
          </>
        )}
      </fieldset>

      {errors.root && <Alert>{errors.root.message}</Alert>}
      {saved && !form.formState.isDirty && <Alert tone="success">Perfil salvo.</Alert>}
      <Button type="submit" loading={isSubmitting} className="w-full">
        Salvar
      </Button>
    </form>
  );
}

export function ProfilePage() {
  const user = useCurrentUser();
  if (!user) return null;

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[20rem_minmax(0,42rem)] xl:items-start xl:gap-6">
      <header className="bg-hero flex items-center gap-4 rounded-3xl p-5 text-on-hero shadow-card xl:flex-col xl:py-8 xl:text-center">
        <Avatar id={user.id} name={user.name} size="lg" className="ring-4 ring-white/30" />
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold">Meu perfil</h1>
          <p className="break-all text-on-hero-muted">{user.email}</p>
        </div>
      </header>
      <Card className="!p-5">
        <ProfileForm user={user} />
      </Card>
    </div>
  );
}
