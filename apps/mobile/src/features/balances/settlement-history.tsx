import {
  formatCents,
  formatInstant,
  memberLabel,
  type Settlement,
  transferTitle,
} from '@racha/shared';
import { Check, Undo2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Button } from '../../ui/button';
import { Card } from '../../ui/card';
import { confirmAction } from '../../ui/confirm';
import { Notice } from '../../ui/feedback';
import { AppText } from '../../ui/text';
import { radius, spacing, useTheme } from '../../ui/theme';
import { useGroupMutation } from '../groups/api';
import { useGroup } from '../groups/group-context';
import { deleteSettlement, useSettlements } from './api';

function Row({ settlement, onUndo }: { settlement: Settlement; onUndo: () => void }) {
  const group = useGroup();
  const theme = useTheme();
  const to =
    settlement.toMemberId === group.myMemberId ? 'você' : memberLabel(group, settlement.toMemberId);

  return (
    <Card style={styles.row}>
      <View style={[styles.badge, { backgroundColor: theme.primarySoft }]}>
        <Check size={20} color={theme.primaryStrong} />
      </View>
      <View style={styles.info}>
        <AppText weight="semibold">
          {memberLabel(group, settlement.fromMemberId)} pagou {to}{' '}
          {formatCents(settlement.amountCents)}
        </AppText>
        <AppText variant="caption">
          {formatInstant(settlement.paidAt)}
          {settlement.note ? ` · ${settlement.note}` : ''}
        </AppText>
      </View>
      {settlement.canDelete && (
        <Button title="Desfazer" icon={Undo2} variant="danger" size="sm" onPress={onUndo} />
      )}
    </Card>
  );
}

export function SettlementHistory() {
  const group = useGroup();
  const settlements = useSettlements(group.id);
  const remove = useGroupMutation((id: string) => deleteSettlement(group.id, id));

  const askToUndo = (settlement: Settlement) =>
    confirmAction({
      title: 'Desfazer pagamento',
      message: `${transferTitle(group, settlement)} ${formatCents(settlement.amountCents)} deixa de contar, e a dívida volta aos saldos.`,
      confirmLabel: 'Desfazer',
      onConfirm: () => remove.mutateAsync(settlement.id),
    });

  return (
    <View style={styles.section}>
      <AppText variant="heading">Pagamentos registrados</AppText>
      {settlements.isError && <Notice message="Não foi possível carregar os pagamentos." />}
      {settlements.items?.length === 0 && (
        <AppText variant="caption">Nenhum pagamento ainda.</AppText>
      )}
      {settlements.items?.map((settlement) => (
        <Row key={settlement.id} settlement={settlement} onUndo={() => askToUndo(settlement)} />
      ))}
      {settlements.hasNextPage && (
        <Button
          title="Carregar mais"
          variant="secondary"
          busy={settlements.isFetchingNextPage}
          onPress={settlements.loadMore}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  badge: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { flex: 1 },
});
