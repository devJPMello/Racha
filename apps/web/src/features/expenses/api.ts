import type { CreateExpenseInput, Expense, UpdateExpenseInput } from '@racha/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api/client';
import { queryKeys } from '../../lib/query-keys';
import { usePagedQuery } from '../../lib/use-paged-query';

export const useExpenses = (groupId: string) =>
  usePagedQuery<Expense>(queryKeys.expenses(groupId), `/groups/${groupId}/expenses`);

export const useExpenseQuery = (groupId: string, expenseId: string | undefined) =>
  useQuery({
    queryKey: queryKeys.expense(groupId, expenseId ?? ''),
    queryFn: ({ signal }) => api<Expense>(`/groups/${groupId}/expenses/${expenseId}`, { signal }),
    enabled: expenseId !== undefined,
    // Quem está editando não deve ter o formulário trocado por baixo.
    refetchOnWindowFocus: false,
  });

export const createExpense = (groupId: string, body: CreateExpenseInput) =>
  api<Expense>(`/groups/${groupId}/expenses`, { method: 'POST', body });

export const updateExpense = (groupId: string, expenseId: string, body: UpdateExpenseInput) =>
  api<Expense>(`/groups/${groupId}/expenses/${expenseId}`, { method: 'PUT', body });

export const deleteExpense = (groupId: string, expenseId: string) =>
  api<void>(`/groups/${groupId}/expenses/${expenseId}`, { method: 'DELETE' });
