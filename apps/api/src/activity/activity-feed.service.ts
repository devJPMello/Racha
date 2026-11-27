import { Injectable } from '@nestjs/common';
import { type Activity, activitySchema, type Page, type PaginationQuery } from '@racha/shared';
import { z } from 'zod';
import { invalidCursor, toPage } from '../common/pagination';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const activityInclude = {
  actor: { select: { id: true, user: { select: { name: true } } } },
} satisfies Prisma.ActivityInclude;

type ActivityRecord = Prisma.ActivityGetPayload<{ include: typeof activityInclude }>;

/** O schema confere que o `metadata` gravado tem o formato esperado para o tipo. */
function toActivity(record: ActivityRecord, liveExpenses: Set<string>): Activity {
  const { subjectId } = record;

  return activitySchema.parse({
    id: record.id,
    type: record.type,
    createdAt: record.createdAt.toISOString(),
    actor: { memberId: record.actor.id, name: record.actor.user.name },
    expenseId: subjectId && liveExpenses.has(subjectId) ? subjectId : null,
    metadata: record.metadata,
  });
}

/** Leitura do feed. A escrita fica no `ActivityService`, dentro da transação de cada ação. */
@Injectable()
export class ActivityFeedService {
  constructor(private readonly prisma: PrismaService) {}

  /** Do evento mais recente para o mais antigo. */
  async list(groupId: string, { cursor, limit }: PaginationQuery): Promise<Page<Activity>> {
    if (cursor !== undefined && !z.uuid().safeParse(cursor).success) {
      throw invalidCursor();
    }

    const records = await this.prisma.activity.findMany({
      // O id é um UUID v7, na mesma ordem dos eventos.
      where: { groupId, id: cursor ? { lt: cursor } : undefined },
      orderBy: { id: 'desc' },
      take: limit + 1,
      include: activityInclude,
    });
    const liveExpenses = await this.liveExpensesAmong(groupId, records);

    return toPage(
      records,
      limit,
      (record) => toActivity(record, liveExpenses),
      (record) => record.id,
    );
  }

  /** Entre os eventos da página, quais despesas ainda podem ser abertas. */
  private async liveExpensesAmong(
    groupId: string,
    records: ActivityRecord[],
  ): Promise<Set<string>> {
    const ids = records
      .filter((record) => record.type.startsWith('EXPENSE_'))
      .map((record) => record.subjectId)
      .filter((id) => id !== null);

    const expenses = await this.prisma.expense.findMany({
      where: { groupId, deletedAt: null, id: { in: ids } },
      select: { id: true },
    });
    return new Set(expenses.map((expense) => expense.id));
  }
}
