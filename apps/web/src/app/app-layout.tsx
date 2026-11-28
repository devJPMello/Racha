import { useState } from 'react';
import { Outlet, ScrollRestoration } from 'react-router';
import { Alert } from '../components/ui/alert';
import { errorMessage } from '../lib/api/errors';
import { session } from '../lib/api/session';
import { cx } from '../lib/cx';
import { useHasSidebar } from '../lib/use-media-query';
import { Sidebar } from './sidebar';
import { TopBar } from './top-bar';

/** Moldura das telas logadas: barra lateral em telas largas, cabeçalho nas demais. */
export function AppLayout() {
  const hasSidebar = useHasSidebar();
  const [error, setError] = useState<string | null>(null);

  const signOut = () => {
    setError(null);
    session.signOut().catch((cause: unknown) => setError(errorMessage(cause)));
  };

  return (
    <>
      {hasSidebar ? <Sidebar onSignOut={signOut} /> : <TopBar onSignOut={signOut} />}
      <div className={cx(hasSidebar && 'pl-64')}>
        <main className="mx-auto max-w-3xl space-y-5 px-4 py-5 pb-10 lg:max-w-7xl lg:px-8 lg:py-8">
          {error && <Alert>{error}</Alert>}
          <Outlet />
        </main>
      </div>
      {/* Cada página nova começa no topo; "voltar" retorna ao ponto onde estava. */}
      <ScrollRestoration />
    </>
  );
}
