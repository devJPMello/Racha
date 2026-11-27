import { formatCents, type Group, type Transfer } from '@racha/shared';
import { type FormEvent, useState } from 'react';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Dialog } from '../../components/ui/dialog';
import { TextField } from '../../components/ui/field';
import { MoneyField } from '../../components/ui/money-field';
import { errorMessage } from '../../lib/api/errors';
import { useGroupMutation } from '../groups/api';
import { createSettlement } from './api';
import { PixSection } from './pix-section';
import { transferTitle } from './transfer-title';

interface PaymentDialogProps {
  group: Group;
  /** A transferência sugerida. */
  transfer: Transfer;
  /** Maior valor aceito: a dívida de quem paga ou o crédito de quem recebe, o que for menor. */
  maxCents: number;
  onClose: () => void;
}

/** Pagar com Pix e registrar o pagamento, ou só registrar o que foi pago por fora. */
export function PaymentDialog({ group, transfer, maxCents, onClose }: PaymentDialogProps) {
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

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (amount !== null && !amountError) {
      register.mutate(amount, { onSuccess: onClose });
    }
  };

  return (
    <Dialog title={transferTitle(group, transfer)} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <MoneyField
          label="Valor (R$)"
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
          onChange={(event) => setNote(event.target.value)}
        />
        {register.isError && <Alert>{errorMessage(register.error)}</Alert>}
        <Button type="submit" loading={register.isPending} className="w-full">
          Registrar como pago
        </Button>
      </form>
    </Dialog>
  );
}
