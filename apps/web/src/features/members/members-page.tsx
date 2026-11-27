import type { GroupMember } from '@racha/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { errorMessage } from '../../lib/api/errors';
import { queryKeys } from '../../lib/query-keys';
import { useGroupMutation } from '../groups/api';
import { activeMembers } from '../groups/members';
import { useGroup } from '../groups/use-group';
import { changeRole, leaveGroup, removeMember } from './api';
import { InviteSection } from './invite-section';

function MemberList() {
  const group = useGroup();
  const [removing, setRemoving] = useState<GroupMember | null>(null);
  const role = useGroupMutation((member: GroupMember) =>
    changeRole(group.id, member.id, member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN'),
  );
  const remove = useGroupMutation((memberId: string) => removeMember(group.id, memberId));
  const isAdmin = group.role === 'ADMIN';
  const former = group.members.filter((member) => member.leftAt);

  return (
    <section aria-labelledby="members-title" className="space-y-3">
      <h2 id="members-title" className="text-lg font-semibold">
        Quem está no grupo
      </h2>
      {role.isError && <Alert>{errorMessage(role.error)}</Alert>}
      <ul className="space-y-2" aria-label="Membros">
        {activeMembers(group).map((member) => {
          const me = member.id === group.myMemberId;
          return (
            <li key={member.id}>
              <Card className="flex flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 break-words">
                  <span className="font-medium">{member.name}</span>
                  {me && ' (você)'}
                  <span className="block text-sm text-slate-600 dark:text-slate-400">
                    {member.role === 'ADMIN' ? 'Admin' : 'Membro'}
                    {member.hasPixKey ? ' · recebe por Pix' : ' · sem chave Pix'}
                  </span>
                </p>
                {isAdmin && (
                  <span className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={role.isPending && role.variables?.id === member.id}
                      onClick={() => role.mutate(member)}
                    >
                      {member.role === 'ADMIN' ? 'Deixar de ser admin' : 'Tornar admin'}
                    </Button>
                    {!me && (
                      <Button variant="danger" size="sm" onClick={() => setRemoving(member)}>
                        Remover
                      </Button>
                    )}
                  </span>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
      {former.length > 0 && (
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Já saíram: {former.map((member) => member.name).join(', ')}.
        </p>
      )}

      {removing && (
        <ConfirmDialog
          title="Remover do grupo"
          confirmLabel="Remover"
          onClose={() => setRemoving(null)}
          onConfirm={() => remove.mutateAsync(removing.id)}
        >
          <p>
            {removing.name} perde o acesso ao grupo. Os links de convite atuais deixam de valer, e o
            histórico é mantido.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}

function LeaveGroup() {
  const group = useGroup();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);

  const leave = async () => {
    await leaveGroup(group.id);
    // Sai da página antes de descartar o cache: recarregar o grupo agora daria "não encontrado".
    await navigate('/');
    queryClient.removeQueries({ queryKey: [...queryKeys.groups, group.id] });
    await queryClient.invalidateQueries({ queryKey: queryKeys.groupList() });
  };

  return (
    <div className="flex justify-center pt-4">
      <Button variant="danger" onClick={() => setConfirming(true)}>
        Sair do grupo
      </Button>
      {confirming && (
        <ConfirmDialog
          title="Sair do grupo"
          confirmLabel="Sair"
          onClose={() => setConfirming(false)}
          onConfirm={leave}
        >
          <p>Você só pode sair com o saldo zerado. Para voltar, vai precisar de um novo convite.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

export function MembersPage() {
  return (
    <>
      <MemberList />
      <InviteSection />
      <LeaveGroup />
    </>
  );
}
