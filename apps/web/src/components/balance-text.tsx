import { formatCents } from '@racha/shared';
import { cx } from '../lib/cx';

interface BalanceTextProps {
  cents: number;
  /** De quem é o saldo: muda o texto de "você deve" para "deve". */
  mine?: boolean;
  className?: string;
}

/** Saldo em palavras. A cor reforça, mas o texto sozinho já diz se é dívida ou crédito. */
export function BalanceText({ cents, mine = false, className }: BalanceTextProps) {
  if (cents === 0) {
    return (
      <span className={cx('text-muted', className)}>{mine ? 'Você está em dia' : 'em dia'}</span>
    );
  }

  const owes = cents < 0;
  const label = owes ? (mine ? 'Você deve' : 'deve') : mine ? 'Você recebe' : 'recebe';

  return (
    <span className={cx('font-semibold', owes ? 'text-negative' : 'text-primary', className)}>
      {label} {formatCents(Math.abs(cents))}
    </span>
  );
}
