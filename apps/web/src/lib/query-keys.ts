/**
 * Chaves do cache. Tudo o que pertence a grupos começa com `groups`, então uma alteração
 * invalida de uma vez a lista, o grupo e os saldos, sem esquecer nenhum.
 */
export const queryKeys = {
  groups: ['groups'] as const,
  groupList: () => ['groups', 'list'] as const,
  group: (groupId: string) => ['groups', groupId, 'detail'] as const,
  expenses: (groupId: string) => ['groups', groupId, 'expenses'] as const,
  expense: (groupId: string, expenseId: string) =>
    ['groups', groupId, 'expense', expenseId] as const,
  balances: (groupId: string) => ['groups', groupId, 'balances'] as const,
  settlements: (groupId: string) => ['groups', groupId, 'settlements'] as const,
  pix: (groupId: string, query: object) => ['groups', groupId, 'pix', query] as const,
  invites: (groupId: string) => ['groups', groupId, 'invites'] as const,
  invitePreview: (token: string) => ['invites', token] as const,
};
