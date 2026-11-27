import { z } from 'zod';
import { centsSchema } from './money.js';
import { pageSchema } from './pagination.js';

/** Quem paga, quem recebe e quanto. */
export const transferFields = {
  fromMemberId: z.uuid(),
  toMemberId: z.uuid(),
  amountCents: centsSchema,
};

export const distinctMembers = {
  check: (transfer: { fromMemberId: string; toMemberId: string }) =>
    transfer.fromMemberId !== transfer.toMemberId,
  params: { path: ['toMemberId'], message: 'Quem paga e quem recebe precisam ser diferentes' },
};

export const createSettlementSchema = z
  .strictObject({
    ...transferFields,
    note: z.string().trim().min(1).max(140).optional(),
  })
  .refine(distinctMembers.check, distinctMembers.params);
export type CreateSettlementInput = z.output<typeof createSettlementSchema>;

export const settlementSchema = z.strictObject({
  id: z.uuid(),
  groupId: z.uuid(),
  fromMemberId: z.uuid(),
  toMemberId: z.uuid(),
  createdById: z.uuid(),
  amountCents: z.int(),
  note: z.string().nullable(),
  paidAt: z.iso.datetime(),
  /** Se quem fez a requisição pode desfazer. */
  canDelete: z.boolean(),
});
export type Settlement = z.infer<typeof settlementSchema>;

export const settlementPageSchema = pageSchema(settlementSchema);
