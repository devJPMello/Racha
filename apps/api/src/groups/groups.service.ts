import { Injectable } from '@nestjs/common';
import type {
  CreateGroupInput,
  Group,
  GroupSummary,
  Page,
  PaginationQuery,
  UpdateGroupInput,
} from '@racha/shared';
import { z } from 'zod';
import { ActivityService } from '../activity/activity.service';
import { BalancesService } from '../balances/balances.service';
import { invalidCursor, toPage } from '../common/pagination';
import type { GroupMember } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { memberInclude, memberOrder, toGroup, toGroupSummary } from './group.mapper';

@Injectable()
export class GroupsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
    private readonly balances: BalancesService,
  ) {}

  /** Cria o grupo tendo o autor como admin. */
  async create(userId: string, input: CreateGroupInput): Promise<Group> {
    const membership = await this.prisma.$transaction(async (tx) => {
      const group = await tx.group.create({ data: input });
      const admin = await tx.groupMember.create({
        data: { groupId: group.id, userId, role: 'ADMIN' },
      });
      await this.activity.record(tx, {
        groupId: group.id,
        actorId: admin.id,
        type: 'GROUP_CREATED',
        metadata: { name: group.name },
      });
      return admin;
    });

    return this.get(membership);
  }

  /** Grupos em que o usuário participa, dos mais novos para os mais antigos. */
  async list(userId: string, { cursor, limit }: PaginationQuery): Promise<Page<GroupSummary>> {
    // O id é um UUID v7, ordenável pela data de criação.
    if (cursor !== undefined && !z.uuid().safeParse(cursor).success) {
      throw invalidCursor();
    }

    return this.balances.snapshot(async (tx) => {
      const groups = await tx.group.findMany({
        where: {
          id: cursor ? { lt: cursor } : undefined,
          members: { some: { userId, leftAt: null } },
        },
        orderBy: { id: 'desc' },
        take: limit + 1,
        include: {
          members: { where: { userId }, select: { id: true, role: true } },
          _count: { select: { members: { where: { leftAt: null } } } },
        },
      });
      const myBalances = await this.balances.balancesOf(
        tx,
        groups.map((group) => group.members[0]!.id),
      );

      return toPage(
        groups,
        limit,
        (group) => {
          const { id, role } = group.members[0]!;
          return toGroupSummary(
            group,
            { role, myBalanceCents: myBalances.get(id)! },
            group._count.members,
          );
        },
        (group) => group.id,
      );
    });
  }

  async get(membership: GroupMember): Promise<Group> {
    const group = await this.prisma.group.findUniqueOrThrow({
      where: { id: membership.groupId },
      include: { members: { include: memberInclude, orderBy: memberOrder } },
    });
    return toGroup(group, membership);
  }

  async update(membership: GroupMember, input: UpdateGroupInput): Promise<Group> {
    await this.prisma.$transaction(async (tx) => {
      const group = await tx.group.update({ where: { id: membership.groupId }, data: input });
      await this.activity.record(tx, {
        groupId: group.id,
        actorId: membership.id,
        type: 'GROUP_UPDATED',
        metadata: { name: group.name },
      });
    });

    return this.get(membership);
  }
}
