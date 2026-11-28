import { zodResolver } from '@hookform/resolvers/zod';
import {
  MAX_PIX_CITY_LENGTH,
  PIX_KEY_LABELS,
  type PixKeyType,
  pixKeyTypeSchema,
  profileFormSchema,
  type ProfileFormValues,
  queryKeys,
  toProfileUpdate,
  type User,
  valuesFromUser,
} from '@racha/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { type KeyboardTypeOptions, StyleSheet, View } from 'react-native';
import { api } from '../../lib/api/client';
import { session } from '../../lib/api/session';
import { showRequestError } from '../../lib/form-errors';
import { Avatar } from '../../ui/avatar';
import { Button } from '../../ui/button';
import { Chips } from '../../ui/choice';
import { Notice } from '../../ui/feedback';
import { Hero } from '../../ui/hero';
import { FormScreen } from '../../ui/screen';
import { AppText } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { spacing } from '../../ui/theme';
import { SignOutButton } from '../auth/sign-out-button';
import { useCurrentUser } from '../auth/use-session';

const KEY_FIELDS: Record<PixKeyType, { example: string; keyboard: KeyboardTypeOptions }> = {
  CPF: { example: '000.000.000-00', keyboard: 'numbers-and-punctuation' },
  CNPJ: { example: '00.000.000/0000-00', keyboard: 'default' },
  EMAIL: { example: 'voce@exemplo.com', keyboard: 'email-address' },
  PHONE: { example: '(63) 99999-0000', keyboard: 'phone-pad' },
  RANDOM: { example: '00000000-0000-0000-0000-000000000000', keyboard: 'default' },
};

const KEY_OPTIONS: { value: ProfileFormValues['pixType']; label: string }[] = [
  { value: '', label: 'Sem chave' },
  ...pixKeyTypeSchema.options.map((value) => ({ value, label: PIX_KEY_LABELS[value] })),
];

function ProfileForm({ user }: { user: User }) {
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);
  const { control, handleSubmit, formState, setError, reset } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: valuesFromUser(user),
  });
  const { errors, isSubmitting, isDirty } = formState;
  const type = useWatch({ control, name: 'pixType' });

  const submit = handleSubmit(async (values) => {
    setSaved(false);
    try {
      const updated = await api<User>('/users/me', {
        method: 'PATCH',
        body: toProfileUpdate(values),
      });
      session.setUser(updated);
      // Mostra a chave como o Pix a registra.
      reset(valuesFromUser(updated));
      setSaved(true);
      // Os grupos exibem o nome e se a pessoa tem chave.
      await queryClient.invalidateQueries({ queryKey: queryKeys.groups });
    } catch (error) {
      showRequestError(error, setError, {
        name: 'name',
        'pix.key': 'pixKey',
        'pix.city': 'pixCity',
      });
    }
  });

  return (
    <>
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <TextField
            label="Nome"
            autoCapitalize="words"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={errors.name?.message}
          />
        )}
      />

      <View style={styles.pix}>
        <AppText variant="heading">Chave Pix</AppText>
        <AppText variant="caption">
          Opcional. Com ela, quem te deve recebe o QR Code pronto. A chave só aparece para quem vai
          te pagar e para os admins dos seus grupos.
        </AppText>
        <Controller
          control={control}
          name="pixType"
          render={({ field }) => (
            <Chips
              label="Tipo de chave"
              options={KEY_OPTIONS}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        {type !== '' && (
          <>
            <Controller
              control={control}
              name="pixKey"
              render={({ field }) => (
                <TextField
                  label="Chave"
                  placeholder={KEY_FIELDS[type].example}
                  keyboardType={KEY_FIELDS[type].keyboard}
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.pixKey?.message}
                />
              )}
            />
            <Controller
              control={control}
              name="pixCity"
              render={({ field }) => (
                <TextField
                  label="Cidade (opcional)"
                  hint="Vai dentro do código Pix."
                  maxLength={MAX_PIX_CITY_LENGTH}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  error={errors.pixCity?.message}
                />
              )}
            />
          </>
        )}
      </View>

      {errors.root?.message && <Notice message={errors.root.message} />}
      {saved && !isDirty && <Notice tone="success" message="Perfil salvo." />}
      <Button title="Salvar" busy={isSubmitting} onPress={() => void submit()} />
    </>
  );
}

export function ProfileScreen() {
  const user = useCurrentUser();
  if (!user) return null;

  return (
    <FormScreen>
      <Hero style={styles.header}>
        <Avatar id={user.id} name={user.name} size="lg" ring="#ffffff" />
        <AppText variant="heading" color="onHero">
          {user.name}
        </AppText>
        <AppText variant="caption" color="onHeroMuted">
          {user.email}
        </AppText>
      </Hero>
      <ProfileForm user={user} />
      <SignOutButton />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: spacing.xs },
  pix: { gap: spacing.md },
});
