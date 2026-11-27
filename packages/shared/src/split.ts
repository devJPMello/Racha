import { z } from 'zod';
import { centsSchema, MAX_AMOUNT_CENTS } from './money.js';

/** 100% em pontos-base: porcentagens são inteiros (33,33% = 3333), sem float. */
export const TOTAL_BASIS_POINTS = 10_000;
export const MAX_SHARES_PER_MEMBER = 1_000;
export const MAX_PARTICIPANTS = 100;

const memberId = z.uuid();

function participantList<T extends z.ZodType<{ memberId: string }>>(participant: T) {
  return z
    .array(participant)
    .min(1, 'Escolha pelo menos um participante')
    .max(MAX_PARTICIPANTS)
    .refine(
      (list) => new Set(list.map((item) => item.memberId)).size === list.length,
      'Há participantes repetidos',
    );
}

export const splitSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('EQUAL'),
    participants: participantList(z.strictObject({ memberId })),
  }),
  z.strictObject({
    type: z.literal('EXACT'),
    participants: participantList(z.strictObject({ memberId, amountCents: centsSchema })),
  }),
  z.strictObject({
    type: z.literal('PERCENTAGE'),
    participants: participantList(
      z.strictObject({ memberId, basisPoints: z.int().min(1).max(TOTAL_BASIS_POINTS) }),
    ),
  }),
  z.strictObject({
    type: z.literal('SHARES'),
    participants: participantList(
      z.strictObject({ memberId, shares: z.int().min(1).max(MAX_SHARES_PER_MEMBER) }),
    ),
  }),
]);
export type Split = z.infer<typeof splitSchema>;

export interface CalculatedShare {
  memberId: string;
  amountCents: number;
  /** O que a pessoa informou: pontos-base ou número de partes. Nulo em EQUAL e EXACT. */
  inputValue: number | null;
}

/** Os valores informados não fecham com o total. */
export class SplitError extends Error {
  override readonly name = 'SplitError';
}

/**
 * Divide `totalCents` proporcionalmente aos pesos usando só aritmética inteira
 * (método do maior resto):
 *
 * 1. cada um recebe a parte inteira de `total × peso / soma dos pesos`;
 * 2. os centavos que faltam (sempre menos que o número de participantes) vão, um a um,
 *    para quem teve o maior resto descartado; empates seguem a ordem da lista.
 *
 * A soma do resultado é sempre exatamente `totalCents`.
 */
function allocateByWeights(totalCents: number, weights: number[]): number[] {
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);

  const quotas = weights.map((weight, index) => {
    const product = totalCents * weight;
    const remainder = product % totalWeight;
    // `product - remainder` é múltiplo exato, então a divisão não arredonda.
    return { index, remainder, cents: (product - remainder) / totalWeight };
  });

  const leftover = totalCents - quotas.reduce((sum, quota) => sum + quota.cents, 0);

  [...quotas]
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
    .slice(0, leftover)
    .forEach((quota) => (quota.cents += 1));

  return quotas.map((quota) => quota.cents);
}

function shareList<T extends { memberId: string }>(
  participants: T[],
  amounts: number[],
  inputValue: (participant: T) => number | null,
): CalculatedShare[] {
  return participants.map((participant, index) => ({
    memberId: participant.memberId,
    amountCents: amounts[index]!,
    inputValue: inputValue(participant),
  }));
}

const sumOf = <T>(items: T[], value: (item: T) => number) =>
  items.reduce((sum, item) => sum + value(item), 0);

/**
 * Calcula quanto cada participante deve. A API usa o resultado como autoridade e os clientes
 * podem usá-la para mostrar a prévia.
 *
 * A ordem de `split.participants` decide quem fica com os centavos que sobram, por isso quem
 * chama deve ordená-los sempre do mesmo jeito (a API usa a ordem de entrada no grupo).
 */
export function calculateSplit(totalCents: number, split: Split): CalculatedShare[] {
  if (!Number.isInteger(totalCents) || totalCents <= 0 || totalCents > MAX_AMOUNT_CENTS) {
    throw new SplitError('O valor da despesa é inválido');
  }
  if (split.participants.length === 0) {
    throw new SplitError('Escolha pelo menos um participante');
  }

  switch (split.type) {
    case 'EQUAL': {
      const amounts = allocateByWeights(
        totalCents,
        split.participants.map(() => 1),
      );
      return shareList(split.participants, amounts, () => null);
    }

    case 'EXACT': {
      const informed = sumOf(split.participants, (p) => p.amountCents);
      if (informed !== totalCents) {
        throw new SplitError(
          `A soma dos valores (${informed} centavos) é diferente do total (${totalCents} centavos)`,
        );
      }
      const amounts = split.participants.map((p) => p.amountCents);
      return shareList(split.participants, amounts, () => null);
    }

    case 'PERCENTAGE': {
      const informed = sumOf(split.participants, (p) => p.basisPoints);
      if (informed !== TOTAL_BASIS_POINTS) {
        throw new SplitError(`As porcentagens somam ${informed / 100}%, mas precisam somar 100%`);
      }
      const amounts = allocateByWeights(
        totalCents,
        split.participants.map((p) => p.basisPoints),
      );
      return shareList(split.participants, amounts, (p) => p.basisPoints);
    }

    case 'SHARES': {
      const amounts = allocateByWeights(
        totalCents,
        split.participants.map((p) => p.shares),
      );
      return shareList(split.participants, amounts, (p) => p.shares);
    }
  }
}
