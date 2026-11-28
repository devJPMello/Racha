import {
  CATEGORY_LABELS,
  formatCents,
  memberLabel,
  type Period,
  periodRange,
  PERIODS,
  queryKeys,
  type SpendingQuery,
  type SpendingReport,
} from '@racha/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChartColumn } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '../../lib/api/client';
import { Card } from '../../ui/card';
import { Chips } from '../../ui/choice';
import { DateField } from '../../ui/date-field';
import { EmptyState, Loading, Notice } from '../../ui/feedback';
import { Hero } from '../../ui/hero';
import { RefreshScreen } from '../../ui/refresh-screen';
import { AppText } from '../../ui/text';
import { spacing } from '../../ui/theme';
import { useGroup } from '../groups/group-context';
import { BarChart } from './bar-chart';

const PERIOD_OPTIONS = (Object.keys(PERIODS) as Period[]).map((value) => ({
  value,
  label: PERIODS[value],
}));

function useSpending(groupId: string, query: SpendingQuery | null) {
  return useQuery({
    queryKey: queryKeys.spending(groupId, query ?? {}),
    queryFn: ({ signal }) =>
      api<SpendingReport>(`/groups/${groupId}/spending`, { query: { ...query }, signal }),
    enabled: query !== null,
    // Ao trocar o filtro, o relatório anterior fica na tela até o novo chegar.
    placeholderData: keepPreviousData,
  });
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <Card style={styles.figure}>
      <View accessible accessibilityLabel={`${label}: ${value}`}>
        <AppText variant="caption">{label}</AppText>
        <AppText variant="heading">{value}</AppText>
      </View>
    </Card>
  );
}

function Report({ report }: { report: SpendingReport }) {
  const group = useGroup();
  const myShare =
    report.byMember.find((member) => member.memberId === group.myMemberId)?.shareCents ?? 0;

  return (
    <>
      <Hero>
        <View>
          <AppText variant="label" color="onHeroMuted">
            Total do grupo
          </AppText>
          <AppText variant="display" color="onHero" numberOfLines={1} adjustsFontSizeToFit>
            {formatCents(report.totalCents)}
          </AppText>
        </View>
      </Hero>
      <View style={styles.figures}>
        <Figure label="Sua parte" value={formatCents(myShare)} />
        <Figure label="Despesas" value={String(report.expenseCount)} />
      </View>
      {report.expenseCount === 0 ? (
        <EmptyState icon={ChartColumn} message="Nenhuma despesa neste período." />
      ) : (
        <>
          <BarChart
            title="Gastos por categoria"
            rows={report.byCategory.map((row) => ({
              key: row.category,
              label: CATEGORY_LABELS[row.category],
              values: [row.amountCents],
            }))}
          />
          <BarChart
            title="Gastos por pessoa"
            series={['Pagou', 'Consumiu']}
            rows={report.byMember.map((row) => ({
              key: row.memberId,
              label: memberLabel(group, row.memberId),
              values: [row.paidCents, row.shareCents],
            }))}
          />
        </>
      )}
    </>
  );
}

export function SummaryScreen() {
  const group = useGroup();
  const [period, setPeriod] = useState<Period>('tudo');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const range = periodRange(period, custom);
  const spending = useSpending(group.id, range.problem === null ? range.query : null);

  return (
    <RefreshScreen onRefresh={() => spending.refetch()}>
      <Chips label="Período" options={PERIOD_OPTIONS} value={period} onChange={setPeriod} />
      {period === 'intervalo' && (
        <View style={styles.figures}>
          <View style={styles.figure}>
            <DateField
              label="De"
              value={custom.from}
              onChange={(from) => setCustom((current) => ({ ...current, from }))}
            />
          </View>
          <View style={styles.figure}>
            <DateField
              label="Até"
              value={custom.to}
              onChange={(to) => setCustom((current) => ({ ...current, to }))}
            />
          </View>
        </View>
      )}
      {range.problem !== null && <Notice message={range.problem} />}
      {range.problem === null && spending.isPending && <Loading />}
      {spending.isError && <Notice message="Não foi possível carregar o resumo." />}
      {range.problem === null && spending.data && (
        <View style={[styles.report, spending.isPlaceholderData && styles.stale]}>
          <Report report={spending.data} />
        </View>
      )}
    </RefreshScreen>
  );
}

const styles = StyleSheet.create({
  figures: { flexDirection: 'row', gap: spacing.md },
  figure: { flex: 1 },
  report: { gap: spacing.lg },
  stale: { opacity: 0.6 },
});
