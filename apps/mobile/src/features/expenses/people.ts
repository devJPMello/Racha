import { type Expense, type Group, memberLabel } from '@racha/shared';
import type { Participant } from './split-editor';

/** Quem pode entrar na divisão: membros ativos e quem já está na despesa. */
export function peopleFor(group: Group, expense?: Expense): Participant[] {
  const involved = new Set(
    expense ? [expense.payerId, ...expense.shares.map((share) => share.memberId)] : [],
  );
  return group.members
    .filter((member) => !member.leftAt || involved.has(member.id))
    .map((member) => ({ id: member.id, name: member.name, label: memberLabel(group, member.id) }));
}
