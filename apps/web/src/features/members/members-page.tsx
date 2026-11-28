import { activeMembers, type GroupMember, queryKeys } from '@racha/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert } from '../../components/ui/alert';
import { Avatar } from '../../components/ui/avatar';
import { Button } from '../../components/ui/button';
import { Card, SectionTitle } from '../../components/ui/card';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { errorMessage } from '../../lib/api/errors';
import { useGroupMutation } from '../groups/api';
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
      <SectionTitle id="members-title">Quem está no grupo</SectionTitle>
      {role.isError && <Alert>{errorMessage(role.error)}</Alert>}
      <ul className="space-y-2" aria-label="Membros">
        {activeMembers(group).map((member) => {
          const me = member.id === group.myMemberId;
          return (
            <li key={member.id}>
              <Card className="flex flex-wrap items-center gap-3">
                <Avatar id={member.id} name={member.name} />
                <p className="min-w-0 flex-1 break-words">
                  <span className="font-bold">{member.name}</span>
                  {me && ' (você)'}
                  <span className="block text-sm text-muted">
                    {member.role === 'ADMIN' ? 'Admin' : 'Membro'}
                    {member.hasPixKey ? ' · recebe por Pix' : ' · sem chave Pix'}
                  </span>
                </p>
                {isAdmin && (
                  <span className="flex w-full justify-end gap-1 sm:w-auto">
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
        <p className="text-sm text-muted">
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
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 xl:items-start xl:gap-x-6">
      <MemberList />
      <InviteSection />
      <div className="xl:col-span-2">
        <LeaveGroup />
      </div>
    </div>
  );
}
