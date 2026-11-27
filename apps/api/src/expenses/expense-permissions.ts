import type { GroupRole } from '@racha/shared';

/** Só quem lançou a despesa ou um admin do grupo pode editá-la ou excluí-la. */
export function canModifyExpense(
  member: { id: string; role: GroupRole },
  expense: { createdById: string },
): boolean {
  return member.role === 'ADMIN' || member.id === expense.createdById;
}
