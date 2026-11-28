import {
  formatCents,
  type Group,
  isPeriod,
  type Period,
  periodRange,
  PERIODS,
  queryKeys,
  type SpendingQuery,
  type SpendingReport,
} from '@racha/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChartColumn } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { Alert, LoadError } from '../../components/ui/alert';
import { cardClasses, EmptyState } from '../../components/ui/card';
import { SelectField, TextField } from '../../components/ui/field';
import { PageSpinner } from '../../components/ui/spinner';
import { api } from '../../lib/api/client';
import { cx } from '../../lib/cx';
import { useGroup } from '../groups/use-group';
import { CategoryChart } from './category-chart';
import { MemberChart } from './member-chart';

function Figure({ label, value, large }: { label: string; value: string; large?: boolean }) {
  return (
    <div
      className={cx(
        'flex flex-col justify-center p-4',
        large ? 'bg-hero col-span-2 rounded-3xl text-on-hero shadow-card' : cardClasses,
      )}
    >
      <dt className={cx('text-sm font-semibold', large ? 'text-on-hero-muted' : 'text-muted')}>
        {label}
      </dt>
      <dd className={cx('font-extrabold break-words tabular-nums', large ? 'text-4xl' : 'text-xl')}>
        {value}
      </dd>
    </div>
  );
}

function Report({ group, report }: { group: Group; report: SpendingReport }) {
  const myShare =
    report.byMember.find((member) => member.memberId === group.myMemberId)?.shareCents ?? 0;

  return (
    <>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label="Total do grupo" value={formatCents(report.totalCents)} large />
        <Figure label="Sua parte" value={formatCents(myShare)} />
        <Figure label="Despesas" value={String(report.expenseCount)} />
      </dl>
      {report.expenseCount === 0 ? (
        <EmptyState icon={ChartColumn}>Nenhuma despesa neste período.</EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 xl:items-start">
          <CategoryChart report={report} />
          <MemberChart group={group} report={report} />
        </div>
      )}
    </>
  );
}

function useSpending(groupId: string, query: SpendingQuery | null) {
  return useQuery({
    queryKey: queryKeys.spending(groupId, query ?? {}),
    queryFn: ({ signal }) =>
      api<SpendingReport>(`/groups/${groupId}/spending`, { query: query ?? {}, signal }),
    enabled: query !== null,
    // Ao trocar o filtro, o relatório anterior fica na tela até o novo chegar.
    placeholderData: keepPreviousData,
  });
}

export function SpendingPage() {
  const group = useGroup();
  // O filtro fica no endereço, então recarregar ou compartilhar mantém a escolha.
  const [params, setParams] = useSearchParams();
  const chosen = params.get('periodo');
  const period: Period = isPeriod(chosen) ? chosen : 'tudo';
  const custom = { from: params.get('de') ?? '', to: params.get('ate') ?? '' };
  const range = periodRange(period, custom);
  const spending = useSpending(group.id, range.problem === null ? range.query : null);

  const change = (name: string, value: string) =>
    setParams(
      (current) => {
        if (value) current.set(name, value);
        else current.delete(name);
        return current;
      },
      { replace: true, preventScrollReset: true },
    );

  return (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          label="Período"
          value={period}
          onChange={(event) => change('periodo', event.target.value)}
        >
          {Object.entries(PERIODS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        {period === 'intervalo' && (
          <>
            <TextField
              label="De"
              type="date"
              value={custom.from}
              onChange={(event) => change('de', event.target.value)}
            />
            <TextField
              label="Até"
              type="date"
              value={custom.to}
              onChange={(event) => change('ate', event.target.value)}
            />
          </>
        )}
      </div>

      {range.problem !== null && <Alert>{range.problem}</Alert>}
      {range.problem === null && spending.isPending && <PageSpinner />}
      {spending.isError && (
        <LoadError error={spending.error} onRetry={() => void spending.refetch()} />
      )}
      {range.problem === null && spending.data && (
        <div
          className={cx('space-y-4', spending.isPlaceholderData && 'opacity-60')}
          aria-busy={spending.isPlaceholderData}
        >
          <Report group={group} report={spending.data} />
        </div>
      )}
    </>
  );
}
