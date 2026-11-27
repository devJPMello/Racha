import type { GroupRole } from '@racha/shared';

/** Quem paga, quem recebe e os admins podem registrar, desfazer ou cobrar uma transferência. */
export function canActOnTransfer(
  member: { id: string; role: GroupRole },
  transfer: { fromMemberId: string; toMemberId: string },
): boolean {
  return (
    member.role === 'ADMIN' ||
    member.id === transfer.fromMemberId ||
    member.id === transfer.toMemberId
  );
}

/**
 * Maior valor que uma pessoa pode pagar a outra: não ultrapassa o que a primeira deve nem o que
 * a segunda tem a receber, então uma quitação nunca inverte um saldo.
 */
export function maxTransferCents(fromBalanceCents: number, toBalanceCents: number): number {
  return Math.max(0, Math.min(-fromBalanceCents, toBalanceCents));
}
