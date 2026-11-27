import { z } from 'zod';

/** Perfil do próprio usuário. Nunca inclui o hash da senha. */
export const userSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  createdAt: z.iso.datetime(),
});
export type User = z.infer<typeof userSchema>;

export const userNameSchema = z
  .string()
  .trim()
  .min(2, 'O nome precisa ter pelo menos 2 caracteres')
  .max(80, 'O nome pode ter no máximo 80 caracteres');
