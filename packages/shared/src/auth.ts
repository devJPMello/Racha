import { z } from 'zod';
import { userNameSchema, userSchema } from './users.js';

/** Normalizado antes de validar, para `Ana@X.com ` e `ana@x.com` serem a mesma conta. */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email('Informe um e-mail válido'));

// O teto evita gastar CPU calculando o hash de textos enormes.
const MAX_PASSWORD_LENGTH = 128;

export const registerSchema = z.strictObject({
  name: userNameSchema,
  email: emailSchema,
  password: z
    .string()
    .min(8, 'A senha precisa ter pelo menos 8 caracteres')
    .max(MAX_PASSWORD_LENGTH),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: z.string().min(1, 'Informe a senha').max(MAX_PASSWORD_LENGTH),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const authSessionSchema = z.strictObject({
  accessToken: z.string(),
  user: userSchema,
});
export type AuthSession = z.infer<typeof authSessionSchema>;
