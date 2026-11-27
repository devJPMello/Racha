import type {
  AcceptedInvite,
  CreatedInvite,
  GroupMember,
  GroupRole,
  InviteList,
} from '@racha/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api/client';
import { queryKeys } from '../../lib/query-keys';

export const useInvites = (groupId: string) =>
  useQuery({
    queryKey: queryKeys.invites(groupId),
    queryFn: ({ signal }) => api<InviteList>(`/groups/${groupId}/invites`, { signal }),
  });

export const createInvite = (groupId: string) =>
  api<CreatedInvite>(`/groups/${groupId}/invites`, { method: 'POST' });

export const revokeInvite = (groupId: string, inviteId: string) =>
  api<void>(`/groups/${groupId}/invites/${inviteId}`, { method: 'DELETE' });

export const acceptInvite = (token: string) =>
  api<AcceptedInvite>(`/invites/${encodeURIComponent(token)}/accept`, { method: 'POST' });

export const changeRole = (groupId: string, memberId: string, role: GroupRole) =>
  api<GroupMember>(`/groups/${groupId}/members/${memberId}`, { method: 'PATCH', body: { role } });

export const removeMember = (groupId: string, memberId: string) =>
  api<void>(`/groups/${groupId}/members/${memberId}`, { method: 'DELETE' });

export const leaveGroup = (groupId: string) =>
  api<void>(`/groups/${groupId}/leave`, { method: 'POST' });
