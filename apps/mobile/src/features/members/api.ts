import {
  type AcceptedInvite,
  type CreatedInvite,
  type GroupMember,
  type GroupRole,
  type InviteList,
  type InvitePreview,
  queryKeys,
} from '@racha/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api/client';

export const useInvites = (groupId: string) =>
  useQuery({
    queryKey: queryKeys.invites(groupId),
    queryFn: ({ signal }) => api<InviteList>(`/groups/${groupId}/invites`, { signal }),
  });

export const createInvite = (groupId: string) =>
  api<CreatedInvite>(`/groups/${groupId}/invites`, { method: 'POST' });

export const revokeInvite = (groupId: string, inviteId: string) =>
  api<void>(`/groups/${groupId}/invites/${inviteId}`, { method: 'DELETE' });

/** A prévia é pública: funciona antes de a pessoa entrar. */
export const useInvitePreview = (token: string) =>
  useQuery({
    queryKey: queryKeys.invitePreview(token),
    queryFn: ({ signal }) =>
      api<InvitePreview>(`/invites/${encodeURIComponent(token)}`, { signal }),
  });

export const acceptInvite = (token: string) =>
  api<AcceptedInvite>(`/invites/${encodeURIComponent(token)}/accept`, { method: 'POST' });

export const changeRole = (groupId: string, memberId: string, role: GroupRole) =>
  api<GroupMember>(`/groups/${groupId}/members/${memberId}`, { method: 'PATCH', body: { role } });

export const removeMember = (groupId: string, memberId: string) =>
  api<void>(`/groups/${groupId}/members/${memberId}`, { method: 'DELETE' });

export const leaveGroup = (groupId: string) =>
  api<void>(`/groups/${groupId}/leave`, { method: 'POST' });
