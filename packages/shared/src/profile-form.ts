import { z } from 'zod';
import { pixKeyTypeSchema } from './enums.js';
import {
  MAX_PIX_CITY_LENGTH,
  pixInputSchema,
  type UpdateProfileInput,
  type User,
  userNameSchema,
} from './users.js';

const fields = z.object({
  name: userNameSchema,
  /** Vazio: sem chave Pix. */
  pixType: z.union([pixKeyTypeSchema, z.literal('')]),
  pixKey: z.string(),
  pixCity: z.string().max(MAX_PIX_CITY_LENGTH, `Use até ${MAX_PIX_CITY_LENGTH} caracteres`),
});
export type ProfileFormValues = z.infer<typeof fields>;

const pixOf = ({ pixType, pixKey, pixCity }: ProfileFormValues) =>
  pixType === ''
    ? null
    : { type: pixType, key: pixKey, city: pixCity.trim() === '' ? undefined : pixCity };

/** A chave é validada pela mesma regra da API, conforme o tipo escolhido. */
export const profileFormSchema = fields.superRefine((values, context) => {
  const pix = pixOf(values);
  if (!pix) return;

  const result = pixInputSchema.safeParse(pix);
  if (!result.success) {
    context.addIssue({
      code: 'custom',
      path: ['pixKey'],
      message: result.error.issues[0]!.message,
    });
  }
});

export const valuesFromUser = (user: User): ProfileFormValues => ({
  name: user.name,
  pixType: user.pix?.type ?? '',
  pixKey: user.pix?.key ?? '',
  pixCity: user.pix?.city ?? '',
});

/** A API normaliza a chave; aqui ela vai como foi digitada. */
export const toProfileUpdate = (values: ProfileFormValues) =>
  ({ name: values.name, pix: pixOf(values) }) satisfies UpdateProfileInput;
