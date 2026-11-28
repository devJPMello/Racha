import type { Group, GroupBalances, GroupSummary } from '@racha/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api/client';
import { queryKeys } from '../../lib/query-keys';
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
