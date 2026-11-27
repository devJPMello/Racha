import { formatCents, type Group, type SpendingReport } from '@racha/shared';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { memberLabel } from '../groups/members';
import { axisTicks } from './axis-ticks';
import { ChartCard, ChartTooltip, INITIAL_WIDTH, SERIES, shortLabel } from './chart-parts';

const ROW_HEIGHT = 56;
const AXIS_HEIGHT = 28;

const compact = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** Para cada pessoa, o que pagou e o que consumiu, na mesma escala. */
export function MemberChart({ group, report }: { group: Group; report: SpendingReport }) {
  const data = report.byMember.map((row) => ({
    ...row,
    label: memberLabel(group, row.memberId),
  }));
  const height = data.length * ROW_HEIGHT + AXIS_HEIGHT;
  const ticks = axisTicks(Math.max(0, ...data.flatMap((row) => [row.paidCents, row.shareCents])));

  return (
    <ChartCard
      title="Gastos por pessoa"
      legend={[
        { label: 'Pagou', color: SERIES.first },
        { label: 'Consumiu', color: SERIES.second },
      ]}
      columns={['Pessoa', 'Pagou', 'Consumiu']}
      rows={data.map((row) => ({
        key: row.memberId,
        cells: [row.label, formatCents(row.paidCents), formatCents(row.shareCents)],
      }))}
    >
      <ResponsiveContainer
        width="100%"
        height={height}
        initialDimension={{ width: INITIAL_WIDTH, height }}
      >
        <BarChart
          data={data}
          layout="vertical"
          // Folga para o texto da última marca não encostar na borda.
          margin={{ top: 0, right: 32, bottom: 0, left: 0 }}
          barGap={2}
        >
          <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
          <XAxis
            type="number"
            height={AXIS_HEIGHT}
            ticks={ticks}
            domain={[0, ticks.at(-1)!]}
            interval={0}
            tickLine={false}
            axisLine={false}
            tick={{ fill: 'var(--chart-text)', fontSize: 12 }}
            tickFormatter={(cents: number) => compact.format(cents / 100)}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={108}
            interval={0}
            tickLine={false}
            stroke="var(--chart-axis)"
            tick={{ fill: 'var(--chart-text)', fontSize: 13 }}
            tickFormatter={shortLabel}
          />
          <Tooltip
            content={<ChartTooltip />}
            cursor={{ fill: 'var(--chart-hover)', stroke: 'none' }}
          />
          <Bar
            dataKey="paidCents"
            name="Pagou"
            fill={SERIES.first}
            radius={[0, 4, 4, 0]}
            barSize={16}
            isAnimationActive={false}
          />
          <Bar
            dataKey="shareCents"
            name="Consumiu"
            fill={SERIES.second}
            radius={[0, 4, 4, 0]}
            barSize={16}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
