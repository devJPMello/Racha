/** Tudo sobre grupos fica sob a mesma raiz: uma alteração invalida o que for preciso. */
export const queryKeys = {
  /** Fora de `groups`: atualizar os grupos não registra o aparelho de novo. */
  pushRegistration: ['push-registration'] as const,
  groups: ['groups'] as const,
  groupList: () => ['groups', 'list'] as const,
  group: (groupId: string) => ['groups', groupId] as const,
  balances: (groupId: string) => ['groups', groupId, 'balances'] as const,
  expenses: (groupId: string) => ['groups', groupId, 'expenses'] as const,
  expense: (groupId: string, expenseId: string) =>
    ['groups', groupId, 'expenses', expenseId] as const,
};
