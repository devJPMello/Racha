import { HttpStatus, Injectable } from '@nestjs/common';
import type { CreateExpenseInput, Expense, Page, PaginationQuery } from '@racha/shared';
import { ActivityService } from '../activity/activity.service';
import { AppException } from '../common/errors/app.exception';
import { toPage } from '../common/pagination';
import type { GroupMember, Prisma } from '../generated/prisma/client';
import { memberOrder } from '../groups/group.mapper';
import { lockGroup } from '../groups/lock-group';
import { PrismaService } from '../prisma/prisma.service';
import { decodeExpenseCursor, encodeExpenseCursor } from './expense-cursor';
import { buildShares } from './expense-shares';
import { expenseInclude, toExpense } from './expense.mapper';

function expenseNotFound(): AppException {
  return new AppException(HttpStatus.NOT_FOUND, 'EXPENSE_NOT_FOUND', 'Despesa não encontrada');
}

/** Condição para continuar a lista a partir do cursor, na ordem (data, id) decrescente. */
function after(cursor: string): Prisma.ExpenseWhereInput {
  const { date, id } = decodeExpenseCursor(cursor);
  return { OR: [{ date: { lt: date } }, { date, id: { lt: id } }] };
}

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  /** A despesa, suas partes e o registro no feed são gravados na mesma transação. */
  async create(member: GroupMember, input: CreateExpenseInput): Promise<Expense> {
    const { groupId } = member;

    const expense = await this.prisma.$transaction(async (tx) => {
      await lockGroup(tx, groupId);
      const { shares, ...fields } = await this.prepare(tx, groupId, input);

      const created = await tx.expense.create({
        data: { ...fields, groupId, createdById: member.id, shares: { create: shares } },
        include: expenseInclude,
      });
      await this.activity.record(tx, {
        groupId,
        actorId: member.id,
        type: 'EXPENSE_CREATED',
        subjectId: created.id,
        metadata: { description: created.description, amountCents: created.amountCents },
      });
      return created;
    });

    return toExpense(expense, member);
  }

  /** Da data mais recente para a mais antiga. Despesas excluídas não aparecem. */
  async list(member: GroupMember, { cursor, limit }: PaginationQuery): Promise<Page<Expense>> {
    const expenses = await this.prisma.expense.findMany({
      where: { groupId: member.groupId, deletedAt: null, ...(cursor && after(cursor)) },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      include: expenseInclude,
    });

    return toPage(expenses, limit, (expense) => toExpense(expense, member), encodeExpenseCursor);
  }

  async get(member: GroupMember, expenseId: string): Promise<Expense> {
    return toExpense(await this.findActive(this.prisma, member.groupId, expenseId), member);
  }

  private async findActive(tx: Prisma.TransactionClient, groupId: string, expenseId: string) {
    const expense = await tx.expense.findFirst({
      where: { id: expenseId, groupId, deletedAt: null },
      include: expenseInclude,
    });
    if (!expense) {
      throw expenseNotFound();
    }
    return expense;
  }

  /** Converte a entrada em colunas, validando os membros e calculando as partes. */
  private async prepare(
    tx: Prisma.TransactionClient,
    groupId: string,
    { split, date, ...fields }: CreateExpenseInput,
  ) {
    const members = await tx.groupMember.findMany({
      where: { groupId, leftAt: null },
      orderBy: memberOrder,
      select: { id: true },
    });

    return {
      ...fields,
      date: new Date(date),
      splitType: split.type,
      shares: buildShares(
        fields.amountCents,
        fields.payerId,
        split,
        members.map((m) => m.id),
      ),
    };
  }
}
