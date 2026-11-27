import { z } from 'zod';

export const MAX_PAGE_SIZE = 100;

/** Paginação por cursor: não pula nem repete itens quando a lista muda entre as páginas. */
export const paginationSchema = z.strictObject({
  /** `nextCursor` da página anterior. Omitido na primeira. */
  cursor: z.string().min(1).max(200).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
});
export type PaginationQuery = z.output<typeof paginationSchema>;

export const pageSchema = <T extends z.ZodType>(item: T) =>
  z.strictObject({
    items: z.array(item),
    /** `null` na última página. */
    nextCursor: z.string().nullable(),
  });

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}
