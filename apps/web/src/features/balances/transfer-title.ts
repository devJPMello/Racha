import type { Group, Transfer } from '@racha/shared';
import { memberLabel } from '../groups/members';

/** `Você paga Bia Lima`, `Bia Lima paga você`, `Caio paga Bia`. */
export function transferTitle(group: Group, { fromMemberId, toMemberId }: Transfer): string {
  const to = toMemberId === group.myMemberId ? 'você' : memberLabel(group, toMemberId);
  return `${memberLabel(group, fromMemberId)} paga ${to}`;
}

/** Quem paga, quem recebe e os admins podem registrar ou desfazer uma transferência. */
export function canActOn(group: Group, transfer: Transfer): boolean {
  return (
    group.role === 'ADMIN' ||
    transfer.fromMemberId === group.myMemberId ||
    transfer.toMemberId === group.myMemberId
  );
}
