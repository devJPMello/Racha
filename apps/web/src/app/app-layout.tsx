import { useState } from 'react';
import { Link, Outlet, ScrollRestoration } from 'react-router';
import { Alert } from '../components/ui/alert';
import { Button } from '../components/ui/button';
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
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 px-4 py-2">
          <Link to="/" className="text-xl font-bold text-brand-700 dark:text-brand-400">
            Racha
          </Link>
          <nav className="flex items-center gap-1" aria-label="Conta">
            <Link
              to="/perfil"
              title="Meu perfil"
              className="max-w-32 truncate text-sm font-medium underline sm:max-w-xs"
            >
              {user?.name}
            </Link>
            <Button variant="ghost" size="sm" onClick={signOut}>
              Sair da conta
            </Button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        {error && <Alert>{error}</Alert>}
        <Outlet />
      </main>
      {/* Cada página nova começa no topo; "voltar" retorna ao ponto onde estava. */}
      <ScrollRestoration />
    </>
  );
}
