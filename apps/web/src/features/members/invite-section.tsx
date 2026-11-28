import { type CreatedInvite, INVITE_TTL_DAYS } from '@racha/shared';
import { Link2, Share2 } from 'lucide-react';
import { CopyButton } from '../../components/copy-button';
import { Alert, LoadError } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Card, SectionTitle } from '../../components/ui/card';
import { controlClasses } from '../../components/ui/field';
import { PageSpinner } from '../../components/ui/spinner';
import { errorMessage } from '../../lib/api/errors';
import { formatInstant } from '../../lib/date';
import { useGroupMutation } from '../groups/api';
import { useGroup } from '../groups/use-group';
import { createInvite, revokeInvite, useInvites } from './api';

/** O link recém-criado. É a única vez em que ele pode ser visto. */
function NewInvite({ invite, groupName }: { invite: CreatedInvite; groupName: string }) {
  const share = () => {
    // Cancelar o compartilhamento rejeita a promessa; não é um erro.
    navigator.share({ title: `Convite para ${groupName}`, url: invite.url }).catch(() => undefined);
  };

  return (
    <div className="space-y-2">
      <input
        readOnly
        aria-label="Link de convite"
        value={invite.url}
        onFocus={(event) => event.target.select()}
        className={`${controlClasses} w-full`}
      />
      <div className="flex flex-wrap gap-2">
        <CopyButton text={invite.url} label="Copiar link" size="sm" />
        {'share' in navigator && (
          <Button variant="secondary" size="sm" onClick={share}>
            <Share2 size={16} aria-hidden />
            Compartilhar
          </Button>
        )}
      </div>
      <p className="text-sm text-muted">
        Vale por {INVITE_TTL_DAYS} dias. Copie agora: o link não será mostrado de novo.
      </p>
    </div>
  );
}

export function InviteSection() {
  const group = useGroup();
  const invites = useInvites(group.id);
  const create = useGroupMutation(() => createInvite(group.id));
  const revoke = useGroupMutation((id: string) => revokeInvite(group.id, id));

  return (
    <section aria-labelledby="invites-title" className="space-y-3">
      <SectionTitle id="invites-title">Convidar pessoas</SectionTitle>
      <Card className="space-y-3">
        <Button loading={create.isPending} onClick={() => create.mutate(undefined)}>
          <Link2 size={18} aria-hidden />
          Gerar link de convite
        </Button>
        {create.isError && <Alert>{errorMessage(create.error)}</Alert>}
        {create.data && <NewInvite invite={create.data} groupName={group.name} />}
      </Card>

      {invites.isPending && <PageSpinner />}
      {invites.isError && (
        <LoadError error={invites.error} onRetry={() => void invites.refetch()} />
      )}
      {revoke.isError && <Alert>{errorMessage(revoke.error)}</Alert>}
      <ul className="space-y-2" aria-label="Convites ativos">
        {invites.data?.items.map((invite) => (
          <li key={invite.id}>
            <Card className="flex items-center justify-between gap-3">
              <p className="text-sm">
                Convite de{' '}
                {invite.createdBy.memberId === group.myMemberId ? 'você' : invite.createdBy.name}
                <span className="block text-muted">vence em {formatInstant(invite.expiresAt)}</span>
              </p>
              {invite.canRevoke && (
                <Button
                  variant="danger"
                  size="sm"
                  loading={revoke.isPending && revoke.variables === invite.id}
                  onClick={() => revoke.mutate(invite.id)}
                >
                  Revogar
                </Button>
              )}
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
