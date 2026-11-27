import { formatCents, type SpendingReport } from '@racha/shared';
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CATEGORY_LABELS } from '../../lib/labels';
import { ChartCard, ChartTooltip, INITIAL_WIDTH, SERIES, shortLabel } from './chart-parts';

const ROW_HEIGHT = 36;

/**
 * Barras da maior para a menor, em uma só cor: o que se compara é o tamanho, e o nome ao lado
 * já identifica cada categoria. Cada barra leva o seu valor, então não há eixo de valores.
 */
export function CategoryChart({ report }: { report: SpendingReport }) {
  const data = report.byCategory.map((row) => ({
    ...row,
    label: CATEGORY_LABELS[row.category],
  }));
  const height = data.length * ROW_HEIGHT;

  return (
    <ChartCard
      title="Gastos por categoria"
      columns={['Categoria', 'Despesas', 'Total']}
      rows={data.map((row) => ({
        key: row.category,
        cells: [row.label, String(row.expenseCount), formatCents(row.amountCents)],
      }))}
    >
      <ResponsiveContainer
        width="100%"
        height={height}
        initialDimension={{ width: INITIAL_WIDTH, height }}
      >
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 92, bottom: 0, left: 0 }}>
          <XAxis type="number" hide domain={[0, 'dataMax']} />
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
            dataKey="amountCents"
            name="Total"
            fill={SERIES.first}
            radius={[0, 4, 4, 0]}
            barSize={20}
            isAnimationActive={false}
          >
            <LabelList
              dataKey="amountCents"
              position="right"
              fill="var(--chart-text)"
              fontSize={13}
              formatter={(value) => formatCents(Number(value))}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
