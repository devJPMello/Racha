import { type ExpenseData, fingerprintExpense } from './expense-request';

const ana = '019b0000-0000-7000-8000-000000000001';
const bia = '019b0000-0000-7000-8000-000000000002';

const expense: ExpenseData = {
  description: 'Mercado',
  amountCents: 10_000,
  date: '2026-03-15',
  category: 'GROCERIES',
  payerId: ana,
  split: {
    type: 'SHARES',
    participants: [
      { memberId: ana, shares: 2 },
      { memberId: bia, shares: 1 },
    ],
  },
};

describe('fingerprintExpense', () => {
  it('não depende da ordem das chaves nem dos participantes', () => {
    const reordered: ExpenseData = {
      split: {
        participants: [
          { shares: 1, memberId: bia },
          { shares: 2, memberId: ana },
        ],
        type: 'SHARES',
      },
      payerId: ana,
      category: 'GROCERIES',
      date: '2026-03-15',
      amountCents: 10_000,
      description: 'Mercado',
    };

    expect(fingerprintExpense(reordered)).toBe(fingerprintExpense(expense));
  });

  it.each<[string, Partial<ExpenseData>]>([
    ['a descrição', { description: 'Feira' }],
    ['o valor', { amountCents: 10_001 }],
    ['a data', { date: '2026-03-16' }],
    ['a categoria', { category: 'FOOD' }],
    ['quem pagou', { payerId: bia }],
    [
      'o valor informado na divisão',
      { split: { type: 'SHARES', participants: [{ memberId: ana, shares: 2 }] } },
    ],
  ])('muda quando muda %s', (_field, change) => {
    expect(fingerprintExpense({ ...expense, ...change })).not.toBe(fingerprintExpense(expense));
  });
});
