import { type Group, type GroupMember } from './groups.js';

/** Nome de um membro para exibição: "Você", ou o nome, indicando quem já saiu. */
export function memberLabel(group: Group, memberId: string): string {
  if (memberId === group.myMemberId) return 'Você';
  const member = group.members.find((item) => item.id === memberId);
  if (!member) return 'Alguém';
  return member.leftAt ? `${member.name} (saiu)` : member.name;
}

export const activeMembers = (group: Group): GroupMember[] =>
  group.members.filter((member) => !member.leftAt);
