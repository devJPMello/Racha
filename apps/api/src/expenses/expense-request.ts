import { createHash } from 'node:crypto';
import type { CreateExpenseInput } from '@racha/shared';

export type ExpenseData = Omit<CreateExpenseInput, 'clientRequestId'>;

/** JSON com as chaves em ordem, para que a mesma informação gere sempre o mesmo texto. */
function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, nested: unknown) =>
    nested !== null && typeof nested === 'object' && !Array.isArray(nested)
      ? Object.fromEntries(Object.entries(nested).sort(([a], [b]) => a.localeCompare(b)))
      : nested,
  );
}

/**
 * Resumo do que foi pedido, para distinguir a repetição de um envio de um pedido diferente com o
 * mesmo identificador. A ordem das chaves e a dos participantes não importa.
 */
export function fingerprintExpense({ split, ...fields }: ExpenseData): string {
  const participants = [...split.participants].sort((a, b) => a.memberId.localeCompare(b.memberId));
  return createHash('sha256')
    .update(canonicalJson({ ...fields, split: { type: split.type, participants } }))
    .digest('hex');
}
