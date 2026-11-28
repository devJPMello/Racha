import { type CreatedInvite, errorMessage, formatInstant, INVITE_TTL_DAYS } from '@racha/shared';
import { Link2, Share2 } from 'lucide-react-native';
import { Share, StyleSheet, View } from 'react-native';
import { Button } from '../../ui/button';
import { Card } from '../../ui/card';
import { CopyButton } from '../../ui/copy-button';
import { Notice } from '../../ui/feedback';
import { AppText } from '../../ui/text';
import { radius, spacing, useTheme } from '../../ui/theme';
import { useGroupMutation } from '../groups/api';
import { useGroup } from '../groups/group-context';
import { createInvite, revokeInvite, useInvites } from './api';

/** O link recém-criado. É a única vez em que ele pode ser visto. */
function NewInvite({ invite, groupName }: { invite: CreatedInvite; groupName: string }) {
  const theme = useTheme();

  return (
    <View style={styles.created}>
      <AppText
        variant="caption"
        selectable
        accessibilityLabel="Link de convite"
        style={[styles.link, { backgroundColor: theme.surfaceMuted }]}
      >
        {invite.url}
      </AppText>
      <Button
        title="Compartilhar"
        icon={Share2}
        onPress={() =>
          void Share.share({ message: `Entre no grupo ${groupName} no Racha: ${invite.url}` })
        }
      />
      <CopyButton text={invite.url} title="Copiar link" />
      <AppText variant="caption">
        Vale por {INVITE_TTL_DAYS} dias. Copie agora: o link não será mostrado de novo.
      </AppText>
    </View>
  );
}

export function InviteSection() {
  const group = useGroup();
  const invites = useInvites(group.id);
  const create = useGroupMutation(() => createInvite(group.id));
  const revoke = useGroupMutation((id: string) => revokeInvite(group.id, id));

  return (
    <View style={styles.section}>
      <AppText variant="heading">Convidar pessoas</AppText>
      <Card style={styles.section}>
        <Button
          title="Gerar link de convite"
          icon={Link2}
          variant={create.data ? 'secondary' : 'primary'}
          busy={create.isPending}
          onPress={() => create.mutate(undefined)}
        />
        {create.isError && <Notice message={errorMessage(create.error)} />}
        {create.data && <NewInvite invite={create.data} groupName={group.name} />}
      </Card>

      {revoke.isError && <Notice message={errorMessage(revoke.error)} />}
      {invites.isError && <Notice message="Não foi possível carregar os convites." />}
      {invites.data?.items.map((invite) => (
        <Card key={invite.id} style={styles.invite}>
          <View style={styles.fill}>
            <AppText weight="semibold">
              Convite de{' '}
              {invite.createdBy.memberId === group.myMemberId ? 'você' : invite.createdBy.name}
            </AppText>
            <AppText variant="caption">vence em {formatInstant(invite.expiresAt)}</AppText>
          </View>
          {invite.canRevoke && (
            <Button
              title="Revogar"
              variant="danger"
              size="sm"
              busy={revoke.isPending && revoke.variables === invite.id}
              onPress={() => revoke.mutate(invite.id)}
            />
          )}
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  created: { gap: spacing.sm },
  link: { borderRadius: radius.sm, padding: spacing.md },
  invite: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1 },
});
