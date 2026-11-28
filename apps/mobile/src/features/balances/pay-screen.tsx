import { errorMessage, formatCents, type Transfer, transferTitle } from '@racha/shared';
import { useRouter } from 'expo-router';
import { ArrowRight, PartyPopper } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useUuidParam } from '../../lib/use-uuid-param';
import { Avatar } from '../../ui/avatar';
import { Button } from '../../ui/button';
import { EmptyState, LoadError, Loading, Notice } from '../../ui/feedback';
import { MoneyField } from '../../ui/money-field';
import { FormScreen } from '../../ui/screen';
import { AppText } from '../../ui/text';
import { TextField } from '../../ui/text-field';
import { spacing, useTheme } from '../../ui/theme';
import { useBalances, useGroupMutation } from '../groups/api';
import { useGroup, WithGroup } from '../groups/group-context';
import { NotFound } from '../groups/not-found';
import { createSettlement } from './api';
import { PixSection } from './pix-section';

/** Pagar com Pix e registrar o pagamento, ou só registrar o que foi pago por fora. */
function Payment({ transfer, maxCents }: { transfer: Transfer; maxCents: number }) {
  const group = useGroup();
  const router = useRouter();
  const theme = useTheme();
  const [amount, setAmount] = useState<number | null>(transfer.amountCents);
  const [note, setNote] = useState('');
  const register = useGroupMutation((amountCents: number) =>
    createSettlement(group.id, {
      fromMemberId: transfer.fromMemberId,
      toMemberId: transfer.toMemberId,
      amountCents,
      note: note.trim() || undefined,
    }),
  );

  const amountError =
    amount === null
      ? 'Informe o valor'
      : amount > maxCents
        ? `O máximo é ${formatCents(maxCents)}`
        : undefined;
  const nameOf = (id: string) => group.members.find((member) => member.id === id)?.name ?? '?';

  return (
    <FormScreen>
      <View style={styles.people}>
        <Avatar id={transfer.fromMemberId} name={nameOf(transfer.fromMemberId)} size="lg" />
        <ArrowRight size={24} color={theme.muted} />
        <Avatar id={transfer.toMemberId} name={nameOf(transfer.toMemberId)} size="lg" />
      </View>
      <AppText variant="heading" style={styles.title}>
        {transferTitle(group, transfer)}
      </AppText>
      <MoneyField
        label="Valor (R$)"
        large
        value={amount}
        onChange={setAmount}
        error={amountError}
        hint="Pode ser um pagamento parcial."
      />
      <PixSection group={group} transfer={transfer} amountCents={amountError ? null : amount} />
      <TextField
        label="Observação (opcional)"
        maxLength={140}
        value={note}
        onChangeText={setNote}
      />
      {register.isError && <Notice message={errorMessage(register.error)} />}
      <Button
        title="Registrar como pago"
        busy={register.isPending}
        disabled={amountError !== undefined}
        onPress={() => register.mutate(amount!, { onSuccess: () => router.back() })}
      />
    </FormScreen>
  );
}

/** Confere nos saldos de agora se ainda há o que pagar entre as duas pessoas. */
function LoadPayment({ from, to }: { from: string; to: string }) {
  const group = useGroup();
  const balances = useBalances(group.id);

  if (balances.isPending) return <Loading />;
  if (!balances.data) {
    return <LoadError error={balances.error} onRetry={() => void balances.refetch()} />;
  }

  const balanceOf = (id: string) =>
    balances.data.members.find((member) => member.memberId === id)?.balanceCents ?? 0;
  // A dívida de quem paga ou o crédito de quem recebe, o que for menor.
  const maxCents = Math.min(-balanceOf(from), balanceOf(to));

  if (maxCents <= 0) {
    return (
      <FormScreen>
        <EmptyState icon={PartyPopper} message="Não há mais nada a pagar entre essas pessoas." />
      </FormScreen>
    );
  }
  const suggested = balances.data.transfers.find(
    (transfer) => transfer.fromMemberId === from && transfer.toMemberId === to,
  );

  return (
    <Payment
      transfer={{
        fromMemberId: from,
        toMemberId: to,
        amountCents: suggested?.amountCents ?? maxCents,
      }}
      maxCents={maxCents}
    />
  );
}

export function PayScreen() {
  const from = useUuidParam('from');
  const to = useUuidParam('to');
  return from && to ? (
    <WithGroup>
      <LoadPayment from={from} to={to} />
    </WithGroup>
  ) : (
    <NotFound />
  );
}

const styles = StyleSheet.create({
  people: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  title: { textAlign: 'center' },
});
