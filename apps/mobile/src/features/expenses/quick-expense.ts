import {
  calculateSplit,
  centsSchema,
  type CreateExpenseInput,
  createExpenseSchema,
  expenseCategorySchema,
} from '@racha/shared';
import { z } from 'zod';

/**
 * O lançamento rápido só divide igualmente. Porcentagem, valores exatos e partes ficam na web.
 */
export const quickExpenseSchema = z.object({
  description: createExpenseSchema.shape.description,
  amountCents: z
    .number()
    .nullable()
    // O `boolean` explícito mantém o tipo com `null`, que é o que o formulário guarda.
    .refine((cents): boolean => cents !== null, 'Informe o valor')
    .refine(
      (cents) => cents === null || centsSchema.safeParse(cents).success,
      'O valor máximo é R$ 1.000.000,00',
    ),
  date: z.string(),
  category: expenseCategorySchema,
  payerId: z.string(),
  participantIds: z.array(z.string()).min(1, 'Escolha pelo menos uma pessoa'),
});
export type QuickExpenseValues = z.infer<typeof quickExpenseSchema>;

/** Na ordem de entrada no grupo, a mesma com que a API distribui os centavos que sobram. */
function equalSplit(selected: string[], memberIds: string[]) {
  return {
    type: 'EQUAL' as const,
    participants: memberIds.filter((id) => selected.includes(id)).map((memberId) => ({ memberId })),
  };
}

/** Quanto cabe a cada pessoa, calculado com a mesma função que a API usa. */
export function previewShares(
  { amountCents, participantIds }: Pick<QuickExpenseValues, 'amountCents' | 'participantIds'>,
  memberIds: string[],
): Map<string, number> {
  const split = equalSplit(participantIds, memberIds);
  if (!centsSchema.safeParse(amountCents).success || split.participants.length === 0) {
    return new Map();
  }
  return new Map(
    calculateSplit(amountCents!, split).map((share) => [share.memberId, share.amountCents]),
  );
}

export function toExpenseInput(
  { participantIds, amountCents, description, ...values }: QuickExpenseValues,
  memberIds: string[],
  clientRequestId: string,
): CreateExpenseInput {
  return {
    ...values,
    description: description.trim(),
    amountCents: amountCents!,
    split: equalSplit(participantIds, memberIds),
    clientRequestId,
  };
}
