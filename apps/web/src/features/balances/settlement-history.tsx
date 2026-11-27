import { formatCents, type Settlement } from '@racha/shared';
import { useState } from 'react';
import { LoadError } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Card, LoadMore } from '../../components/ui/card';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { PageSpinner } from '../../components/ui/spinner';
import { formatInstant } from '../../lib/date';
import { useGroupMutation } from '../groups/api';
import { memberLabel } from '../groups/members';
import { useGroup } from '../groups/use-group';
import { deleteSettlement, useSettlements } from './api';
import { transferTitle } from './transfer-title';

export function SettlementHistory() {
  const group = useGroup();
  const settlements = useSettlements(group.id);
  const [undoing, setUndoing] = useState<Settlement | null>(null);
  const remove = useGroupMutation((id: string) => deleteSettlement(group.id, id));

  const description = (settlement: Settlement) => {
    const to =
      settlement.toMemberId === group.myMemberId
        ? 'você'
        : memberLabel(group, settlement.toMemberId);
    return `${memberLabel(group, settlement.fromMemberId)} pagou ${to}`;
  };

  return (
    <section aria-labelledby="history-title" className="space-y-3">
      <h2 id="history-title" className="text-lg font-semibold">
        Pagamentos registrados
      </h2>
      {settlements.isPending && <PageSpinner />}
      {settlements.isError && (
        <LoadError error={settlements.error} onRetry={() => void settlements.refetch()} />
      )}
      {settlements.items?.length === 0 && (
        <p className="text-sm text-slate-600 dark:text-slate-400">Nenhum pagamento ainda.</p>
      )}
      <ul className="space-y-2">
        {settlements.items?.map((settlement) => (
          <li key={settlement.id}>
            <Card className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="break-words">
                  {description(settlement)} <strong>{formatCents(settlement.amountCents)}</strong>
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {formatInstant(settlement.paidAt)}
                  {settlement.note && ` · ${settlement.note}`}
                </p>
              </div>
              {settlement.canDelete && (
                <Button variant="danger" size="sm" onClick={() => setUndoing(settlement)}>
                  Desfazer
                </Button>
              )}
            </Card>
          </li>
        ))}
      </ul>
      <LoadMore {...settlements} />

      {undoing && (
        <ConfirmDialog
          title="Desfazer pagamento"
          confirmLabel="Desfazer"
          onClose={() => setUndoing(null)}
          onConfirm={() => remove.mutateAsync(undoing.id)}
        >
          <p>
            {transferTitle(group, undoing)} {formatCents(undoing.amountCents)} deixa de contar, e a
            dívida volta aos saldos.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}
