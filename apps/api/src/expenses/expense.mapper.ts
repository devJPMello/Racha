import type { Expense } from '@racha/shared';
import type { GroupMember, Prisma } from '../generated/prisma/client';
import { canModifyExpense } from './expense-permissions';

export const expenseInclude = {
  shares: { orderBy: [{ member: { joinedAt: 'asc' } }, { memberId: 'asc' }] },
} satisfies Prisma.ExpenseInclude;

export type ExpenseRecord = Prisma.ExpenseGetPayload<{ include: typeof expenseInclude }>;

export function toExpense(expense: ExpenseRecord, viewer: GroupMember): Expense {
  return {
    id: expense.id,
    groupId: expense.groupId,
    description: expense.description,
    amountCents: expense.amountCents,
    date: expense.date.toISOString().slice(0, 10),
    category: expense.category,
    splitType: expense.splitType,
    payerId: expense.payerId,
    createdById: expense.createdById,
    version: expense.version,
    createdAt: expense.createdAt.toISOString(),
    updatedAt: expense.updatedAt.toISOString(),
    shares: expense.shares.map(({ memberId, amountCents, inputValue }) => ({
      memberId,
      amountCents,
      inputValue,
    })),
    canEdit: canModifyExpense(viewer, expense),
  };
}
