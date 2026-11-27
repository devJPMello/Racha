import { type Expense, formatCents, type Group } from '@racha/shared';
import { Link } from 'react-router';
import { LoadError } from '../../components/ui/alert';
import { buttonClasses } from '../../components/ui/button-classes';
import { cardClasses, EmptyState, LoadMore } from '../../components/ui/card';
import { PageSpinner } from '../../components/ui/spinner';
import { cx } from '../../lib/cx';
import { formatDay } from '../../lib/date';
import { CATEGORY_LABELS } from '../../lib/labels';
import { memberLabel } from '../groups/members';
import { useGroup } from '../groups/use-group';
import { useExpenses } from './api';

function ExpenseItem({ group, expense }: { group: Group; expense: Expense }) {
  const myShare = expense.shares.find((share) => share.memberId === group.myMemberId);

  return (
    <li>
      <Link
        to={`despesas/${expense.id}`}
        className={cx(
          cardClasses,
          'flex items-start justify-between gap-3 p-4 hover:border-brand-500',
        )}
      >
        <span className="min-w-0">
          <span className="block font-medium break-words">{expense.description}</span>
          <span className="block text-sm text-slate-600 dark:text-slate-400">
            {formatDay(expense.date)} · {CATEGORY_LABELS[expense.category]}
          </span>
          <span className="block text-sm text-slate-600 dark:text-slate-400">
            {memberLabel(group, expense.payerId)} pagou
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-semibold">{formatCents(expense.amountCents)}</span>
          <span className="block text-sm text-slate-600 dark:text-slate-400">
            {myShare ? `sua parte ${formatCents(myShare.amountCents)}` : 'você não participa'}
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
      <div className="flex justify-end">
        <Link to="despesas/nova" className={buttonClasses()}>
          Nova despesa
        </Link>
      </div>

      {expenses.isPending && <PageSpinner />}
      {expenses.isError && (
        <LoadError error={expenses.error} onRetry={() => void expenses.refetch()} />
      )}
      {expenses.items?.length === 0 && (
        <EmptyState>Nenhuma despesa ainda. Lance a primeira.</EmptyState>
      )}

      <ul className="space-y-3" aria-label="Despesas">
        {expenses.items?.map((expense) => (
          <ExpenseItem key={expense.id} group={group} expense={expense} />
        ))}
      </ul>
      <LoadMore {...expenses} />
    </>
  );
}
