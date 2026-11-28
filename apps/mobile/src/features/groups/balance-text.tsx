import { formatCents } from '@racha/shared';
import { AppText } from '../../ui/text';

/** Saldo de quem está usando. A cor reforça, mas o texto sozinho já diz se é dívida ou crédito. */
export function BalanceText({ cents }: { cents: number }) {
  if (cents === 0) {
    return <AppText color="muted">Você está em dia</AppText>;
  }
  const owes = cents < 0;

  return (
    <AppText color={owes ? 'danger' : 'positive'}>
      {owes ? 'Você deve' : 'Você recebe'} {formatCents(Math.abs(cents))}
    </AppText>
  );
}
