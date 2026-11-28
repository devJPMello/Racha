import { HttpStatus, Injectable } from '@nestjs/common';
import type { CreateSettlementInput, Page, PaginationQuery, Settlement } from '@racha/shared';
import { z } from 'zod';
import { ActivityService } from '../activity/activity.service';
import { BalancesService } from '../balances/balances.service';
import { AppException } from '../common/errors/app.exception';
import { invalidCursor, toPage } from '../common/pagination';
import type { GroupMember } from '../generated/prisma/client';
import { lockGroupAsMember } from '../groups/lock-group';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { toSettlement } from './settlement.mapper';
import { canActOnTransfer } from './transfer-rules';
import { TransferValidator } from './transfer-validator';

@Injectable()
export class SettlementsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly transfers: TransferValidator,
    private readonly balances: BalancesService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Registra que um pagamento foi feito. O app não movimenta dinheiro. */
  async create(member: GroupMember, input: CreateSettlementInput): Promise<Settlement> {
    const { groupId } = member;

    const settlement = await this.prisma.$transaction(async (tx) => {
      // Com o grupo travado, dois registros simultâneos não quitam a mesma dívida duas vezes.
      const me = await lockGroupAsMember(tx, member);
      const { from, to } = await this.transfers.assertAllowed(tx, me, input);

      const created = await tx.settlement.create({
        data: { ...input, groupId, createdById: member.id },
      });
      await this.activity.record(tx, {
        groupId,
        actorId: member.id,
        type: 'SETTLEMENT_CREATED',
        subjectId: created.id,
        metadata: { fromName: from.name, toName: to.name, amountCents: created.amountCents },
      });
      return created;
    });

    this.notifications.settlementCreated(settlement.id);
    return toSettlement(settlement, member);
  }

  /** Das mais recentes para as mais antigas. Quitações desfeitas não aparecem. */
  async list(member: GroupMember, { cursor, limit }: PaginationQuery): Promise<Page<Settlement>> {
    if (cursor !== undefined && !z.uuid().safeParse(cursor).success) {
      throw invalidCursor();
    }

    const settlements = await this.prisma.settlement.findMany({
      where: {
        groupId: member.groupId,
        deletedAt: null,
        // O id é um UUID v7, na mesma ordem do registro.
        id: cursor ? { lt: cursor } : undefined,
      },
      orderBy: { id: 'desc' },
      take: limit + 1,
    });

    return toPage(
      settlements,
      limit,
      (settlement) => toSettlement(settlement, member),
      (settlement) => settlement.id,
    );
  }

  /** Desfaz uma quitação (exclusão lógica): a dívida volta a existir. */
  async remove(member: GroupMember, settlementId: string): Promise<void> {
    const { groupId } = member;

    await this.prisma.$transaction(async (tx) => {
      const me = await lockGroupAsMember(tx, member);

      const nameOf = { select: { user: { select: { name: true } } } };
      const settlement = await tx.settlement.findFirst({
        where: { id: settlementId, groupId, deletedAt: null },
        include: { from: nameOf, to: nameOf },
      });
      if (!settlement) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'SETTLEMENT_NOT_FOUND',
          'Quitação não encontrada',
        );
      }
      if (!canActOnTransfer(me, settlement)) {
        throw new AppException(
          HttpStatus.FORBIDDEN,
          'FORBIDDEN',
          'Só quem pagou, quem recebeu ou um admin pode desfazer',
        );
      }

      await tx.settlement.update({
        where: { id: settlementId },
        data: { deletedAt: new Date() },
      });
      await this.balances.assertFormerMembersSettled(tx, groupId);
      await this.activity.record(tx, {
        groupId,
        actorId: member.id,
        type: 'SETTLEMENT_DELETED',
        subjectId: settlementId,
        metadata: {
          fromName: settlement.from.user.name,
          toName: settlement.to.user.name,
          amountCents: settlement.amountCents,
        },
      });
    });
  }
}
