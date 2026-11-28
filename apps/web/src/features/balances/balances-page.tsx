import {
  canActOn,
  formatCents,
  type GroupBalances,
  memberLabel,
  type Transfer,
  transferTitle,
} from '@racha/shared';
import { ArrowRight, PartyPopper } from 'lucide-react';
import { useState } from 'react';
import { BalanceText } from '../../components/balance-text';
import { LoadError } from '../../components/ui/alert';
import { Avatar } from '../../components/ui/avatar';
import { Button } from '../../components/ui/button';
import { Card, EmptyState, SectionTitle } from '../../components/ui/card';
import { PageSpinner } from '../../components/ui/spinner';
import { cx } from '../../lib/cx';
import { useGroup } from '../groups/use-group';
import { useBalances } from './api';
import { PaymentDialog } from './payment-dialog';
import { SettlementHistory } from './settlement-history';

const balanceOf = (balances: GroupBalances, memberId: string) =>
  balances.members.find((member) => member.memberId === memberId)?.balanceCents ?? 0;

function Balances({ balances }: { balances: GroupBalances }) {
  const group = useGroup();
  const [paying, setPaying] = useState<Transfer | null>(null);
  const nameOf = (memberId: string) =>
    group.members.find((member) => member.id === memberId)?.name ?? '?';
  // A maior dívida ou crédito dá a escala das barras.
  const largest = Math.max(1, ...balances.members.map((m) => Math.abs(m.balanceCents)));

  return (
    <>
      <section
        aria-labelledby="transfers-title"
        className="space-y-3 xl:col-start-1 xl:row-start-1"
      >
        <div>
          <SectionTitle id="transfers-title">Quem deve pra quem</SectionTitle>
          {balances.transfers.length > 0 && (
            <p className="text-sm text-muted">
              {balances.strategy === 'EXACT'
                ? 'O menor número de pagamentos que quita o grupo.'
                : 'Pagamentos que quitam o grupo.'}
            </p>
          )}
        </div>
        {balances.transfers.length === 0 && (
          <EmptyState icon={PartyPopper}>Está todo mundo em dia.</EmptyState>
        )}
        <ul className="space-y-3" aria-label="Pagamentos sugeridos">
          {balances.transfers.map((transfer) => (
            <li key={`${transfer.fromMemberId}-${transfer.toMemberId}`}>
              <Card className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="flex w-full shrink-0 items-center gap-1.5 text-muted sm:w-auto">
                  <Avatar id={transfer.fromMemberId} name={nameOf(transfer.fromMemberId)} />
                  <ArrowRight size={16} aria-hidden />
                  <Avatar id={transfer.toMemberId} name={nameOf(transfer.toMemberId)} />
                </span>
                <p className="min-w-0 flex-1 text-sm break-words">
                  {transferTitle(group, transfer)}{' '}
                  <strong className="block text-lg tabular-nums">
                    {formatCents(transfer.amountCents)}
                  </strong>
                </p>
                {canActOn(group, transfer) && (
                  <Button size="sm" onClick={() => setPaying(transfer)}>
                    Quitar
                  </Button>
                )}
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="members-title"
        className="space-y-3 xl:col-start-2 xl:row-span-2 xl:row-start-1"
      >
        <SectionTitle id="members-title">Saldo de cada pessoa</SectionTitle>
        <Card>
          <ul className="divide-y divide-line">
            {balances.members
              .filter((member) => member.active)
              .map((member) => (
                <li key={member.memberId} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                  <Avatar id={member.memberId} name={member.name} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="flex flex-wrap justify-between gap-x-3">
                      <span className="font-bold">{memberLabel(group, member.memberId)}</span>
                      <BalanceText cents={member.balanceCents} />
                    </p>
                    {/* O tamanho compara as pessoas; o texto acima diz o sentido. */}
                    <div
                      aria-hidden
                      className="h-1.5 overflow-hidden rounded-full bg-surface-muted"
                    >
                      <div
                        className={cx(
                          'h-full rounded-full',
                          member.balanceCents < 0 ? 'bg-negative' : 'bg-primary',
                        )}
                        style={{ width: `${(Math.abs(member.balanceCents) / largest) * 100}%` }}
                      />
                    </div>
                    <p className="text-xs text-muted">
                      pagou {formatCents(member.paidCents)} · parte {formatCents(member.shareCents)}
                    </p>
                  </div>
                </li>
              ))}
          </ul>
        </Card>
      </section>

      {paying && (
        <PaymentDialog
          group={group}
          transfer={paying}
          maxCents={Math.min(
            -balanceOf(balances, paying.fromMemberId),
            balanceOf(balances, paying.toMemberId),
          )}
          onClose={() => setPaying(null)}
        />
      )}
    </>
  );
}

export function BalancesPage() {
  const group = useGroup();
  const balances = useBalances(group.id);

  return (
    // Em telas largas: o que fazer e o histórico à esquerda, a situação de cada um à direita.
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-2 xl:grid-rows-[auto_1fr] xl:items-start xl:gap-x-6">
      {balances.isPending && <PageSpinner />}
      {balances.isError && !balances.data && (
        <LoadError error={balances.error} onRetry={() => void balances.refetch()} />
      )}
      {balances.data && <Balances balances={balances.data} />}
      <div className="xl:col-start-1 xl:row-start-2">
        <SettlementHistory />
      </div>
    </div>
  );
}
