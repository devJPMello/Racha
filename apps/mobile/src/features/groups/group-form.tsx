import { zodResolver } from '@hookform/resolvers/zod';
import { createGroupSchema } from '@racha/shared';
import { Controller, useForm } from 'react-hook-form';
import { showRequestError } from '../../lib/form-errors';
import { Button } from '../../ui/button';
import { Notice } from '../../ui/feedback';
import { TextField } from '../../ui/text-field';

interface GroupFormValues {
  name: string;
  description: string;
}

interface GroupFormProps {
  initial?: GroupFormValues;
  submitLabel: string;
  onSubmit: (values: GroupFormValues) => Promise<unknown>;
}

/** Nome e descrição, usados na criação e na edição. */
export function GroupForm({
  initial = { name: '', description: '' },
  submitLabel,
  onSubmit,
}: GroupFormProps) {
  const { control, handleSubmit, formState, setError } = useForm({
    resolver: zodResolver(createGroupSchema.required()),
    defaultValues: initial,
  });

  const submit = handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch (error) {
      showRequestError(error, setError, { name: 'name', description: 'description' });
    }
  });

  return (
    <>
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <TextField
            label="Nome do grupo"
            placeholder="Viagem, Apê, Churrasco…"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            maxLength={80}
            autoFocus
          />
        )}
      />
      <Controller
        control={control}
        name="description"
        render={({ field, fieldState }) => (
          <TextField
            label="Descrição (opcional)"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            maxLength={280}
          />
        )}
      />
      {formState.errors.root?.message && <Notice message={formState.errors.root.message} />}
      <Button title={submitLabel} busy={formState.isSubmitting} onPress={() => void submit()} />
    </>
  );
}
