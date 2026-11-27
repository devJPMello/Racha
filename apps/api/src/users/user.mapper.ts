import type { User } from '@racha/shared';
import type { User as UserRecord } from '../generated/prisma/client';

export type { UserRecord };

/** Copia campo a campo, para que uma coluna nova nunca vaze na resposta por acidente. */
export function toUser(record: UserRecord): User {
  const { pixKey, pixKeyType, pixCity } = record;

  return {
    id: record.id,
    name: record.name,
    email: record.email,
    // O banco garante que chave e tipo são ambos nulos ou ambos preenchidos.
    pix: pixKey && pixKeyType ? { type: pixKeyType, key: pixKey, city: pixCity } : null,
    createdAt: record.createdAt.toISOString(),
  };
}
