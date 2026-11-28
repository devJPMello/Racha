import { z } from 'zod';
import { expenseCategorySchema, splitTypeSchema } from './enums.js';
import { centsSchema } from './money.js';
import { pageSchema } from './pagination.js';
import { splitSchema } from './split.js';

/** Dia da despesa (`AAAA-MM-DD`), sem horário nem fuso. */
export const expenseDateSchema = z.iso
  .date('Informe uma data válida (AAAA-MM-DD)')
  .refine((date) => date >= '2000-01-01' && date <= '2100-12-31', 'Data fora do intervalo aceito');

const expenseFields = {
  description: z.string().trim().min(1, 'Descreva a despesa').max(140),
  amountCents: centsSchema,
  date: expenseDateSchema,
  /** Id de membro de quem pagou. Não precisa participar da divisão. */
  payerId: z.uuid(),
  split: splitSchema,
};

export const createExpenseSchema = z.strictObject({
  ...expenseFields,
  category: expenseCategorySchema.default('OTHER'),
  /**
   * Identificador do envio, gerado pelo cliente. Repetir a requisição com ele devolve a despesa já
   * criada em vez de lançar outra, o que protege contra duplicatas em rede instável.
   */
  clientRequestId: z.uuid().optional(),
});
export type CreateExpenseInput = z.output<typeof createExpenseSchema>;

/** A edição substitui a despesa inteira. */
export const updateExpenseSchema = z.strictObject({
  ...expenseFields,
  category: expenseCategorySchema,
  /** Versão que foi editada. Se outra pessoa salvou nesse meio-tempo, a API recusa. */
  version: z.int().positive(),
});
export type UpdateExpenseInput = z.output<typeof updateExpenseSchema>;

export const expenseShareSchema = z.strictObject({
  memberId: z.uuid(),
  amountCents: z.int(),
  /** PERCENTAGE: pontos-base. SHARES: número de partes. Nos demais, `null`. */
  inputValue: z.int().nullable(),
});

export const expenseSchema = z.strictObject({
  id: z.uuid(),
  groupId: z.uuid(),
  description: z.string(),
  amountCents: z.int(),
  date: z.iso.date(),
  category: expenseCategorySchema,
  splitType: splitTypeSchema,
  payerId: z.uuid(),
  createdById: z.uuid(),
  /** Envie de volta ao editar. */
  version: z.int(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  /** Em ordem de entrada dos membros no grupo. */
  shares: z.array(expenseShareSchema),
  /** Se quem fez a requisição pode editar ou excluir. */
  canEdit: z.boolean(),
});
export type Expense = z.infer<typeof expenseSchema>;

export const expensePageSchema = pageSchema(expenseSchema);
