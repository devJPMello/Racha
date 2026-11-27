import type { Settlement } from '@racha/shared';
import type { GroupMember, Settlement as SettlementRecord } from '../generated/prisma/client';
import { canActOnTransfer } from './transfer-rules';

export function toSettlement(record: SettlementRecord, viewer: GroupMember): Settlement {
  return {
    id: record.id,
    groupId: record.groupId,
    fromMemberId: record.fromMemberId,
    toMemberId: record.toMemberId,
    createdById: record.createdById,
    amountCents: record.amountCents,
    note: record.note,
    paidAt: record.paidAt.toISOString(),
    canDelete: canActOnTransfer(viewer, record),
  };
}
