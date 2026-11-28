import {
  type CreateGroupInput,
  type Group,
  type GroupBalances,
  type GroupSummary,
  queryKeys,
  type UpdateGroupInput,
} from '@racha/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api/client';
import { usePagedQuery } from '../../lib/use-paged-query';

export const useGroups = () => usePagedQuery<GroupSummary>(queryKeys.groupList(), '/groups');

export const useGroupQuery = (groupId: string) =>
  useQuery({
    queryKey: queryKeys.group(groupId),
    queryFn: ({ signal }) => api<Group>(`/groups/${groupId}`, { signal }),
  });

export const useBalances = (groupId: string) =>
  useQuery({
    queryKey: queryKeys.balances(groupId),
    queryFn: ({ signal }) => api<GroupBalances>(`/groups/${groupId}/balances`, { signal }),
  });

/** Qualquer alteração em um grupo: depois dela, os dados de grupos são recarregados. */
export function useGroupMutation<Input, Output>(mutationFn: (input: Input) => Promise<Output>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn,
    // Mesmo na falha: o servidor pode ter salvo, ou a tela está desatualizada.
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.groups }),
  });
}

export const createGroup = (body: CreateGroupInput) =>
  api<Group>('/groups', { method: 'POST', body });

export const updateGroup = (groupId: string, body: UpdateGroupInput) =>
  api<Group>(`/groups/${groupId}`, { method: 'PATCH', body });
