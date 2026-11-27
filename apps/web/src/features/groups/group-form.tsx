import { zodResolver } from '@hookform/resolvers/zod';
import { createGroupSchema } from '@racha/shared';
import { useForm } from 'react-hook-form';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { TextField } from '../../components/ui/field';
import { showRequestError } from '../../lib/form-errors';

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
  const form = useForm({
    resolver: zodResolver(createGroupSchema.required()),
    defaultValues: initial,
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit(values);
    } catch (error) {
      showRequestError(error, form.setError, { name: 'name', description: 'description' });
    }
  });

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
      {errors.root && <Alert>{errors.root.message}</Alert>}
      <TextField
        label="Nome do grupo"
        placeholder="Viagem, Apê, Churrasco..."
        error={errors.name?.message}
        {...form.register('name')}
      />
      <TextField
        label="Descrição (opcional)"
        error={errors.description?.message}
        {...form.register('description')}
      />
      <Button type="submit" loading={isSubmitting} className="w-full">
        {submitLabel}
      </Button>
    </form>
  );
}
