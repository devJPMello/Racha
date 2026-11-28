import { useRouter } from 'expo-router';
import { FormScreen } from '../../ui/screen';
import { createGroup, useGroupMutation } from './api';
import { GroupForm } from './group-form';

export function NewGroupScreen() {
  const router = useRouter();
  const create = useGroupMutation(createGroup);

  return (
    <FormScreen>
      <GroupForm
        submitLabel="Criar grupo"
        onSubmit={async ({ name, description }) => {
          const group = await create.mutateAsync({ name, description: description || undefined });
          router.replace({ pathname: '/groups/[groupId]', params: { groupId: group.id } });
        }}
      />
    </FormScreen>
  );
}
