import type { NestExpressApplication } from '@nestjs/platform-express';
import { type Group, groupSchema } from '@racha/shared';
import { PrismaService } from '../../src/prisma/prisma.service';
import type { TestUser } from './api';

export async function createGroup(owner: TestUser, name = 'Apê'): Promise<Group> {
  const response = await owner.api.post('/api/groups', { name }).expect(201);
  return groupSchema.parse(response.body);
}

/** Insere a participação direto no banco, para os testes que não são sobre convites. */
export async function addMember(
  app: NestExpressApplication,
  group: Group,
  user: TestUser,
): Promise<string> {
  const member = await app.get(PrismaService).groupMember.create({
    data: { groupId: group.id, userId: user.id },
  });
  return member.id;
}
