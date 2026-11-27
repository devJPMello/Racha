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

/**
 * Cabeçalho com que a web pede o refresh token em um cookie `httpOnly`.
 * Sem ele, o token vai e volta no corpo (mobile).
 */
export const AUTH_TRANSPORT_HEADER = 'x-auth-transport';

/** Corpo de `refresh` e `logout`. Vazio quando o token está no cookie. */
export const refreshSchema = z
  .strictObject({ refreshToken: z.string().min(1).max(200).optional() })
  .optional();
export type RefreshInput = z.infer<typeof refreshSchema>;

export const authSessionSchema = z.strictObject({
  accessToken: z.string(),
  /** Ausente quando entregue em cookie. */
  refreshToken: z.string().optional(),
  user: userSchema,
});
export type AuthSession = z.infer<typeof authSessionSchema>;
