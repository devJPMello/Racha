import type { User } from '@racha/shared';
import type { User as UserRecord } from '../generated/prisma/client';

export type { UserRecord };

/** Copia campo a campo, para que uma coluna nova nunca vaze na resposta por acidente. */
export function toUser(record: UserRecord): User {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    createdAt: record.createdAt.toISOString(),
  };
}
