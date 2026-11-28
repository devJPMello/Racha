import {
  type CreateSettlementInput,
  type PixCharge,
  queryKeys,
  type Settlement,
} from '@racha/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api/client';
import { usePagedQuery } from '../../lib/use-paged-query';

export const useSettlements = (groupId: string) =>
  usePagedQuery<Settlement>(queryKeys.settlements(groupId), `/groups/${groupId}/settlements`);

export const createSettlement = (groupId: string, body: CreateSettlementInput) =>
  api<Settlement>(`/groups/${groupId}/settlements`, { method: 'POST', body });

export const deleteSettlement = (groupId: string, settlementId: string) =>
  api<void>(`/groups/${groupId}/settlements/${settlementId}`, { method: 'DELETE' });

interface PixQuery {
  fromMemberId: string;
  toMemberId: string;
  amountCents: number;
}

export const usePixCharge = (groupId: string, query: PixQuery, enabled: boolean) =>
  useQuery({
    queryKey: queryKeys.pix(groupId, query),
    queryFn: ({ signal }) =>
      api<PixCharge>(`/groups/${groupId}/pix`, { query: { ...query }, signal }),
    enabled,
  });
