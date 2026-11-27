import type { CreateSettlementInput, GroupBalances, Settlement } from '@racha/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api/client';
import { queryKeys } from '../../lib/query-keys';
import { usePagedQuery } from '../../lib/use-paged-query';

export const useBalances = (groupId: string) =>
  useQuery({
    queryKey: queryKeys.balances(groupId),
    queryFn: ({ signal }) => api<GroupBalances>(`/groups/${groupId}/balances`, { signal }),
  });

export const useSettlements = (groupId: string) =>
  usePagedQuery<Settlement>(queryKeys.settlements(groupId), `/groups/${groupId}/settlements`);

export const createSettlement = (groupId: string, body: CreateSettlementInput) =>
  api<Settlement>(`/groups/${groupId}/settlements`, { method: 'POST', body });

export const deleteSettlement = (groupId: string, settlementId: string) =>
  api<void>(`/groups/${groupId}/settlements/${settlementId}`, { method: 'DELETE' });
