import { z } from 'zod';
import { groupRoleSchema } from './enums.js';
import { pageSchema } from './pagination.js';

/** O que uma edição de despesa mudou. */
export const expenseChangeSchema = z.enum([
  'description',
  'amount',
  'date',
  'category',
  'payer',
  'split',
]);
export type ExpenseChange = z.infer<typeof expenseChangeSchema>;

const common = {
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  actor: z.strictObject({ memberId: z.uuid(), name: z.string() }),
  /** Despesa para abrir, se o evento for sobre uma e ela ainda existir. */
  expenseId: z.uuid().nullable(),
};

// Os `metadata` são um retrato do momento do evento: não mudam quando o registro é editado.
const namedMetadata = z.strictObject({ name: z.string() });
const expenseMetadata = z.strictObject({ description: z.string(), amountCents: z.int() });
const settlementMetadata = z.strictObject({
  fromName: z.string(),
  toName: z.string(),
  amountCents: z.int(),
});

export const activitySchema = z.discriminatedUnion('type', [
  z.strictObject({
    ...common,
    type: z.literal(['GROUP_CREATED', 'GROUP_UPDATED']),
    /** Nome do grupo. */
    metadata: namedMetadata,
  }),
  z.strictObject({
    ...common,
    type: z.literal(['MEMBER_JOINED', 'MEMBER_LEFT', 'MEMBER_REMOVED']),
    /** Nome de quem entrou, saiu ou foi removido. */
    metadata: namedMetadata,
  }),
  z.strictObject({
    ...common,
    type: z.literal('MEMBER_ROLE_CHANGED'),
    metadata: z.strictObject({ name: z.string(), role: groupRoleSchema }),
  }),
  z.strictObject({
    ...common,
    type: z.literal(['EXPENSE_CREATED', 'EXPENSE_DELETED']),
    metadata: expenseMetadata,
  }),
  z.strictObject({
    ...common,
    type: z.literal('EXPENSE_UPDATED'),
    metadata: expenseMetadata.extend({
      previous: expenseMetadata,
      /** Ausente em edições antigas, anteriores a esse registro. */
      changes: z.array(expenseChangeSchema).optional(),
    }),
  }),
  z.strictObject({
    ...common,
    type: z.literal(['SETTLEMENT_CREATED', 'SETTLEMENT_DELETED']),
    metadata: settlementMetadata,
  }),
]);
export type Activity = z.infer<typeof activitySchema>;

export const activityPageSchema = pageSchema(activitySchema);
