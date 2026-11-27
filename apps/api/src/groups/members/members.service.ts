import { HttpStatus, Injectable } from '@nestjs/common';
import type { GroupMember as GroupMemberDto, GroupRole } from '@racha/shared';
import { ActivityService } from '../../activity/activity.service';
import { BalancesService } from '../../balances/balances.service';
import { AppException } from '../../common/errors/app.exception';
import type { GroupMember, Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { memberInclude, toGroupMember } from '../group.mapper';
import { lockGroupAsMember } from '../lock-group';

@Injectable()
export class MembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly balances: BalancesService,
    private readonly activity: ActivityService,
  ) {}

  /**
   * Sai do grupo. Exige saldo zero. O último admin precisa promover alguém antes, a menos que
   * seja o único membro.
   */
  async leave(member: GroupMember): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const me = await lockGroupAsMember(tx, member);
      const { user } = await this.findActive(tx, me.groupId, me.id);

      if (me.role === 'ADMIN' && (await this.countActive(tx, me.groupId, me.id)) > 0) {
        await this.assertAnotherAdmin(tx, me.groupId, me.id);
      }
      await this.assertSettled(tx, me, 'Zere o seu saldo antes de sair do grupo');

      await this.deactivate(tx, me.id);
      // Os convites que a pessoa criou deixam de valer, mesmo que ela volte.
      await this.revokeInvites(tx, { groupId: me.groupId, createdById: me.id });
      await this.activity.record(tx, {
        groupId: me.groupId,
        actorId: me.id,
        type: 'MEMBER_LEFT',
        subjectId: me.id,
        metadata: { name: user.name },
      });
    });
  }

  /**
   * Remove outra pessoa. Exige saldo zero e revoga todos os convites do grupo, para que ela não
   * volte por um link que já tinha.
   */
  async remove(member: GroupMember, targetId: string): Promise<void> {
    if (targetId === member.id) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'BAD_REQUEST',
        'Para sair do grupo, use a opção de sair',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      const admin = await this.lockAsAdmin(tx, member);
      const target = await this.findActive(tx, admin.groupId, targetId);
      const { name } = target.user;
      await this.assertSettled(tx, target, `${name} precisa zerar o saldo antes de sair do grupo`);

      await this.deactivate(tx, target.id);
      await this.revokeInvites(tx, { groupId: admin.groupId });
      await this.activity.record(tx, {
        groupId: admin.groupId,
        actorId: admin.id,
        type: 'MEMBER_REMOVED',
        subjectId: target.id,
        metadata: { name },
      });
    });
  }

  async changeRole(
    member: GroupMember,
    targetId: string,
    role: GroupRole,
  ): Promise<GroupMemberDto> {
    return this.prisma.$transaction(async (tx) => {
      const admin = await this.lockAsAdmin(tx, member);
      const target = await this.findActive(tx, admin.groupId, targetId);
      if (target.role === role) {
        return toGroupMember(target);
      }
      if (target.role === 'ADMIN') {
        await this.assertAnotherAdmin(tx, admin.groupId, target.id);
      }

      const updated = await tx.groupMember.update({
        where: { id: target.id },
        data: { role },
        include: memberInclude,
      });
      await this.activity.record(tx, {
        groupId: admin.groupId,
        actorId: admin.id,
        type: 'MEMBER_ROLE_CHANGED',
        subjectId: target.id,
        metadata: { name: target.user.name, role },
      });
      return toGroupMember(updated);
    });
  }

  private async lockAsAdmin(tx: Prisma.TransactionClient, member: GroupMember) {
    const current = await lockGroupAsMember(tx, member);
    if (current.role !== 'ADMIN') {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'FORBIDDEN',
        'Apenas admins do grupo podem fazer isso',
      );
    }
    return current;
  }

  private async findActive(tx: Prisma.TransactionClient, groupId: string, memberId: string) {
    const member = await tx.groupMember.findFirst({
      where: { id: memberId, groupId, leftAt: null },
      include: memberInclude,
    });
    if (!member) {
      throw new AppException(HttpStatus.NOT_FOUND, 'MEMBER_NOT_FOUND', 'Membro não encontrado');
    }
    return member;
  }

  private countActive(tx: Prisma.TransactionClient, groupId: string, exceptId: string) {
    return tx.groupMember.count({ where: { groupId, leftAt: null, id: { not: exceptId } } });
  }

  private async assertAnotherAdmin(
    tx: Prisma.TransactionClient,
    groupId: string,
    exceptId: string,
  ): Promise<void> {
    const admins = await tx.groupMember.count({
      where: { groupId, leftAt: null, role: 'ADMIN', id: { not: exceptId } },
    });
    if (admins === 0) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'LAST_ADMIN',
        'O grupo precisa de um admin. Promova outra pessoa antes.',
      );
    }
  }

  private async assertSettled(
    tx: Prisma.TransactionClient,
    member: GroupMember,
    message: string,
  ): Promise<void> {
    const balances = await this.balances.compute(tx, member.groupId);
    if (balances.find((b) => b.memberId === member.id)?.balanceCents !== 0) {
      throw new AppException(HttpStatus.CONFLICT, 'MEMBER_HAS_BALANCE', message);
    }
  }

  /** A saída é lógica: o histórico da pessoa permanece. */
  private async deactivate(tx: Prisma.TransactionClient, memberId: string): Promise<void> {
    await tx.groupMember.update({ where: { id: memberId }, data: { leftAt: new Date() } });
  }

  private async revokeInvites(
    tx: Prisma.TransactionClient,
    where: Prisma.GroupInviteWhereInput,
  ): Promise<void> {
    await tx.groupInvite.updateMany({
      where: { ...where, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
