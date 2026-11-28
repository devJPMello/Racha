import type { CreateExpenseInput, Expense } from '@racha/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api/client';
import { queryKeys } from '../../lib/query-keys';
import { usePagedQuery } from '../../lib/use-paged-query';

export const useExpenses = (groupId: string) =>
  usePagedQuery<Expense>(queryKeys.expenses(groupId), `/groups/${groupId}/expenses`);

export const useExpenseQuery = (groupId: string, expenseId: string) =>
  useQuery({
    queryKey: queryKeys.expense(groupId, expenseId),
    queryFn: ({ signal }) => api<Expense>(`/groups/${groupId}/expenses/${expenseId}`, { signal }),
  });

export const createExpense = (groupId: string, body: CreateExpenseInput) =>
  api<Expense>(`/groups/${groupId}/expenses`, { method: 'POST', body });
