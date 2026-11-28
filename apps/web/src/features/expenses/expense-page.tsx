import { type Expense, type Group, today } from '@racha/shared';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Alert, LoadError } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { PageSpinner } from '../../components/ui/spinner';
import { RequestError } from '../../lib/api/errors';
import { queryKeys } from '../../lib/query-keys';
import { useGroupMutation } from '../groups/api';
import { memberLabel } from '../groups/members';
import { useGroup } from '../groups/use-group';
import { createExpense, deleteExpense, updateExpense, useExpenseQuery } from './api';
import { newExpenseValues, toExpenseInput, valuesFromExpense } from './expense-form';
import { ExpenseFormView } from './expense-form-view';

/** Quem pode entrar na divisão: membros ativos e quem já está na despesa. */
function peopleFor(group: Group, expense?: Expense) {
  const involved = new Set(
    expense ? [expense.payerId, ...expense.shares.map((share) => share.memberId)] : [],
  );
  return group.members
    .filter((member) => !member.leftAt || involved.has(member.id))
    .map((member) => ({
      id: member.id,
      name: member.name,
      label: memberLabel(group, member.id),
    }));
}

function BackLink({ group }: { group: Group }) {
  return (
    <Link
      to={`/grupos/${group.id}`}
      className="inline-flex items-center gap-1 text-sm font-semibold text-primary"
    >
      <ChevronLeft size={18} aria-hidden />
      Voltar para as despesas
    </Link>
  );
}

function NewExpense() {
  const group = useGroup();
  const navigate = useNavigate();
  const people = peopleFor(group);
  const ids = people.map((person) => person.id);
  // Um por formulário aberto: tentar salvar de novo não lança a despesa duas vezes.
  const [clientRequestId] = useState(() => crypto.randomUUID());
  const create = useGroupMutation((values: Parameters<typeof toExpenseInput>[0]) =>
    createExpense(group.id, { ...toExpenseInput(values, ids), clientRequestId }),
  );

  return (
    <>
      <BackLink group={group} />
      <Card className="space-y-4">
        <h2 className="text-xl font-semibold">Nova despesa</h2>
        <ExpenseFormView
          initial={newExpenseValues(ids, group.myMemberId, today())}
          people={people}
          submitLabel="Salvar despesa"
          onSubmit={async (values) => {
            await create.mutateAsync(values);
            await navigate(`/grupos/${group.id}`);
          }}
        />
      </Card>
    </>
  );
}

interface ExistingExpenseProps {
  expense: Expense;
  onReload: () => void;
}

function ExistingExpense({ expense, onReload }: ExistingExpenseProps) {
  const group = useGroup();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [deleting, setDeleting] = useState(false);
  const [conflict, setConflict] = useState(false);
  const people = peopleFor(group, expense);
  const ids = people.map((person) => person.id);

  const update = useGroupMutation((values: Parameters<typeof toExpenseInput>[0]) =>
    updateExpense(group.id, expense.id, {
      ...toExpenseInput(values, ids),
      version: expense.version,
    }),
  );
  const remove = useGroupMutation(() => deleteExpense(group.id, expense.id));

  /** Sai da página antes de o cache recarregar uma despesa que já não existe. */
  const leave = async () => {
    await navigate(`/grupos/${group.id}`);
    queryClient.removeQueries({ queryKey: queryKeys.expense(group.id, expense.id) });
  };

  return (
    <>
      <BackLink group={group} />
      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">
            {expense.canEdit ? 'Editar despesa' : 'Despesa'}
          </h2>
          {expense.canEdit && (
            <Button variant="danger" size="sm" onClick={() => setDeleting(true)}>
              <Trash2 size={16} aria-hidden />
              Excluir
            </Button>
          )}
        </div>
        {!expense.canEdit && (
          <Alert tone="info">
            Só {memberLabel(group, expense.createdById)}, que lançou, ou um admin pode alterar.
          </Alert>
        )}
        {conflict && (
          <Alert>
            <p>Outra pessoa alterou esta despesa. Recarregue para ver a versão atual.</p>
            <Button variant="secondary" size="sm" className="mt-2" onClick={onReload}>
              Recarregar
            </Button>
          </Alert>
        )}
        <ExpenseFormView
          initial={valuesFromExpense(expense, ids)}
          people={people}
          readOnly={!expense.canEdit}
          submitLabel="Salvar alterações"
          onSubmit={async (values) => {
            try {
              await update.mutateAsync(values);
            } catch (error) {
              if (error instanceof RequestError && error.code === 'VERSION_CONFLICT') {
                setConflict(true);
              }
              throw error;
            }
            await navigate(`/grupos/${group.id}`);
          }}
        />
      </Card>

      {deleting && (
        <ConfirmDialog
          title="Excluir despesa"
          confirmLabel="Excluir"
          onClose={() => setDeleting(false)}
          onConfirm={async () => {
            await remove.mutateAsync(undefined);
            await leave();
          }}
        >
          <p>“{expense.description}” sairá dos saldos. A exclusão aparece no histórico do grupo.</p>
        </ConfirmDialog>
      )}
    </>
  );
}

/** Rotas `despesas/nova` e `despesas/:expenseId`. */
export function ExpensePage() {
  const group = useGroup();
  const { expenseId } = useParams();
  const query = useExpenseQuery(group.id, expenseId);
  const [reloads, setReloads] = useState(0);

  if (!expenseId) return <NewExpense />;
  if (query.isPending) return <PageSpinner />;
  if (query.isError && !query.data) {
    return <LoadError error={query.error} onRetry={() => void query.refetch()} />;
  }

  return (
    <ExistingExpense
      // Recomeça o formulário com os dados novos quando a pessoa pede para recarregar.
      key={`${query.data.id}:${reloads}`}
      expense={query.data}
      onReload={() => void query.refetch().then(() => setReloads((count) => count + 1))}
    />
  );
}
