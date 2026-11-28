import type { INestApplication } from '@nestjs/common';
import { PrismaService } from '../../src/prisma/prisma.service';

/** Apaga todos os dados. As demais tabelas são esvaziadas pela cascata. */
export async function resetDatabase(app: INestApplication): Promise<void> {
  await app.get(PrismaService).$executeRaw`TRUNCATE "User", "Group", "PushTicket" CASCADE`;
}
