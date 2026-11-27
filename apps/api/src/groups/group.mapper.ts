import type { Group, GroupMember, GroupSummary } from '@racha/shared';
import type { Prisma, Group as GroupRecord } from '../generated/prisma/client';

/** Do usuário, só o necessário para exibir o membro. */
export const memberInclude = {
  user: { select: { name: true, pixKey: true } },
} satisfies Prisma.GroupMemberInclude;

/** Ordem estável dos membros. */
export const memberOrder = [
  { joinedAt: 'asc' },
  { id: 'asc' },
] satisfies Prisma.GroupMemberOrderByWithRelationInput[];

type MemberRecord = Prisma.GroupMemberGetPayload<{ include: typeof memberInclude }>;

export function toGroupMember(member: MemberRecord): GroupMember {
  return {
    id: member.id,
    userId: member.userId,
    name: member.user.name,
    role: member.role,
    joinedAt: member.joinedAt.toISOString(),
    leftAt: member.leftAt?.toISOString() ?? null,
    hasPixKey: member.user.pixKey !== null,
  };
}

function baseFields(group: GroupRecord) {
  return {
    id: group.id,
    name: group.name,
    description: group.description,
    createdAt: group.createdAt.toISOString(),
  };
}

export function toGroupSummary(
  group: GroupRecord,
  viewer: Pick<GroupSummary, 'role' | 'myBalanceCents'>,
  memberCount: number,
): GroupSummary {
  return { ...baseFields(group), ...viewer, memberCount };
}

export function toGroup(
  group: GroupRecord & { members: MemberRecord[] },
  me: { id: string; role: Group['role'] },
): Group {
  return {
    ...baseFields(group),
    role: me.role,
    myMemberId: me.id,
    members: group.members.map(toGroupMember),
  };
}
