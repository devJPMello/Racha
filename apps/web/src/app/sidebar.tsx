import { LayoutGrid, LogOut } from 'lucide-react';
import { Link, NavLink, useMatch } from 'react-router';
import { Avatar } from '../components/ui/avatar';
import { Button } from '../components/ui/button';
import { GroupBadge } from '../components/ui/group-badge';
import { Logo } from '../components/ui/logo';
import { useCurrentUser } from '../features/auth/use-session';
import { useGroupQuery, useGroups } from '../features/groups/api';
import { GROUP_SECTIONS } from '../features/groups/sections';
import { cx } from '../lib/cx';

const itemClasses = (active: boolean) =>
  cx(
    'flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors',
    active ? 'bg-primary text-on-primary' : 'text-muted hover:bg-surface-muted hover:text-ink',
  );

/** Um grupo da lista. O aberto mostra as suas telas logo abaixo. */
function GroupItem({ id, name, open }: { id: string; name: string; open: boolean }) {
  return (
    <li>
      <Link
        to={`/grupos/${id}`}
        className={cx(
          'flex min-h-11 items-center gap-3 rounded-xl px-2 text-sm font-bold transition-colors hover:bg-surface-muted',
          open && 'bg-surface-muted',
        )}
      >
        <GroupBadge id={id} name={name} size="sm" />
        <span className="min-w-0 truncate">{name}</span>
      </Link>
      {open && (
        <nav aria-label="Seções do grupo" className="mt-1 mb-2 ml-6 border-l border-line pl-3">
          {GROUP_SECTIONS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={label}
              to={`/grupos/${id}${to && `/${to}`}`}
              // A primeira tela só fica marcada no endereço exato do grupo.
              end={to === ''}
              className={({ isActive }) => itemClasses(isActive)}
            >
              <Icon size={18} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
      )}
    </li>
  );
}

/** O grupo aberto que não veio na primeira página da lista: o nome é buscado à parte. */
function UnlistedGroup({ id }: { id: string }) {
  const { data } = useGroupQuery(id);
  return data ? <GroupItem id={id} name={data.name} open /> : null;
}

function GroupList() {
  const groups = useGroups();
  const activeId = useMatch('/grupos/:groupId/*')?.params.groupId;
  const unlisted = activeId && groups.items && !groups.items.some(({ id }) => id === activeId);

  return (
    <>
      <ul className="space-y-1" aria-label="Grupos">
        {unlisted && <UnlistedGroup id={activeId} />}
        {groups.items?.map(({ id, name }) => (
          <GroupItem key={id} id={id} name={name} open={id === activeId} />
        ))}
      </ul>
      {groups.hasNextPage && (
        <Link to="/" className="block px-3 py-2 text-sm font-semibold text-primary">
          Ver todos os grupos
        </Link>
      )}
    </>
  );
}

/** Navegação das telas largas: os grupos à mão e a conta no rodapé. */
export function Sidebar({ onSignOut }: { onSignOut: () => void }) {
  const user = useCurrentUser();

  return (
    <aside className="fixed inset-y-0 left-0 z-20 flex w-64 flex-col border-r border-line bg-surface">
      <Link to="/" className="flex items-center gap-2 px-5 py-5 text-xl font-extrabold">
        <Logo />
        Racha
      </Link>
      <div className="flex-1 space-y-3 overflow-y-auto px-3 pb-3">
        <NavLink to="/" end className={({ isActive }) => itemClasses(isActive)}>
          <LayoutGrid size={18} aria-hidden />
          Meus grupos
        </NavLink>
        <GroupList />
      </div>
      <nav aria-label="Conta" className="flex items-center gap-1 border-t border-line p-3">
        <NavLink
          to="/perfil"
          title="Meu perfil"
          className={({ isActive }) =>
            cx(
              'flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 hover:bg-surface-muted',
              isActive && 'bg-surface-muted',
            )
          }
        >
          {user && <Avatar id={user.id} name={user.name} size="sm" />}
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold">{user?.name}</span>
            <span className="block text-xs text-muted">Meu perfil</span>
          </span>
        </NavLink>
        <Button variant="ghost" size="sm" className="size-9 shrink-0 !px-0" onClick={onSignOut}>
          <LogOut size={19} aria-hidden />
          <span className="sr-only">Sair da conta</span>
        </Button>
      </nav>
    </aside>
  );
}
