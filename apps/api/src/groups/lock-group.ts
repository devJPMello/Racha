import type { GroupMember, Prisma } from '../generated/prisma/client';
import { groupNotFound } from './group-errors';

/**
 * Trava a linha do grupo até o fim da transação. Operações que dependem de quem é membro ou de
 * quanto cada um deve passam por aqui, então não se intercalam.
 */
export async function lockGroup(tx: Prisma.TransactionClient, groupId: string): Promise<void> {
  await tx.$executeRaw`SELECT 1 FROM "Group" WHERE id = ${groupId}::uuid FOR UPDATE`;
}

/**
 * Trava o grupo e relê a participação de quem está agindo. O guard conferiu o acesso antes da
 * trava: nesse intervalo a pessoa pode ter saído, sido removida ou mudado de papel. Use o
 * retorno, e não a participação antiga, para decidir permissões.
 */
export async function lockGroupAsMember(
  tx: Prisma.TransactionClient,
  membership: GroupMember,
): Promise<GroupMember> {
  await lockGroup(tx, membership.groupId);

  const current = await tx.groupMember.findFirst({
    where: { id: membership.id, leftAt: null },
  });
  if (!current) {
    throw groupNotFound();
  }
  return current;
}
