import { formatCents } from '@racha/shared';
import type { ReactNode } from 'react';
import { Card } from '../../components/ui/card';

/** Cores validadas para daltonismo nos dois temas (definidas em `index.css`). */
export const SERIES = {
  first: 'var(--chart-series-1)',
  second: 'var(--chart-series-2)',
} as const;

/** Largura usada até o navegador medir o espaço disponível. */
export const INITIAL_WIDTH = 320;

/** Nomes longos são cortados no eixo; a tabela e a dica mostram inteiros. */
export const shortLabel = (label: string) => (label.length > 14 ? `${label.slice(0, 13)}…` : label);

interface ChartCardProps {
  title: string;
  /** Legenda, quando há mais de uma série. */
  legend?: { label: string; color: string }[];
  columns: string[];
  /** A primeira célula de cada linha é o nome; as demais, valores. */
  rows: { key: string; cells: string[] }[];
  children: ReactNode;
}

/** Um gráfico sempre acompanhado dos mesmos dados em tabela. */
export function ChartCard({ title, legend, columns, rows, children }: ChartCardProps) {
  return (
    <section aria-label={title}>
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {legend && (
          <ul className="flex flex-wrap gap-4 text-sm" aria-label="Legenda">
            {legend.map((item) => (
              <li key={item.label} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-3 rounded-sm"
                  style={{ background: item.color }}
                />
                {item.label}
              </li>
            ))}
          </ul>
        )}
        {/* O desenho é para quem vê; quem usa leitor de tela tem a tabela. */}
        <div aria-hidden="true">{children}</div>
        <details>
          <summary className="cursor-pointer text-sm font-medium text-brand-700 dark:text-brand-400">
            Ver tabela
          </summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{title}</caption>
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  {columns.map((column, index) => (
                    <th
                      key={column}
                      scope="col"
                      className={`py-2 font-medium ${index ? 'pl-3 text-right' : 'text-left'}`}
                    >
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key} className="border-b border-slate-100 dark:border-slate-800">
                    {row.cells.map((cell, index) =>
                      index === 0 ? (
                        <th key={index} scope="row" className="py-2 text-left font-normal">
                          {cell}
                        </th>
                      ) : (
                        <td key={index} className="py-2 pl-3 text-right tabular-nums">
                          {cell}
                        </td>
                      ),
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Card>
    </section>
  );
}

interface TooltipProps {
  active?: boolean;
  label?: ReactNode;
  payload?: readonly { name?: unknown; value?: unknown; color?: string }[];
}

/** Dica ao passar o mouse ou tocar: o valor em destaque, o nome da série ao lado. */
export function ChartTooltip({ active, label, payload }: TooltipProps) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2 text-sm shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <p className="font-medium">{label}</p>
      {payload.map((entry) => (
        <p key={String(entry.name)} className="flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-3" style={{ background: entry.color }} />
          <strong className="tabular-nums">{formatCents(Number(entry.value))}</strong>
          <span className="text-slate-600 dark:text-slate-400">{String(entry.name)}</span>
        </p>
      ))}
    </div>
  );
}
