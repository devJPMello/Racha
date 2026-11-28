import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  CreateExpenseInput,
  Expense,
  Page,
  PaginationQuery,
  UpdateExpenseInput,
} from '@racha/shared';
import { ActivityService } from '../activity/activity.service';
import { BalancesService } from '../balances/balances.service';
import { AppException } from '../common/errors/app.exception';
import { toPage } from '../common/pagination';
import type { GroupMember, Prisma } from '../generated/prisma/client';
import { memberOrder } from '../groups/group.mapper';
import { lockGroupAsMember } from '../groups/lock-group';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { decodeExpenseCursor, encodeExpenseCursor } from './expense-cursor';
import { describeExpenseChanges } from './expense-changes';
import { buildShares } from './expense-shares';
import { expenseInclude, toExpense } from './expense.mapper';
import { canModifyExpense } from './expense-permissions';
import { type ExpenseData, fingerprintExpense } from './expense-request';

function expenseNotFound(): AppException {
  return new AppException(HttpStatus.NOT_FOUND, 'EXPENSE_NOT_FOUND', 'Despesa não encontrada');
}

function requestIdReused(message: string): AppException {
  return new AppException(HttpStatus.CONFLICT, 'REQUEST_ID_REUSED', message);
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
    private readonly balances: BalancesService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * A despesa, suas partes e o registro no feed são gravados na mesma transação.
   *
   * Com `clientRequestId`, repetir o envio devolve a despesa já criada.
   */
  async create(
    member: GroupMember,
    { clientRequestId, ...input }: CreateExpenseInput,
  ): Promise<Expense> {
    const { groupId } = member;
    const request = clientRequestId
      ? { clientRequestId, requestHash: fingerprintExpense(input) }
      : undefined;

    const { expense, repeated } = await this.prisma.$transaction(async (tx) => {
      await lockGroupAsMember(tx, member);
      // Com o grupo travado, dois envios simultâneos não passam ambos por esta consulta.
      const previous = request && (await this.findSent(tx, member.id, request));
      if (previous) {
        return { expense: previous, repeated: true };
      }
      const { shares, ...fields } = await this.prepare(tx, groupId, input);

      const created = await tx.expense.create({
        data: {
          ...fields,
          ...request,
          groupId,
          createdById: member.id,
          shares: { create: shares },
        },
        include: expenseInclude,
      });
      await this.activity.record(tx, {
        groupId,
        actorId: member.id,
        type: 'EXPENSE_CREATED',
        subjectId: created.id,
        metadata: { description: created.description, amountCents: created.amountCents },
      });
      return { expense: created, repeated: false };
    });

    if (!repeated) {
      this.notifications.expenseCreated(expense.id);
    }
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

  /** Substitui os dados da despesa e recalcula as partes. */
  async update(
    member: GroupMember,
    expenseId: string,
    { version, ...input }: UpdateExpenseInput,
  ): Promise<Expense> {
    const { groupId } = member;

    const expense = await this.prisma.$transaction(async (tx) => {
      const me = await lockGroupAsMember(tx, member);
      const current = await this.findModifiable(tx, me, expenseId);
      // Com o grupo travado, a versão não muda entre esta checagem e a gravação.
      if (current.version !== version) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'VERSION_CONFLICT',
          'A despesa foi alterada por outra pessoa. Recarregue e tente de novo.',
        );
      }
      // Quem já estava na despesa pode continuar nela, mesmo que tenha saído do grupo.
      const retained = [current.payerId, ...current.shares.map((share) => share.memberId)];
      const { shares, ...fields } = await this.prepare(tx, groupId, input, retained);

      await tx.expenseShare.deleteMany({ where: { expenseId } });
      const updated = await tx.expense.update({
        where: { id: expenseId },
        data: { ...fields, version: { increment: 1 }, shares: { create: shares } },
        include: expenseInclude,
      });
      await this.balances.assertFormerMembersSettled(tx, groupId);

      const changes = describeExpenseChanges(current, updated);
      // Salvar sem mudar nada não é notícia para o feed.
      if (changes.length > 0) {
        await this.activity.record(tx, {
          groupId,
          actorId: member.id,
          type: 'EXPENSE_UPDATED',
          subjectId: expenseId,
          metadata: {
            description: updated.description,
            amountCents: updated.amountCents,
            previous: { description: current.description, amountCents: current.amountCents },
            changes,
          },
        });
      }
      return updated;
    });

    return toExpense(expense, member);
  }

  /** Exclusão lógica: a despesa sai das listas e dos saldos, mas continua no histórico. */
  async remove(member: GroupMember, expenseId: string): Promise<void> {
    const { groupId } = member;

    await this.prisma.$transaction(async (tx) => {
      const me = await lockGroupAsMember(tx, member);
      const { description, amountCents } = await this.findModifiable(tx, me, expenseId);

      await tx.expense.update({ where: { id: expenseId }, data: { deletedAt: new Date() } });
      await this.balances.assertFormerMembersSettled(tx, groupId);
      await this.activity.record(tx, {
        groupId,
        actorId: member.id,
        type: 'EXPENSE_DELETED',
        subjectId: expenseId,
        metadata: { description, amountCents },
      });
    });
  }

  private async findModifiable(
    tx: Prisma.TransactionClient,
    member: GroupMember,
    expenseId: string,
  ) {
    const expense = await this.findActive(tx, member.groupId, expenseId);
    if (!canModifyExpense(member, expense)) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'FORBIDDEN',
        'Só quem lançou a despesa ou um admin pode alterá-la',
      );
    }
    return expense;
  }

  /** A despesa que este envio já criou, se for uma repetição. */
  private async findSent(
    tx: Prisma.TransactionClient,
    createdById: string,
    { clientRequestId, requestHash }: { clientRequestId: string; requestHash: string },
  ) {
    const expense = await tx.expense.findUnique({
      where: { createdById_clientRequestId: { createdById, clientRequestId } },
      include: expenseInclude,
    });
    if (!expense) {
      return null;
    }
    if (expense.requestHash !== requestHash) {
      throw requestIdReused('Esta despesa já tinha sido salva com outros dados. Confira a lista.');
    }
    if (expense.deletedAt) {
      throw requestIdReused('Esta despesa já tinha sido salva e depois foi excluída.');
    }
    return expense;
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

  /**
   * Converte a entrada em colunas, validando os membros e calculando as partes. Só participam
   * membros ativos e os `retainedIds`.
   */
  private async prepare(
    tx: Prisma.TransactionClient,
    groupId: string,
    { split, date, ...fields }: ExpenseData,
    retainedIds: string[] = [],
  ) {
    const members = await tx.groupMember.findMany({
      where: { groupId, OR: [{ leftAt: null }, { id: { in: retainedIds } }] },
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
