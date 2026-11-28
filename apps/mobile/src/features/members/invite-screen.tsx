import { errorMessage, inviteTokenFrom, queryKeys, RequestError } from '@racha/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MailOpen, Unlink } from 'lucide-react-native';
import { useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import { session } from '../../lib/api/session';
import { Button } from '../../ui/button';
import { Card } from '../../ui/card';
import { EmptyState, LoadError, Loading, Notice } from '../../ui/feedback';
import { FormScreen } from '../../ui/screen';
import { AppText } from '../../ui/text';
import { radius, spacing, useTheme } from '../../ui/theme';
import { acceptInvite, useInvitePreview } from './api';
import { keepInvite } from './pending-invite';

function Actions({ token }: { token: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { status } = useSyncExternalStore(session.subscribe, session.getState);
  const accept = useMutation({
    mutationFn: () => acceptInvite(token),
    onSuccess: async ({ groupId }) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.groups });
      router.replace({ pathname: '/groups/[groupId]', params: { groupId } });
    },
  });

  if (status === 'authenticated') {
    return (
      <>
        {accept.isError && <Notice message={errorMessage(accept.error)} />}
        <Button title="Entrar no grupo" busy={accept.isPending} onPress={() => accept.mutate()} />
      </>
    );
  }

  const goTo = (path: '/sign-up' | '/sign-in') => {
    keepInvite(token);
    router.push(path);
  };

  return (
    <>
      <Button title="Criar conta e entrar" onPress={() => goTo('/sign-up')} />
      <Button title="Já tenho conta" variant="secondary" onPress={() => goTo('/sign-in')} />
    </>
  );
}

function Preview({ token }: { token: string }) {
  const theme = useTheme();
  const router = useRouter();
  const preview = useInvitePreview(token);

  if (preview.isPending) return <Loading />;
  if (preview.isError) {
    const unusable = preview.error instanceof RequestError && preview.error.status === 404;
    return unusable ? (
      <Unusable message={preview.error.message} onLeave={() => router.dismissTo('/')} />
    ) : (
      <LoadError error={preview.error} onRetry={() => void preview.refetch()} />
    );
  }

  const { group, invitedBy } = preview.data;
  return (
    <FormScreen>
      <Card style={styles.card}>
        <View style={[styles.badge, { backgroundColor: theme.primarySoft }]}>
          <MailOpen size={30} color={theme.primaryStrong} />
        </View>
        <AppText color="muted" style={styles.centered}>
          {invitedBy} convidou você para
        </AppText>
        <AppText variant="title" style={styles.centered}>
          {group.name}
        </AppText>
        <AppText variant="caption" style={styles.centered}>
          {group.memberCount === 1 ? '1 pessoa' : `${group.memberCount} pessoas`} no grupo
        </AppText>
      </Card>
      <Actions token={token} />
    </FormScreen>
  );
}

function Unusable({ message, onLeave }: { message: string; onLeave: () => void }) {
  return (
    <FormScreen>
      <EmptyState icon={Unlink} message={message} />
      <Button title="Ir para o início" onPress={onLeave} />
    </FormScreen>
  );
}

export function InviteScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token: string }>();
  // O token vai parar no caminho de uma chamada: só o formato esperado é aceito.
  const token = inviteTokenFrom(String(params.token ?? ''));

  return token ? (
    <Preview token={token} />
  ) : (
    <Unusable message="Convite inválido ou expirado" onLeave={() => router.dismissTo('/')} />
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl },
  badge: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: { textAlign: 'center' },
});
