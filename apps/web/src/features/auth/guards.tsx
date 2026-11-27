import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router';
import { Button } from '../../components/ui/button';
import { PageSpinner } from '../../components/ui/spinner';
import { session } from '../../lib/api/session';
import { RETURN_PARAM, safeReturnPath, withReturnPath } from './redirect';
import { useSession } from './use-session';

function Offline() {
  return (
    <main className="mx-auto max-w-sm space-y-4 p-8 text-center">
      <h1 className="text-xl font-semibold">Sem conexão com o servidor</h1>
      <p className="text-slate-600 dark:text-slate-400">
        Verifique a internet. Se estiver tudo certo, o serviço pode estar iniciando.
      </p>
      <Button onClick={() => void session.restore()}>Tentar de novo</Button>
    </main>
  );
}

/** Rotas que exigem login. Quem não está logado volta para onde queria ir depois de entrar. */
export function RequireAuth() {
  const state = useSession();
  const location = useLocation();

  if (state.status === 'loading') return <PageSpinner />;
  if (state.status === 'offline') return <Offline />;
  if (state.status === 'anonymous') {
    // Quem saiu de propósito não deve voltar para a página anterior: pode entrar outra pessoa.
    const returnTo = state.signedOut ? '/' : `${location.pathname}${location.search}`;
    return <Navigate to={withReturnPath('/entrar', returnTo)} replace />;
  }
  return <Outlet />;
}

/** Login e cadastro: quem já entrou é levado adiante, inclusive logo após o envio. */
export function GuestOnly() {
  const { status } = useSession();
  const [params] = useSearchParams();

  if (status === 'loading') return <PageSpinner />;
  if (status === 'authenticated') {
    return <Navigate to={safeReturnPath(params.get(RETURN_PARAM))} replace />;
  }
  return <Outlet />;
}
