import { useRouter } from 'expo-router';
import { FormScreen } from '../../ui/screen';
import { updateGroup, useGroupMutation } from './api';
import { useGroup, WithGroup } from './group-context';
import { GroupForm } from './group-form';

function EditGroup() {
  const router = useRouter();
  const group = useGroup();
  const update = useGroupMutation((input: { name: string; description: string | null }) =>
    updateGroup(group.id, input),
  );

  return (
    <FormScreen>
      <GroupForm
        initial={{ name: group.name, description: group.description ?? '' }}
        submitLabel="Salvar"
        onSubmit={async ({ name, description }) => {
          await update.mutateAsync({ name, description: description || null });
          router.back();
        }}
      />
    </FormScreen>
  );
}

export function EditGroupScreen() {
  return (
    <WithGroup>
      <EditGroup />
    </WithGroup>
  );
}
