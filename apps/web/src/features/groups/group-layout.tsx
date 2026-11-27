import type { Group } from '@racha/shared';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router';
import { Alert, LoadError } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { PageSpinner } from '../../components/ui/spinner';
import { RequestError } from '../../lib/api/errors';
import { cx } from '../../lib/cx';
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

const TABS = [
  { to: '', label: 'Despesas' },
  { to: 'saldos', label: 'Saldos' },
  { to: 'resumo', label: 'Resumo' },
  { to: 'atividade', label: 'Atividade' },
  { to: 'membros', label: 'Membros' },
];

function Tabs() {
  const nav = useRef<HTMLElement>(null);
  const { pathname } = useLocation();

  // Em telas muito estreitas a barra rola: a aba aberta precisa estar visível.
  useEffect(() => {
    const current = nav.current?.querySelector('[aria-current="page"]');
    current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [pathname]);

  return (
    <nav
      ref={nav}
      aria-label="Seções do grupo"
      // A barra de rolagem cobriria o marcador da aba aberta.
      className="flex [scrollbar-width:none] overflow-x-auto border-b border-slate-200 dark:border-slate-800"
    >
      {TABS.map((tab) => (
        <NavLink
          key={tab.label}
          to={tab.to}
          // A primeira aba só fica marcada no endereço exato do grupo.
          end={tab.to === ''}
          className={({ isActive }) =>
            cx(
              // As cinco cabem lado a lado a partir de 375px de largura.
              'flex min-h-11 shrink-0 grow items-center justify-center border-b-2 px-1.5 text-[13px] font-medium sm:grow-0 sm:px-4 sm:text-base',
              isActive
                ? 'border-brand-600 text-brand-700 dark:text-brand-400'
                : 'border-transparent text-slate-600 dark:text-slate-400',
            )
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}

/** Cabeçalho do grupo. As páginas internas recebem o grupo já carregado. */
export function GroupLayout() {
  const { groupId = '' } = useParams();
  const query = useGroupQuery(groupId);
  const [editing, setEditing] = useState(false);

  // Perdeu o acesso: o que estiver em cache não deve continuar na tela.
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
  if (query.isPending) return <PageSpinner />;
  // Uma falha ao atualizar não derruba a tela que já carregou.
  if (!query.data) {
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

      <Tabs />
      <Outlet context={{ group } satisfies GroupContext} />

      {editing && <EditGroup group={group} onClose={() => setEditing(false)} />}
    </>
  );
}
