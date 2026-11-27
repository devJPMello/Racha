import type { ExpenseChange, SplitType } from '@racha/shared';

export interface ExpenseSnapshot {
  description: string;
  amountCents: number;
  date: Date;
  category: string;
  payerId: string;
  splitType: SplitType;
  shares: { memberId: string; amountCents: number; inputValue: number | null }[];
}

/**
 * O que a pessoa informou na divisão, sem o que é consequência do total: mudar só o valor de uma
 * divisão igual não é "mudar a divisão", embora as partes mudem.
 */
function splitSignature({ splitType, shares }: ExpenseSnapshot): string {
  const informed = shares
    .map((share) => {
      const value = splitType === 'EXACT' ? share.amountCents : share.inputValue;
      return `${share.memberId}:${value ?? ''}`;
    })
    .sort();
  return [splitType, ...informed].join('|');
}

/** Campos que mudaram em uma edição, para o feed explicar o que aconteceu. */
export function describeExpenseChanges(
  before: ExpenseSnapshot,
  after: ExpenseSnapshot,
): ExpenseChange[] {
  const changed: Record<ExpenseChange, boolean> = {
    description: before.description !== after.description,
    amount: before.amountCents !== after.amountCents,
    date: before.date.getTime() !== after.date.getTime(),
    category: before.category !== after.category,
    payer: before.payerId !== after.payerId,
    split: splitSignature(before) !== splitSignature(after),
  };

  return (Object.keys(changed) as ExpenseChange[]).filter((field) => changed[field]);
}
