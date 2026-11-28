import { activeMembers, errorMessage, type GroupMember, queryKeys } from '@racha/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { LogOut } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '../../ui/avatar';
import { Button } from '../../ui/button';
import { Card } from '../../ui/card';
import { confirmAction } from '../../ui/confirm';
import { Notice } from '../../ui/feedback';
import { RefreshScreen } from '../../ui/refresh-screen';
import { AppText } from '../../ui/text';
import { spacing } from '../../ui/theme';
import { useGroupMutation } from '../groups/api';
import { useGroup } from '../groups/group-context';
import { changeRole, leaveGroup, removeMember } from './api';
import { InviteSection } from './invite-section';

function MemberList() {
  const group = useGroup();
  const role = useGroupMutation((member: GroupMember) =>
    changeRole(group.id, member.id, member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN'),
  );
  const remove = useGroupMutation((memberId: string) => removeMember(group.id, memberId));
  const isAdmin = group.role === 'ADMIN';
  const former = group.members.filter((member) => member.leftAt);

  const askToRemove = (member: GroupMember) =>
    confirmAction({
      title: 'Remover do grupo',
      message: `${member.name} perde o acesso ao grupo. Os links de convite atuais deixam de valer, e o histórico é mantido.`,
      confirmLabel: 'Remover',
      onConfirm: () => remove.mutateAsync(member.id),
    });

  return (
    <View style={styles.section}>
      <AppText variant="heading">Quem está no grupo</AppText>
      {role.isError && <Notice message={errorMessage(role.error)} />}
      {activeMembers(group).map((member) => {
        const me = member.id === group.myMemberId;
        return (
          <Card key={member.id} style={styles.section}>
            <View style={styles.person}>
              <Avatar id={member.id} name={member.name} />
              <View style={styles.fill}>
                <AppText weight="bold">
                  {member.name}
                  {me ? ' (você)' : ''}
                </AppText>
                <AppText variant="caption">
                  {member.role === 'ADMIN' ? 'Admin' : 'Membro'}
                  {member.hasPixKey ? ' · recebe por Pix' : ' · sem chave Pix'}
                </AppText>
              </View>
            </View>
            {isAdmin && (
              <View style={styles.actions}>
                <Button
                  title={member.role === 'ADMIN' ? 'Deixar de ser admin' : 'Tornar admin'}
                  label={`${member.role === 'ADMIN' ? 'Deixar de ser admin' : 'Tornar admin'}: ${member.name}`}
                  variant="secondary"
                  size="sm"
                  busy={role.isPending && role.variables?.id === member.id}
                  onPress={() => role.mutate(member)}
                />
                {!me && (
                  <Button
                    title="Remover"
                    label={`Remover ${member.name}`}
                    variant="danger"
                    size="sm"
                    onPress={() => askToRemove(member)}
                  />
                )}
              </View>
            )}
          </Card>
        );
      })}
      {former.length > 0 && (
        <AppText variant="caption">
          Já saíram: {former.map((member) => member.name).join(', ')}.
        </AppText>
      )}
    </View>
  );
}

function LeaveGroup() {
  const group = useGroup();
  const router = useRouter();
  const queryClient = useQueryClient();

  const askToLeave = () =>
    confirmAction({
      title: 'Sair do grupo',
      message:
        'Você só pode sair com o saldo zerado. Para voltar, vai precisar de um novo convite.',
      confirmLabel: 'Sair',
      onConfirm: async () => {
        await leaveGroup(group.id);
        // Sai da tela antes de descartar o cache: recarregar o grupo agora daria "não encontrado".
        router.dismissTo('/');
        queryClient.removeQueries({ queryKey: [...queryKeys.groups, group.id] });
        await queryClient.invalidateQueries({ queryKey: queryKeys.groupList() });
      },
    });

  return <Button title="Sair do grupo" variant="danger" icon={LogOut} onPress={askToLeave} />;
}

export function MembersScreen() {
  const group = useGroup();
  const queryClient = useQueryClient();

  return (
    <RefreshScreen
      onRefresh={() => queryClient.invalidateQueries({ queryKey: [...queryKeys.groups, group.id] })}
    >
      <MemberList />
      <InviteSection />
      <LeaveGroup />
    </RefreshScreen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fill: { flex: 1 },
});
