import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { BalanceText } from '../../components/balance-text';
import { LoadError } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { cardClasses, EmptyState, LoadMore } from '../../components/ui/card';
import { Dialog } from '../../components/ui/dialog';
import { PageSpinner } from '../../components/ui/spinner';
import { cx } from '../../lib/cx';
import { createGroup, useGroupMutation, useGroups } from './api';
import { GroupForm } from './group-form';

export function GroupsPage() {
  const groups = useGroups();
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  const create = useGroupMutation(createGroup);

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Meus grupos</h1>
        <Button onClick={() => setCreating(true)}>Novo grupo</Button>
      </div>

      {groups.isPending && <PageSpinner />}
      {groups.isError && <LoadError error={groups.error} onRetry={() => void groups.refetch()} />}
      {groups.items?.length === 0 && (
        <EmptyState>
          Você ainda não participa de nenhum grupo. Crie um ou peça um link de convite.
        </EmptyState>
      )}

      <ul className="space-y-3">
        {groups.items?.map((group) => (
          <li key={group.id}>
            <Link
              to={`/grupos/${group.id}`}
              className={cx(cardClasses, 'block p-4 hover:border-brand-500')}
            >
              <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="text-lg font-medium">{group.name}</span>
                <BalanceText cents={group.myBalanceCents} mine className="text-sm" />
              </span>
              <span className="block text-sm text-slate-600 dark:text-slate-400">
                {group.memberCount === 1 ? '1 pessoa' : `${group.memberCount} pessoas`}
                {group.description && ` · ${group.description}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <LoadMore {...groups} />

      {creating && (
        <Dialog title="Novo grupo" onClose={() => setCreating(false)}>
          <GroupForm
            submitLabel="Criar grupo"
            onSubmit={async ({ name, description }) => {
              const group = await create.mutateAsync({
                name,
                description: description || undefined,
              });
              await navigate(`/grupos/${group.id}`);
            }}
          />
        </Dialog>
      )}
    </>
  );
}
