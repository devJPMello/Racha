import {
  CATEGORY_LABELS,
  type Expense,
  formatCents,
  formatDay,
  type Group,
  memberLabel,
} from '@racha/shared';
import { Plus, ReceiptText } from 'lucide-react';
import { Link } from 'react-router';
import { LoadError } from '../../components/ui/alert';
import { buttonClasses } from '../../components/ui/button-classes';
import { CategoryIcon } from '../../components/ui/category-icon';
import { EmptyState, linkCardClasses, LoadMore } from '../../components/ui/card';
import { PageSpinner } from '../../components/ui/spinner';
import { cx } from '../../lib/cx';
import { useGroup } from '../groups/use-group';
import { useExpenses } from './api';

function ExpenseItem({ group, expense }: { group: Group; expense: Expense }) {
  const myShare = expense.shares.find((share) => share.memberId === group.myMemberId);

  return (
    <li>
      <Link
        to={`despesas/${expense.id}`}
        className={cx(linkCardClasses, 'flex h-full gap-3 p-3.5')}
      >
        <CategoryIcon category={expense.category} />
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-3">
            <span className="min-w-0 font-bold break-words">{expense.description}</span>
            <span className="shrink-0 font-extrabold tabular-nums">
              {formatCents(expense.amountCents)}
            </span>
          </span>
          <span className="block text-sm text-muted">
            {memberLabel(group, expense.payerId)} pagou
          </span>
          <span className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <span className="text-xs text-muted">
              {formatDay(expense.date)} · {CATEGORY_LABELS[expense.category]}
            </span>
            <span
              className={cx(
                'rounded-full px-2 py-0.5 text-xs font-semibold',
                myShare ? 'bg-primary-soft text-primary-strong' : 'bg-surface-muted text-muted',
              )}
            >
              {myShare ? `sua parte ${formatCents(myShare.amountCents)}` : 'você não participa'}
            </span>
          </span>
        </span>
      </Link>
    </li>
  );
}

export function ExpensesPage() {
  const group = useGroup();
  const expenses = useExpenses(group.id);

  return (
    <>
      {/* No celular o botão flutua acima das abas; em telas largas fica sobre a lista. */}
      <div className="fixed right-4 bottom-20 z-10 sm:static sm:flex sm:justify-end">
        <Link to="despesas/nova" className={cx(buttonClasses(), 'shadow-lg sm:shadow-sm')}>
          <Plus size={19} aria-hidden />
          Nova despesa
        </Link>
      </div>

      {expenses.isPending && <PageSpinner />}
      {expenses.isError && (
        <LoadError error={expenses.error} onRetry={() => void expenses.refetch()} />
      )}
      {expenses.items?.length === 0 && (
        <EmptyState icon={ReceiptText}>Nenhuma despesa ainda. Lance a primeira.</EmptyState>
      )}

      <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2" aria-label="Despesas">
        {expenses.items?.map((expense) => (
          <ExpenseItem key={expense.id} group={group} expense={expense} />
        ))}
      </ul>
      <LoadMore {...expenses} />
    </>
  );
}
