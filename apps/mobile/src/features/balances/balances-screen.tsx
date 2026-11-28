import {
  canActOn,
  formatCents,
  type GroupBalances,
  memberLabel,
  queryKeys,
  type Transfer,
  transferTitle,
} from '@racha/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ArrowRight, PartyPopper } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '../../ui/avatar';
import { Button } from '../../ui/button';
import { Card } from '../../ui/card';
import { EmptyState, Loading, Notice } from '../../ui/feedback';
import { RefreshScreen } from '../../ui/refresh-screen';
import { AppText } from '../../ui/text';
import { radius, spacing, useTheme } from '../../ui/theme';
import { useBalances } from '../groups/api';
import { BalanceText } from '../groups/balance-text';
import { useGroup } from '../groups/group-context';
import { GroupHero } from '../groups/group-hero';
import { SettlementHistory } from './settlement-history';

function TransferCard({ transfer }: { transfer: Transfer }) {
  const group = useGroup();
  const router = useRouter();
  const theme = useTheme();
  const nameOf = (id: string) => group.members.find((member) => member.id === id)?.name ?? '?';
  const title = transferTitle(group, transfer);

  return (
    <Card style={styles.transfer}>
      <View style={styles.people}>
        <Avatar id={transfer.fromMemberId} name={nameOf(transfer.fromMemberId)} />
        <ArrowRight size={18} color={theme.muted} />
        <Avatar id={transfer.toMemberId} name={nameOf(transfer.toMemberId)} />
      </View>
      <AppText>{title}</AppText>
      <View style={styles.line}>
        <AppText variant="title">{formatCents(transfer.amountCents)}</AppText>
        {canActOn(group, transfer) && (
          <Button
            title="Quitar"
            label={`Quitar: ${title}`}
            size="sm"
            onPress={() =>
              router.push({
                pathname: '/groups/[groupId]/pay',
                params: {
                  groupId: group.id,
                  from: transfer.fromMemberId,
                  to: transfer.toMemberId,
                },
              })
            }
          />
        )}
      </View>
    </Card>
  );
}

function Balances({ balances }: { balances: GroupBalances }) {
  const group = useGroup();
  const theme = useTheme();
  // A maior dívida ou crédito dá a escala das barras.
  const largest = Math.max(1, ...balances.members.map((m) => Math.abs(m.balanceCents)));

  return (
    <>
      <View style={styles.section}>
        <AppText variant="heading">Quem deve pra quem</AppText>
        {balances.transfers.length > 0 ? (
          <AppText variant="caption">
            {balances.strategy === 'EXACT'
              ? 'O menor número de pagamentos que quita o grupo.'
              : 'Pagamentos que quitam o grupo.'}
          </AppText>
        ) : (
          <EmptyState icon={PartyPopper} message="Está todo mundo em dia." />
        )}
        {balances.transfers.map((transfer) => (
          <TransferCard
            key={`${transfer.fromMemberId}-${transfer.toMemberId}`}
            transfer={transfer}
          />
        ))}
      </View>

      <View style={styles.section}>
        <AppText variant="heading">Saldo de cada pessoa</AppText>
        <Card style={styles.members}>
          {balances.members
            .filter((member) => member.active)
            .map((member) => (
              <View key={member.memberId} style={styles.member}>
                <Avatar id={member.memberId} name={member.name} />
                <View style={styles.info}>
                  <View style={styles.line}>
                    <AppText weight="bold" style={styles.info}>
                      {memberLabel(group, member.memberId)}
                    </AppText>
                    <BalanceText cents={member.balanceCents} />
                  </View>
                  {/* O tamanho compara as pessoas; o texto acima diz o sentido. */}
                  <View style={[styles.track, { backgroundColor: theme.surfaceMuted }]}>
                    <View
                      style={[
                        styles.bar,
                        {
                          width: `${(Math.abs(member.balanceCents) / largest) * 100}%`,
                          backgroundColor: member.balanceCents < 0 ? theme.negative : theme.primary,
                        },
                      ]}
                    />
                  </View>
                  <AppText variant="caption">
                    pagou {formatCents(member.paidCents)} · parte {formatCents(member.shareCents)}
                  </AppText>
                </View>
              </View>
            ))}
        </Card>
      </View>
    </>
  );
}

export function BalancesScreen() {
  const group = useGroup();
  const queryClient = useQueryClient();
  const balances = useBalances(group.id);

  return (
    <RefreshScreen onRefresh={() => queryClient.invalidateQueries({ queryKey: queryKeys.groups })}>
      <GroupHero />
      {balances.isPending && <Loading />}
      {balances.isError && <Notice message="Não foi possível atualizar os saldos." />}
      {balances.data && <Balances balances={balances.data} />}
      <SettlementHistory />
    </RefreshScreen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  transfer: { gap: spacing.sm },
  people: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  members: { gap: spacing.lg },
  member: { flexDirection: 'row', gap: spacing.md },
  info: { flex: 1, gap: spacing.xs },
  track: { height: 6, borderRadius: radius.full, overflow: 'hidden' },
  bar: { height: '100%', borderRadius: radius.full },
});
