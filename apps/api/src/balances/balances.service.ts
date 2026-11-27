import { HttpStatus, Injectable } from '@nestjs/common';
import type { GroupBalances, MemberBalance } from '@racha/shared';
import { AppException } from '../common/errors/app.exception';
import { Prisma } from '../generated/prisma/client';
import { memberOrder } from '../groups/group.mapper';
import { PrismaService } from '../prisma/prisma.service';
import { DebtSimplificationService } from './debt-simplification.service';

interface Sum {
  memberId: string;
  amountCents: number | null;
}

const toMap = (sums: Sum[]) => new Map(sums.map((s) => [s.memberId, s.amountCents ?? 0]));

/** Os quatro totais de que um saldo é feito, por membro. */
interface Totals {
  paid: Map<string, number>;
  share: Map<string, number>;
  sent: Map<string, number>;
  received: Map<string, number>;
}

function totalsOf(memberId: string, totals: Totals) {
  const paidCents = totals.paid.get(memberId) ?? 0;
  const shareCents = totals.share.get(memberId) ?? 0;
  const sentCents = totals.sent.get(memberId) ?? 0;
  const receivedCents = totals.received.get(memberId) ?? 0;

  return {
    paidCents,
    shareCents,
    sentCents,
    receivedCents,
    balanceCents: paidCents - shareCents + sentCents - receivedCents,
  };
}

/**
 * Os saldos não são armazenados: são calculados a partir das despesas e quitações não excluídas,
 * que são a única fonte da verdade.
 */
@Injectable()
export class BalancesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly simplification: DebtSimplificationService,
  ) {}

  async get(groupId: string): Promise<GroupBalances> {
    const members = await this.snapshot((tx) => this.compute(tx, groupId));
    return { members, ...this.simplification.simplify(members) };
  }

  /**
   * Executa leituras sobre um retrato consistente do banco. Sem isso, uma despesa gravada entre
   * duas consultas faria os saldos não somarem zero.
   */
  snapshot<T>(read: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(read, {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
    });
  }

  /**
   * Quem saiu do grupo precisa continuar com saldo zero, porque não tem como pagar nem receber.
   * Chame depois de alterar o histórico, na mesma transação: o erro desfaz a alteração.
   */
  async assertFormerMembersSettled(tx: Prisma.TransactionClient, groupId: string): Promise<void> {
    const balances = await this.compute(tx, groupId);
    const affected = balances.filter((m) => !m.active && m.balanceCents !== 0);

    if (affected.length > 0) {
      const names = affected.map((m) => m.name).join(', ');
      throw new AppException(
        HttpStatus.CONFLICT,
        'FORMER_MEMBER_BALANCE',
        `Essa alteração mudaria o saldo de quem já saiu do grupo (${names}). ` +
          'Convide a pessoa de volta antes de alterar.',
      );
    }
  }

  /**
   * Saldos de todos os membros, inclusive quem saiu, na transação informada. Para decidir uma
   * gravação com base neles, trave o grupo antes (`lockGroup`).
   */
  async compute(tx: Prisma.TransactionClient, groupId: string): Promise<MemberBalance[]> {
    // Uma consulta de cada vez: a transação usa uma única conexão.
    const members = await tx.groupMember.findMany({
      where: { groupId },
      orderBy: memberOrder,
      include: { user: { select: { name: true } } },
    });
    const totals = await this.totals(
      tx,
      members.map((member) => member.id),
    );

    return members.map((member) => ({
      memberId: member.id,
      name: member.user.name,
      active: member.leftAt === null,
      ...totalsOf(member.id, totals),
    }));
  }

  /**
   * Saldo de participações de grupos diferentes (as de um usuário, por exemplo), com o mesmo
   * número de consultas para qualquer quantidade.
   */
  async balancesOf(
    tx: Prisma.TransactionClient,
    memberIds: string[],
  ): Promise<Map<string, number>> {
    const totals = await this.totals(tx, memberIds);
    return new Map(memberIds.map((id) => [id, totalsOf(id, totals).balanceCents]));
  }

  /** Soma despesas e quitações não excluídas. Cada participação pertence a um único grupo. */
  private async totals(tx: Prisma.TransactionClient, memberIds: string[]): Promise<Totals> {
    const ids = { in: memberIds };
    const paid = await tx.expense.groupBy({
      by: ['payerId'],
      where: { payerId: ids, deletedAt: null },
      _sum: { amountCents: true },
    });
    const shares = await tx.expenseShare.groupBy({
      by: ['memberId'],
      where: { memberId: ids, expense: { deletedAt: null } },
      _sum: { amountCents: true },
    });
    const sent = await tx.settlement.groupBy({
      by: ['fromMemberId'],
      where: { fromMemberId: ids, deletedAt: null },
      _sum: { amountCents: true },
    });
    const received = await tx.settlement.groupBy({
      by: ['toMemberId'],
      where: { toMemberId: ids, deletedAt: null },
      _sum: { amountCents: true },
    });

    return {
      paid: toMap(paid.map((r) => ({ memberId: r.payerId, ...r._sum }))),
      share: toMap(shares.map((r) => ({ memberId: r.memberId, ...r._sum }))),
      sent: toMap(sent.map((r) => ({ memberId: r.fromMemberId, ...r._sum }))),
      received: toMap(received.map((r) => ({ memberId: r.toMemberId, ...r._sum }))),
    };
  }
}
