import { z } from 'zod';
import { expenseCategorySchema } from './enums.js';
import { expenseDateSchema } from './expenses.js';

/** Período pela data das despesas, com as duas pontas incluídas. Sem datas: tudo. */
export const spendingQuerySchema = z
  .strictObject({
    from: expenseDateSchema.optional(),
    to: expenseDateSchema.optional(),
  })
  .refine(({ from, to }) => !from || !to || from <= to, {
    path: ['to'],
    message: 'A data final precisa ser igual ou posterior à inicial',
  });
export type SpendingQuery = z.output<typeof spendingQuerySchema>;

/** Gastos do grupo no período. Despesas excluídas e quitações não contam. */
export const spendingReportSchema = z.strictObject({
  totalCents: z.int(),
  expenseCount: z.int(),
  /** Só categorias com gasto, da maior para a menor. */
  byCategory: z.array(
    z.strictObject({
      category: expenseCategorySchema,
      amountCents: z.int(),
      expenseCount: z.int(),
    }),
  ),
  /** Só quem pagou ou participou de algo, do maior consumo para o menor. */
  byMember: z.array(
    z.strictObject({
      memberId: z.uuid(),
      name: z.string(),
      /** Quanto a pessoa pagou. */
      paidCents: z.int(),
      /** Quanto coube a ela nas divisões. */
      shareCents: z.int(),
    }),
  ),
});
export type SpendingReport = z.infer<typeof spendingReportSchema>;
