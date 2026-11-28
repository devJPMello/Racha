import { avatarColor, initials } from '@racha/shared';
import { ChevronRight, Plus, UsersRound } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { BalanceText } from '../../components/balance-text';
import { LoadError } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { EmptyState, linkCardClasses, LoadMore } from '../../components/ui/card';
import { Dialog } from '../../components/ui/dialog';
import { PageSpinner } from '../../components/ui/spinner';
import { cx } from '../../lib/cx';
import { useCurrentUser } from '../auth/use-session';
import { createGroup, useGroupMutation, useGroups } from './api';
import { GroupForm } from './group-form';

export function GroupsPage() {
  const user = useCurrentUser();
  const groups = useGroups();
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  const create = useGroupMutation(createGroup);

  return (
    <>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {user && <p className="truncate text-muted">Olá, {user.name.split(' ')[0]} 👋</p>}
          <h1 className="text-2xl font-bold">Meus grupos</h1>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus size={18} aria-hidden />
          Novo grupo
        </Button>
      </div>

      {groups.isPending && <PageSpinner />}
      {groups.isError && <LoadError error={groups.error} onRetry={() => void groups.refetch()} />}
      {groups.items?.length === 0 && (
        <EmptyState icon={UsersRound}>
          Você ainda não participa de nenhum grupo. Crie um ou peça um link de convite.
        </EmptyState>
      )}

      <ul className="space-y-3">
        {groups.items?.map((group) => (
          <li key={group.id}>
            <Link
              to={`/grupos/${group.id}`}
              className={cx(linkCardClasses, 'flex items-center gap-4 p-4')}
            >
              <span
                aria-hidden
                className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl text-lg font-bold text-white"
                style={{ backgroundColor: avatarColor(group.id) }}
              >
                {initials(group.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-bold break-words">{group.name}</span>
                <span className="block truncate text-sm text-muted">
                  {group.memberCount === 1 ? '1 pessoa' : `${group.memberCount} pessoas`}
                  {group.description && ` · ${group.description}`}
                </span>
                <BalanceText cents={group.myBalanceCents} mine className="block text-sm" />
              </span>
              <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden />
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
