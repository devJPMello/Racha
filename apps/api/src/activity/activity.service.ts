import { Injectable } from '@nestjs/common';
import type { ActivityType } from '@racha/shared';
import type { Prisma } from '../generated/prisma/client';

export interface ActivityEntry {
  groupId: string;
  /** Participação de quem fez a ação. */
  actorId: string;
  type: ActivityType;
  /** Registro afetado: despesa, quitação ou membro. */
  subjectId?: string;
  /** Retrato do momento, para o feed continuar fiel depois de edições. */
  metadata: Prisma.InputJsonObject;
}

@Injectable()
export class ActivityService {
  /** Recebe a transação da própria ação: ou os dois são gravados, ou nenhum. */
  async record(tx: Prisma.TransactionClient, entry: ActivityEntry): Promise<void> {
    await tx.activity.create({ data: entry });
  }
}
