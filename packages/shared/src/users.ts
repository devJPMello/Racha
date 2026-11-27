import { z } from 'zod';
import { pixKeyTypeSchema } from './enums.js';
import { normalizePixKey } from './pix-key.js';

/** Limite do campo de cidade no BR Code. */
export const MAX_PIX_CITY_LENGTH = 15;

export const userNameSchema = z
  .string()
  .trim()
  .min(2, 'O nome precisa ter pelo menos 2 caracteres')
  .max(80, 'O nome pode ter no máximo 80 caracteres');

const pixCitySchema = z
  .string()
  .trim()
  .min(1)
  .max(60)
  .transform((city) => city.slice(0, MAX_PIX_CITY_LENGTH).trim());

export const pixInputSchema = z
  .strictObject({
    type: pixKeyTypeSchema,
    key: z.string().trim().min(1, 'Informe a chave Pix').max(100),
    city: pixCitySchema.optional(),
  })
  .transform((pix, context) => {
    const key = normalizePixKey(pix.type, pix.key);
    if (key === null) {
      context.addIssue({
        code: 'custom',
        path: ['key'],
        message: 'Chave Pix inválida para o tipo escolhido',
      });
      return z.NEVER;
    }
    return { ...pix, key };
  });
export type PixInput = z.output<typeof pixInputSchema>;

export const updateProfileSchema = z
  .strictObject({
    name: userNameSchema.optional(),
    /** `null` remove a chave cadastrada. */
    pix: pixInputSchema.nullable().optional(),
  })
  .refine((input) => input.name !== undefined || input.pix !== undefined, 'Nada para atualizar');
export type UpdateProfileInput = z.output<typeof updateProfileSchema>;

/** Perfil do próprio usuário. Nunca inclui o hash da senha. */
export const userSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  pix: z
    .strictObject({
      type: pixKeyTypeSchema,
      key: z.string(),
      city: z.string().nullable(),
    })
    .nullable(),
  createdAt: z.iso.datetime(),
});
export type User = z.infer<typeof userSchema>;
