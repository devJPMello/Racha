import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { Link, Outlet, ScrollRestoration } from 'react-router';
import { Alert } from '../components/ui/alert';
import { Avatar } from '../components/ui/avatar';
import { Button } from '../components/ui/button';
import { Logo } from '../components/ui/logo';
import { useCurrentUser } from '../features/auth/use-session';
import { errorMessage } from '../lib/api/errors';
import { session } from '../lib/api/session';

/** Moldura das telas logadas. */
export function AppLayout() {
  const user = useCurrentUser();
  const [error, setError] = useState<string | null>(null);

  const signOut = () => {
    setError(null);
    session.signOut().catch((cause: unknown) => setError(errorMessage(cause)));
  };

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-line bg-surface/85 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2.5">
          <Link to="/" className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
            <Logo />
            Racha
          </Link>
          <nav className="flex items-center gap-1" aria-label="Conta">
            <Link
              to="/perfil"
              title="Meu perfil"
              className="flex items-center gap-2 rounded-full p-1 hover:bg-surface-muted sm:pr-4"
            >
              {user && <Avatar id={user.id} name={user.name} size="sm" />}
              <span className="sr-only max-w-48 truncate text-sm font-semibold sm:not-sr-only">
                {user?.name}
              </span>
            </Link>
            <Button variant="ghost" size="sm" className="size-9 !px-0" onClick={signOut}>
              <LogOut size={19} aria-hidden />
              <span className="sr-only">Sair da conta</span>
            </Button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-5 pb-10">
        {error && <Alert>{error}</Alert>}
        <Outlet />
      </main>
      {/* Cada página nova começa no topo; "voltar" retorna ao ponto onde estava. */}
      <ScrollRestoration />
    </>
  );
}
