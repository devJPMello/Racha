import { activeMembers, formatCents, type Group } from '@racha/shared';
import { ChevronLeft, Pencil } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router';
import { Alert, LoadError } from '../../components/ui/alert';
import { AvatarStack } from '../../components/ui/avatar';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { PageSpinner } from '../../components/ui/spinner';
import { RequestError } from '../../lib/api/errors';
import { cx } from '../../lib/cx';
import { useHasSidebar } from '../../lib/use-media-query';
import { useBalances } from '../balances/api';
import { updateGroup, useGroupMutation, useGroupQuery } from './api';
import type { GroupContext } from './use-group';
import { GroupForm } from './group-form';
import { GROUP_SECTIONS } from './sections';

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

/** Quanto quem está usando deve ou tem a receber, visível em todas as abas. */
function MyBalance({ group }: { group: Group }) {
  const balances = useBalances(group.id);
  const mine = balances.data?.members.find((member) => member.memberId === group.myMemberId);
  if (!mine) {
    return <p className="h-14 animate-pulse rounded-2xl bg-white/10" aria-hidden />;
  }
  const cents = mine.balanceCents;
  const label = cents === 0 ? 'Você está em dia' : cents < 0 ? 'Você deve' : 'Você recebe';

  return (
    <p className="rounded-2xl bg-white/12 px-4 py-3">
      <span className="block text-sm text-on-hero-muted">{label} </span>
      <span className="block text-3xl font-extrabold tracking-tight tabular-nums">
        {formatCents(Math.abs(cents))}
      </span>
    </p>
  );
}

/** No celular, uma barra na base da tela, ao alcance do polegar; no tablet, no topo. */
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
      className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-surface/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:static sm:gap-1 sm:rounded-full sm:border sm:p-1"
    >
      {GROUP_SECTIONS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={label}
          to={to}
          // A primeira aba só fica marcada no endereço exato do grupo.
          end={to === ''}
          className={({ isActive }) =>
            cx(
              'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors sm:min-h-10 sm:flex-row sm:gap-2 sm:rounded-full sm:text-sm',
              isActive
                ? 'text-primary sm:bg-primary sm:text-on-primary'
                : 'text-muted hover:text-ink sm:hover:bg-surface-muted',
            )
          }
        >
          <Icon size={19} aria-hidden />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

function GroupHeader({ group, onEdit }: { group: Group; onEdit: () => void }) {
  // Com a barra lateral, a volta aos grupos já está nela, e o cabeçalho cabe em uma linha.
  const wide = useHasSidebar();
  const title = (
    <div className="min-w-0">
      <h1 className="text-2xl font-extrabold break-words sm:text-3xl">{group.name}</h1>
      {group.description && <p className="text-on-hero-muted">{group.description}</p>}
    </div>
  );
  const people = <AvatarStack people={activeMembers(group)} />;
  const edit = group.role === 'ADMIN' && (
    <Button variant="hero" size="sm" onClick={onEdit}>
      <Pencil size={15} aria-hidden />
      Editar
    </Button>
  );
  const frame = 'bg-hero rounded-3xl text-on-hero shadow-card';

  if (wide) {
    return (
      <header className={cx(frame, 'flex items-center justify-between gap-6 p-6')}>
        <div className="min-w-0 space-y-3">
          {title}
          {people}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-3">
          {edit}
          <div className="min-w-72">
            <MyBalance group={group} />
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className={cx(frame, 'space-y-4 p-5 sm:p-6')}>
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/"
          className="-ml-1 flex items-center gap-1 text-sm font-semibold text-on-hero-muted hover:text-on-hero focus-visible:outline-white"
        >
          <ChevronLeft size={18} aria-hidden />
          Meus grupos
        </Link>
        {edit}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        {title}
        {people}
      </div>
      <MyBalance group={group} />
    </header>
  );
}

/** Cabeçalho do grupo. As páginas internas recebem o grupo já carregado. */
export function GroupLayout() {
  const { groupId = '' } = useParams();
  const query = useGroupQuery(groupId);
  const [editing, setEditing] = useState(false);
  const hasSidebar = useHasSidebar();

  // Perdeu o acesso: o que estiver em cache não deve continuar na tela.
  if (query.error instanceof RequestError && query.error.status === 404) {
    return (
      <Alert tone="info">
        <p>Grupo não encontrado, ou você não faz mais parte dele.</p>
        <Link to="/" className="font-semibold underline">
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
    // Espaço para a barra de abas e o botão que ficam fixos na base do celular.
    <div className="space-y-5 pb-36 sm:pb-0">
      <GroupHeader group={group} onEdit={() => setEditing(true)} />

      {!hasSidebar && <Tabs />}
      <Outlet context={{ group } satisfies GroupContext} />

      {editing && <EditGroup group={group} onClose={() => setEditing(false)} />}
    </div>
  );
}
