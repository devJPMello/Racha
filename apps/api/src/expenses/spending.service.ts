import { Injectable } from '@nestjs/common';
import type { SpendingQuery, SpendingReport } from '@racha/shared';
import { BalancesService } from '../balances/balances.service';
import type { Prisma } from '../generated/prisma/client';
import { memberOrder } from '../groups/group.mapper';

/** Somas feitas no banco: o relatório não carrega as despesas uma a uma. */
@Injectable()
export class SpendingService {
  constructor(private readonly balances: BalancesService) {}

  report(groupId: string, { from, to }: SpendingQuery): Promise<SpendingReport> {
    const where: Prisma.ExpenseWhereInput = {
      groupId,
      deletedAt: null,
      date: { gte: from ? new Date(from) : undefined, lte: to ? new Date(to) : undefined },
    };

    // Um retrato consistente: os totais por categoria e por pessoa sempre batem.
    return this.balances.snapshot(async (tx) => {
      const categories = await tx.expense.groupBy({
        by: ['category'],
        where,
        _sum: { amountCents: true },
        _count: true,
        orderBy: [{ _sum: { amountCents: 'desc' } }, { category: 'asc' }],
      });
      const paid = await tx.expense.groupBy({
        by: ['payerId'],
        where,
        _sum: { amountCents: true },
      });
      const shares = await tx.expenseShare.groupBy({
        by: ['memberId'],
        where: { groupId, expense: where },
        _sum: { amountCents: true },
      });
      const members = await tx.groupMember.findMany({
        where: { groupId },
        orderBy: memberOrder,
        select: { id: true, user: { select: { name: true } } },
      });

      const byCategory = categories.map((row) => ({
        category: row.category,
        amountCents: row._sum.amountCents ?? 0,
        expenseCount: row._count,
      }));
      const paidBy = new Map(paid.map((row) => [row.payerId, row._sum.amountCents ?? 0]));
      const shareOf = new Map(shares.map((row) => [row.memberId, row._sum.amountCents ?? 0]));

      return {
        totalCents: byCategory.reduce((sum, row) => sum + row.amountCents, 0),
        expenseCount: byCategory.reduce((sum, row) => sum + row.expenseCount, 0),
        byCategory,
        byMember: members
          .map(({ id, user }) => ({
            memberId: id,
            name: user.name,
            paidCents: paidBy.get(id) ?? 0,
            shareCents: shareOf.get(id) ?? 0,
          }))
          .filter((member) => member.paidCents > 0 || member.shareCents > 0)
          // A ordenação é estável: empates seguem a ordem de entrada no grupo.
          .sort((a, b) => b.shareCents - a.shareCents),
      };
    });
  }
}
