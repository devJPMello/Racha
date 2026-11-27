import { type SpendingQuery, spendingQuerySchema } from '@racha/shared';
import { today } from '../../lib/date';

export const PERIODS = {
  tudo: 'Tudo',
  mes: 'Este mês',
  'mes-passado': 'Mês passado',
  intervalo: 'Escolher datas',
} as const;
export type Period = keyof typeof PERIODS;

export const isPeriod = (value: string | null): value is Period =>
  value !== null && Object.hasOwn(PERIODS, value);

/** Primeiro e último dia do mês, deslocado em `offset` meses a partir de `now`. */
function month(now: Date, offset: number): SpendingQuery {
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  // O dia zero do mês seguinte é o último deste.
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  return { from: today(first), to: today(last) };
}

export type PeriodRange = { query: SpendingQuery; problem: null } | { problem: string };

/** Converte a escolha da tela no filtro da API, ou explica por que ele não vale. */
export function periodRange(
  period: Period,
  custom: { from: string; to: string },
  now = new Date(),
): PeriodRange {
  switch (period) {
    case 'tudo':
      return { query: {}, problem: null };
    case 'mes':
      return { query: month(now, 0), problem: null };
    case 'mes-passado':
      return { query: month(now, -1), problem: null };
    case 'intervalo': {
      const result = spendingQuerySchema.safeParse({
        from: custom.from || undefined,
        to: custom.to || undefined,
      });
      return result.success
        ? { query: result.data, problem: null }
        : { problem: result.error.issues[0]!.message };
    }
  }
}
