import { describeExpenseChanges, type ExpenseSnapshot } from './expense-changes';

const share = (memberId: string, amountCents: number, inputValue: number | null = null) => ({
  memberId,
  amountCents,
  inputValue,
});

const base: ExpenseSnapshot = {
  description: 'Mercado',
  amountCents: 9_000,
  date: new Date('2026-03-15'),
  category: 'GROCERIES',
  payerId: 'ana',
  splitType: 'EQUAL',
  shares: [share('ana', 4_500), share('bia', 4_500)],
};

const changes = (after: Partial<ExpenseSnapshot>, before: Partial<ExpenseSnapshot> = {}) =>
  describeExpenseChanges({ ...base, ...before }, { ...base, ...before, ...after });

describe('describeExpenseChanges', () => {
  it('não aponta nada quando tudo é igual, mesmo com as partes em outra ordem', () => {
    expect(changes({ shares: [...base.shares].reverse() })).toEqual([]);
  });

  it.each([
    ['description', { description: 'Feira' }],
    ['date', { date: new Date('2026-03-16') }],
    ['category', { category: 'FOOD' }],
    ['payer', { payerId: 'bia' }],
  ] as const)('aponta %s', (field, after) => {
    expect(changes(after)).toEqual([field]);
  });

  it('mudar só o valor de uma divisão igual não conta como mudar a divisão', () => {
    const after = { amountCents: 10_000, shares: [share('ana', 5_000), share('bia', 5_000)] };

    expect(changes(after)).toEqual(['amount']);
  });

  it('aponta a divisão quando mudam os participantes', () => {
    expect(changes({ shares: [share('ana', 9_000)] })).toEqual(['split']);
  });

  it('aponta a divisão quando muda o tipo', () => {
    expect(changes({ splitType: 'SHARES' })).toEqual(['split']);
  });

  it('em valores exatos, compara o que cada um paga', () => {
    const before = { splitType: 'EXACT' as const };

    expect(changes({ shares: [share('ana', 4_000), share('bia', 5_000)] }, before)).toEqual([
      'split',
    ]);
  });

  it('em porcentagem, compara o que foi informado, não o valor resultante', () => {
    const before = {
      splitType: 'PERCENTAGE' as const,
      shares: [share('ana', 4_500, 5_000), share('bia', 4_500, 5_000)],
    };
    const doubled = [share('ana', 9_000, 5_000), share('bia', 9_000, 5_000)];
    const uneven = [share('ana', 6_000, 6_667), share('bia', 3_000, 3_333)];

    expect(changes({ amountCents: 18_000, shares: doubled }, before)).toEqual(['amount']);
    expect(changes({ shares: uneven }, before)).toEqual(['split']);
  });

  it('lista tudo o que mudou, sempre na mesma ordem', () => {
    expect(changes({ payerId: 'bia', description: 'Feira' })).toEqual(['description', 'payer']);
  });
});
