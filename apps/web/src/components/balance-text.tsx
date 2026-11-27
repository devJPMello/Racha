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
      <span className={cx('text-slate-600 dark:text-slate-400', className)}>
        {mine ? 'Você está em dia' : 'em dia'}
      </span>
    );
  }

  const owes = cents < 0;
  const label = owes ? (mine ? 'Você deve' : 'deve') : mine ? 'Você recebe' : 'recebe';

  return (
    <span
      className={cx(
        'font-medium',
        owes ? 'text-red-700 dark:text-red-400' : 'text-brand-700 dark:text-brand-400',
        className,
      )}
    >
      {label} {formatCents(Math.abs(cents))}
    </span>
  );
}
