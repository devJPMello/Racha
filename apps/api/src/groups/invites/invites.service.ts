import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type AcceptedInvite,
  type CreatedInvite,
  INVITE_TTL_DAYS,
  type InviteList,
  type InvitePreview,
} from '@racha/shared';
import { ActivityService } from '../../activity/activity.service';
import { AppException } from '../../common/errors/app.exception';
import { generateToken, hashToken } from '../../common/opaque-token';
import type { Env } from '../../config/env';
import type { GroupMember, Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { lockGroup, lockGroupAsMember } from '../lock-group';

const INVITE_TTL_MS = INVITE_TTL_DAYS * 24 * 60 * 60 * 1000;

/** Um convite vale enquanto não vence, não é revogado e quem o criou continua no grupo. */
function activeInvites(): Prisma.GroupInviteWhereInput {
  return { revokedAt: null, expiresAt: { gt: new Date() }, createdBy: { leftAt: null } };
}

function inviteNotFound(): AppException {
  return new AppException(
    HttpStatus.NOT_FOUND,
    'INVITE_NOT_FOUND',
    'Convite inválido ou expirado. Peça um novo link.',
  );
}

@Injectable()
export class InvitesService {
  private readonly webUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    config: ConfigService<Env, true>,
  ) {
    this.webUrl = config.get('WEB_URL', { infer: true }).replace(/\/+$/, '');
  }

  async create(member: GroupMember): Promise<CreatedInvite> {
    const token = generateToken();
    const invite = await this.prisma.$transaction(async (tx) => {
      // Impede que alguém crie um convite enquanto está sendo removido.
      const current = await lockGroupAsMember(tx, member);
      return tx.groupInvite.create({
        data: {
          groupId: current.groupId,
          createdById: current.id,
          tokenHash: hashToken(token),
          expiresAt: new Date(Date.now() + INVITE_TTL_MS),
        },
      });
    });

    return {
      id: invite.id,
      token,
      url: `${this.webUrl}/invite/${token}`,
      expiresAt: invite.expiresAt.toISOString(),
    };
  }

  async list(member: GroupMember): Promise<InviteList> {
    const invites = await this.prisma.groupInvite.findMany({
      where: { ...activeInvites(), groupId: member.groupId },
      orderBy: { id: 'desc' },
      include: { createdBy: { include: { user: { select: { name: true } } } } },
    });

    return {
      items: invites.map((invite) => ({
        id: invite.id,
        createdAt: invite.createdAt.toISOString(),
        expiresAt: invite.expiresAt.toISOString(),
        createdBy: { memberId: invite.createdById, name: invite.createdBy.user.name },
        canRevoke: canRevoke(member, invite.createdById),
      })),
    };
  }

  /** Revogar um convite já revogado não faz nada. */
  async revoke(member: GroupMember, inviteId: string): Promise<void> {
    const invite = await this.prisma.groupInvite.findFirst({
      where: { id: inviteId, groupId: member.groupId },
    });
    if (!invite) {
      throw inviteNotFound();
    }
    if (!canRevoke(member, invite.createdById)) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'FORBIDDEN',
        'Só quem criou o convite ou um admin pode revogá-lo',
      );
    }
    await this.prisma.groupInvite.updateMany({
      where: { id: invite.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async preview(token: string): Promise<InvitePreview> {
    const invite = await this.prisma.groupInvite.findFirst({
      where: { ...activeInvites(), tokenHash: hashToken(token) },
      include: {
        createdBy: { include: { user: { select: { name: true } } } },
        group: {
          include: { _count: { select: { members: { where: { leftAt: null } } } } },
        },
      },
    });
    if (!invite) {
      throw inviteNotFound();
    }

    return {
      group: { name: invite.group.name, memberCount: invite.group._count.members },
      invitedBy: invite.createdBy.user.name,
      expiresAt: invite.expiresAt.toISOString(),
    };
  }

  /** Entra no grupo. Quem já participa recebe a própria participação, sem efeito. */
  async accept(userId: string, token: string): Promise<AcceptedInvite> {
    const where = { ...activeInvites(), tokenHash: hashToken(token) };
    const found = await this.prisma.groupInvite.findFirst({ where, select: { groupId: true } });
    if (!found) {
      throw inviteNotFound();
    }
    const { groupId } = found;

    return this.prisma.$transaction(async (tx) => {
      await lockGroup(tx, groupId);
      // Conferido de novo: o convite pode ter sido revogado enquanto esperávamos o grupo.
      if (!(await tx.groupInvite.findFirst({ where, select: { id: true } }))) {
        throw inviteNotFound();
      }

      const existing = await tx.groupMember.findUnique({
        where: { groupId_userId: { groupId, userId } },
      });
      if (existing && !existing.leftAt) {
        return { groupId, memberId: existing.id };
      }

      // Quem volta reaproveita a participação (e o histórico), como membro comum.
      const member = existing
        ? await tx.groupMember.update({
            where: { id: existing.id },
            data: { leftAt: null, role: 'MEMBER' },
          })
        : await tx.groupMember.create({ data: { groupId, userId } });

      const { name } = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      await this.activity.record(tx, {
        groupId,
        actorId: member.id,
        type: 'MEMBER_JOINED',
        subjectId: member.id,
        metadata: { name },
      });

      return { groupId, memberId: member.id };
    });
  }
}

function canRevoke(member: GroupMember, createdById: string): boolean {
  return member.role === 'ADMIN' || member.id === createdById;
}
