import type { Group } from '@racha/shared';
import { useState } from 'react';
import { Link, Outlet, useParams } from 'react-router';
import { Alert, LoadError } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { PageSpinner } from '../../components/ui/spinner';
import { RequestError } from '../../lib/api/errors';
import { updateGroup, useGroupMutation, useGroupQuery } from './api';
import type { GroupContext } from './use-group';
import { GroupForm } from './group-form';

function EditGroup({ group, onClose }: { group: Group; onClose: () => void }) {
  const update = useGroupMutation((input: { name: string; description: string | null }) =>
    updateGroup(group.id, input),
  );

  return (
    <Dialog title="Editar grupo" onClose={onClose}>
      <GroupForm
        initial={{ name: group.name, description: group.description ?? '' }}
        submitLabel="Salvar"
        onSubmit={async ({ name, description }) => {
          await update.mutateAsync({ name, description: description || null });
          onClose();
        }}
      />
    </Dialog>
  );
}

/** Cabeçalho do grupo. As páginas internas recebem o grupo já carregado. */
export function GroupLayout() {
  const { groupId = '' } = useParams();
  const query = useGroupQuery(groupId);
  const [editing, setEditing] = useState(false);

  if (query.isPending) return <PageSpinner />;

  if (query.isError) {
    if (query.error instanceof RequestError && query.error.status === 404) {
      return (
        <Alert tone="info">
          <p>Grupo não encontrado, ou você não faz mais parte dele.</p>
          <Link to="/" className="font-medium underline">
            Ver meus grupos
          </Link>
        </Alert>
      );
    }
    return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  }

  const group = query.data;

  return (
    <>
      <div>
        <Link to="/" className="text-sm text-brand-700 underline dark:text-brand-400">
          Meus grupos
        </Link>
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-2xl font-semibold break-words">{group.name}</h1>
          {group.role === 'ADMIN' && (
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
              Editar
            </Button>
          )}
        </div>
        {group.description && (
          <p className="text-slate-600 dark:text-slate-400">{group.description}</p>
        )}
      </div>

      <Outlet context={{ group } satisfies GroupContext} />

      {editing && <EditGroup group={group} onClose={() => setEditing(false)} />}
    </>
  );
}
