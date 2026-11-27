import type { InvitePreview } from '@racha/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Alert, LoadError } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { buttonClasses } from '../../components/ui/button-classes';
import { Card } from '../../components/ui/card';
import { PageSpinner } from '../../components/ui/spinner';
import { api } from '../../lib/api/client';
import { errorMessage, RequestError } from '../../lib/api/errors';
import { queryKeys } from '../../lib/query-keys';
import { withReturnPath } from '../auth/redirect';
import { useSession } from '../auth/use-session';
import { acceptInvite } from './api';

function Frame({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-4 py-8">
      <p className="text-center text-3xl font-bold text-brand-700 dark:text-brand-400">Racha</p>
      {children}
    </main>
  );
}

function Join({ token }: { token: string }) {
  const { status } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const accept = useMutation({
    mutationFn: () => acceptInvite(token),
    onSuccess: async ({ groupId }) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.groups });
      await navigate(`/grupos/${groupId}`, { replace: true });
    },
  });

  if (status === 'authenticated') {
    return (
      <>
        {accept.isError && <Alert>{errorMessage(accept.error)}</Alert>}
        <Button className="w-full" loading={accept.isPending} onClick={() => accept.mutate()}>
          Entrar no grupo
        </Button>
      </>
    );
  }

  const returnTo = `/invite/${token}`;
  return (
    <div className="space-y-2">
      <Link to={withReturnPath('/criar-conta', returnTo)} className={`${buttonClasses()} w-full`}>
        Criar conta e entrar
      </Link>
      <Link
        to={withReturnPath('/entrar', returnTo)}
        className={`${buttonClasses({ variant: 'secondary' })} w-full`}
      >
        Já tenho conta
      </Link>
    </div>
  );
}

/** Destino do link de convite. Funciona com ou sem login. */
export function InvitePage() {
  const { token = '' } = useParams();
  const { status } = useSession();
  const preview = useQuery({
    queryKey: queryKeys.invitePreview(token),
    queryFn: ({ signal }) =>
      api<InvitePreview>(`/invites/${encodeURIComponent(token)}`, { signal }),
  });

  if (preview.isPending || status === 'loading') {
    return (
      <Frame>
        <PageSpinner />
      </Frame>
    );
  }

  if (preview.isError) {
    const unusable = preview.error instanceof RequestError && preview.error.status === 404;
    return (
      <Frame>
        {unusable ? (
          <Alert tone="info">{preview.error.message}</Alert>
        ) : (
          <LoadError error={preview.error} onRetry={() => void preview.refetch()} />
        )}
        <Link to="/" className="text-center text-brand-700 underline dark:text-brand-400">
          Ir para o início
        </Link>
      </Frame>
    );
  }

  const { group, invitedBy } = preview.data;
  return (
    <Frame>
      <Card className="space-y-4 text-center">
        <p className="text-slate-600 dark:text-slate-400">{invitedBy} convidou você para</p>
        <h1 className="text-2xl font-semibold break-words">{group.name}</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {group.memberCount === 1 ? '1 pessoa' : `${group.memberCount} pessoas`} no grupo
        </p>
        <Join token={token} />
      </Card>
    </Frame>
  );
}
