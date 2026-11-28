import { describe, expect, it } from 'vitest';
import { isPeriod, periodRange } from './period.js';

const empty = { from: '', to: '' };
const range = (period: Parameters<typeof periodRange>[0], now: Date, custom = empty) =>
  periodRange(period, custom, now);

describe('periodRange', () => {
  it('não filtra quando é tudo', () => {
    expect(range('tudo', new Date())).toEqual({ query: {}, problem: null });
  });

  it.each([
    ['mes', new Date(2026, 1, 15), '2026-02-01', '2026-02-28'],
    ['mes', new Date(2028, 1, 29, 23, 59), '2028-02-01', '2028-02-29'],
    ['mes-passado', new Date(2026, 2, 31), '2026-02-01', '2026-02-28'],
    ['mes-passado', new Date(2026, 0, 1), '2025-12-01', '2025-12-31'],
  ] as const)('calcula %s a partir de %s', (period, now, from, to) => {
    expect(range(period, now)).toEqual({ query: { from, to }, problem: null });
  });

  it('aceita um intervalo com uma ponta só', () => {
    expect(range('intervalo', new Date(), { from: '2026-01-10', to: '' })).toEqual({
      query: { from: '2026-01-10' },
      problem: null,
    });
  });

  it('explica um intervalo invertido', () => {
    expect(range('intervalo', new Date(), { from: '2026-02-01', to: '2026-01-01' })).toEqual({
      problem: 'A data final precisa ser igual ou posterior à inicial',
    });
  });
});

describe('isPeriod', () => {
  it.each(['tudo', 'mes', 'mes-passado', 'intervalo'])('reconhece %s', (value) => {
    expect(isPeriod(value)).toBe(true);
  });

  it.each([null, '', 'ano', 'toString'])('recusa %s', (value) => {
    expect(isPeriod(value)).toBe(false);
  });
});
