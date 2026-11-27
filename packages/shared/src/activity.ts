import { z } from 'zod';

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
