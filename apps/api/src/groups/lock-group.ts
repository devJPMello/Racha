import type { Prisma } from '../generated/prisma/client';

/**
 * Trava a linha do grupo até o fim da transação. Operações que dependem de quem é membro (e, na
 * fase de saldos, de quanto cada um deve) passam por aqui, então não se intercalam.
 */
export async function lockGroup(tx: Prisma.TransactionClient, groupId: string): Promise<void> {
  await tx.$executeRaw`SELECT 1 FROM "Group" WHERE id = ${groupId}::uuid FOR UPDATE`;
}
