import { formatCents } from '@racha/shared';
import { AppText } from '../../ui/text';

/** Saldo em palavras. A cor reforça, mas o texto sozinho já diz se é dívida ou crédito. */
export function BalanceText({ cents, mine = false }: { cents: number; mine?: boolean }) {
  if (cents === 0) {
    return (
      <AppText variant="label" color="muted">
        {mine ? 'Você está em dia' : 'em dia'}
      </AppText>
    );
  }
  const owes = cents < 0;
  const label = owes ? (mine ? 'Você deve' : 'deve') : mine ? 'Você recebe' : 'recebe';

  return (
    <AppText variant="label" color={owes ? 'negative' : 'primary'}>
      {label} {formatCents(Math.abs(cents))}
    </AppText>
  );
}
