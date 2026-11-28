import type { Group, PixCharge, Transfer } from '@racha/shared';
import { useQuery } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { CopyButton } from '../../components/copy-button';
import { Alert, LoadError } from '../../components/ui/alert';
import { controlClasses } from '../../components/ui/field';
import { PageSpinner } from '../../components/ui/spinner';
import { api } from '../../lib/api/client';
import { RequestError } from '../../lib/api/errors';
import { cx } from '../../lib/cx';
import { PIX_KEY_LABELS } from '../../lib/labels';
import { queryKeys } from '../../lib/query-keys';
import { useDebouncedValue } from '../../lib/use-debounced-value';

interface PixSectionProps {
  group: Group;
  transfer: Transfer;
  /** `null` enquanto o valor digitado não for válido. */
  amountCents: number | null;
}

function Charge({ charge }: { charge: PixCharge }) {
  const { payload, receiver } = charge;

  return (
    <div className="space-y-3">
      {/* Fundo branco também no tema escuro: leitores de QR esperam alto contraste. */}
      <div className="flex justify-center">
        <div className="rounded-2xl border border-line bg-white p-3">
          <QRCodeSVG value={payload} size={208} title={`QR Code Pix para ${receiver.name}`} />
        </div>
      </div>
      <p className="text-center text-sm break-all">
        <strong>{receiver.name}</strong>
        <br />
        {PIX_KEY_LABELS[receiver.pixKeyType]}: {receiver.pixKey}
      </p>
      <textarea
        readOnly
        rows={3}
        aria-label="Pix copia e cola"
        value={payload}
        onFocus={(event) => event.target.select()}
        className={cx(
          controlClasses,
          'w-full resize-none bg-surface-muted py-2 font-mono text-xs break-all',
        )}
      />
      <CopyButton text={payload} label="Copiar código Pix" variant="secondary" className="w-full" />
      <p className="text-sm text-muted">
        Quem paga usa o código no app do banco e confere o nome antes de confirmar. O Racha não
        recebe aviso do banco: depois do pagamento, registre abaixo.
      </p>
    </div>
  );
}

/** QR Code e copia e cola de uma transferência. O app só gera o código. */
export function PixSection({ group, transfer, amountCents }: PixSectionProps) {
  const receiver = group.members.find((member) => member.id === transfer.toMemberId);
  const hasKey = receiver?.hasPixKey ?? false;
  const settledAmount = useDebouncedValue(amountCents);
  // Enquanto a pessoa digita, o código na tela ainda é do valor anterior: melhor escondê-lo.
  const typing = settledAmount !== amountCents;

  const query = {
    fromMemberId: transfer.fromMemberId,
    toMemberId: transfer.toMemberId,
    amountCents: settledAmount ?? 0,
  };
  const charge = useQuery({
    queryKey: queryKeys.pix(group.id, query),
    queryFn: ({ signal }) => api<PixCharge>(`/groups/${group.id}/pix`, { query, signal }),
    enabled: hasKey && settledAmount !== null,
  });

  if (!hasKey) {
    return (
      <Alert tone="info">
        {receiver?.id === group.myMemberId
          ? 'Cadastre sua chave Pix no perfil para receber por QR Code. '
          : `${receiver?.name} não cadastrou uma chave Pix. `}
        Você ainda pode registrar o pagamento.
      </Alert>
    );
  }

  if (amountCents === null) return null;
  if (typing || charge.isPending) return <PageSpinner />;
  if (charge.isError) {
    return charge.error instanceof RequestError && charge.error.status === 422 ? (
      <Alert>{charge.error.message}</Alert>
    ) : (
      <LoadError error={charge.error} onRetry={() => void charge.refetch()} />
    );
  }
  return <Charge charge={charge.data} />;
}
