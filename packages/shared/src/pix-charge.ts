import { z } from 'zod';
import { pixKeyTypeSchema } from './enums.js';
import { MAX_AMOUNT_CENTS } from './money.js';
import { distinctMembers, transferFields } from './settlements.js';

export const pixChargeQuerySchema = z
  .strictObject({
    ...transferFields,
    // Parâmetros de URL chegam como texto.
    amountCents: z.coerce.number().int().positive().max(MAX_AMOUNT_CENTS),
  })
  .refine(distinctMembers.check, distinctMembers.params);
export type PixChargeQuery = z.output<typeof pixChargeQuerySchema>;

export const pixChargeSchema = z.strictObject({
  /** Texto do Pix copia e cola. O mesmo conteúdo vai no QR Code. */
  payload: z.string(),
  amountCents: z.int(),
  receiver: z.strictObject({
    memberId: z.uuid(),
    name: z.string(),
    pixKeyType: pixKeyTypeSchema,
    pixKey: z.string(),
  }),
});
export type PixCharge = z.infer<typeof pixChargeSchema>;
