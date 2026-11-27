import { formatCents, type GroupBalances, type Transfer } from '@racha/shared';
import { useState } from 'react';
import { BalanceText } from '../../components/balance-text';
import { LoadError } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Card, EmptyState } from '../../components/ui/card';
import { PageSpinner } from '../../components/ui/spinner';
import { memberLabel } from '../groups/members';
import { useGroup } from '../groups/use-group';
import { useBalances } from './api';
import { PaymentDialog } from './payment-dialog';
import { SettlementHistory } from './settlement-history';
import { canActOn, transferTitle } from './transfer-title';

const balanceOf = (balances: GroupBalances, memberId: string) =>
  balances.members.find((member) => member.memberId === memberId)?.balanceCents ?? 0;

function Balances({ balances }: { balances: GroupBalances }) {
  const group = useGroup();
  const [paying, setPaying] = useState<Transfer | null>(null);

  return (
    <>
      <Card>
        <BalanceText cents={balanceOf(balances, group.myMemberId)} mine className="text-xl" />
      </Card>

      <section aria-labelledby="transfers-title" className="space-y-3">
        <h2 id="transfers-title" className="text-lg font-semibold">
          Quem deve pra quem
        </h2>
        {balances.transfers.length === 0 ? (
          <EmptyState>Está todo mundo em dia.</EmptyState>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {balances.strategy === 'EXACT'
              ? 'O menor número de pagamentos que quita o grupo.'
              : 'Pagamentos que quitam o grupo.'}
          </p>
        )}
        <ul className="space-y-2" aria-label="Pagamentos sugeridos">
          {balances.transfers.map((transfer) => (
            <li key={`${transfer.fromMemberId}-${transfer.toMemberId}`}>
              <Card className="flex items-center justify-between gap-3">
                <p className="min-w-0 break-words">
                  {transferTitle(group, transfer)}{' '}
                  <strong>{formatCents(transfer.amountCents)}</strong>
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

      <section aria-labelledby="members-title" className="space-y-3">
        <h2 id="members-title" className="text-lg font-semibold">
          Saldo de cada pessoa
        </h2>
        <Card>
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {balances.members
              .filter((member) => member.active)
              .map((member) => (
                <li
                  key={member.memberId}
                  className="flex flex-wrap items-baseline justify-between gap-x-3 py-2 first:pt-0 last:pb-0"
                >
                  <span>
                    <span className="font-medium">{memberLabel(group, member.memberId)}</span>
                    <span className="block text-sm text-slate-600 dark:text-slate-400">
                      pagou {formatCents(member.paidCents)} · parte {formatCents(member.shareCents)}
                    </span>
                  </span>
                  <BalanceText cents={member.balanceCents} />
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
    <>
      {balances.isPending && <PageSpinner />}
      {balances.isError && !balances.data && (
        <LoadError error={balances.error} onRetry={() => void balances.refetch()} />
      )}
      {balances.data && <Balances balances={balances.data} />}
      <SettlementHistory />
    </>
  );
}
