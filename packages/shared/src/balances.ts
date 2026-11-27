import { z } from 'zod';

export const memberBalanceSchema = z.strictObject({
  memberId: z.uuid(),
  name: z.string(),
  /** `false` para quem saiu do grupo (o saldo dessas pessoas é sempre zero). */
  active: z.boolean(),
  /** Total das despesas que a pessoa pagou. */
  paidCents: z.int(),
  /** Soma das partes da pessoa nas despesas. */
  shareCents: z.int(),
  /** Quitações que a pessoa pagou. */
  sentCents: z.int(),
  /** Quitações que a pessoa recebeu. */
  receivedCents: z.int(),
  /** `paid - share + sent - received`. Positivo: tem a receber. Negativo: deve. */
  balanceCents: z.int(),
});
export type MemberBalance = z.infer<typeof memberBalanceSchema>;

export const transferSchema = z.strictObject({
  fromMemberId: z.uuid(),
  toMemberId: z.uuid(),
  amountCents: z.int(),
});
export type Transfer = z.infer<typeof transferSchema>;

export const groupBalancesSchema = z.strictObject({
  /** Em ordem de entrada no grupo. A soma dos saldos é sempre zero. */
  members: z.array(memberBalanceSchema),
  /** Quem deve pagar quem para zerar todos os saldos. */
  transfers: z.array(transferSchema),
  /** `EXACT`: menor número possível de transferências. `GREEDY`: aproximação para grupos grandes. */
  strategy: z.enum(['EXACT', 'GREEDY']),
});
export type GroupBalances = z.infer<typeof groupBalancesSchema>;
