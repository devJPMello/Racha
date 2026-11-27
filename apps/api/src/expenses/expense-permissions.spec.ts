import { canModifyExpense } from './expense-permissions';

describe('canModifyExpense', () => {
  const expense = { createdById: 'autor' };

  it.each([
    ['o autor', { id: 'autor', role: 'MEMBER' as const }, true],
    ['um admin', { id: 'outro', role: 'ADMIN' as const }, true],
    ['outro membro', { id: 'outro', role: 'MEMBER' as const }, false],
  ])('avalia %s', (_who, member, expected) => {
    expect(canModifyExpense(member, expense)).toBe(expected);
  });
});
