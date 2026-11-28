import type { Expense } from './expenses.js';
import { describe, expect, it } from 'vitest';
import {
  expenseFormSchema,
  type ExpenseFormValues,
  newExpenseValues,
  type ParticipantValues,
  previewSplit,
  toExpenseInput,
  valuesFromExpense,
} from './expense-form.js';

const ids = ['ana', 'bia', 'caio'];

function values(
  overrides: Partial<ExpenseFormValues> = {},
  participants: Partial<Record<string, Partial<ParticipantValues>>> = {},
): ExpenseFormValues {
  const base = newExpenseValues(ids, 'ana', '2026-03-15');
  for (const [id, changes] of Object.entries(participants)) {
    base.participants[id] = { ...base.participants[id]!, ...changes };
  }
  return { ...base, description: 'Mercado', amountCents: 10_000, ...overrides };
}

const amounts = (input: ExpenseFormValues) => [...previewSplit(input, ids).amounts.values()];
const problem = (input: ExpenseFormValues) => previewSplit(input, ids).problem?.replace(/\s/g, ' ');

describe('prévia da divisão', () => {
  it('divide igualmente, com a sobra para quem entrou primeiro', () => {
    expect(amounts(values())).toEqual([3_334, 3_333, 3_333]);
  });

  it('deixa de fora quem foi desmarcado', () => {
    expect(amounts(values({}, { bia: { selected: false } }))).toEqual([5_000, 5_000]);
  });

  it('pede o valor antes de calcular', () => {
    expect(problem(values({ amountCents: null }))).toBe('Informe o valor da despesa');
  });

  it('exige alguém na divisão', () => {
    const none = { selected: false };

    expect(problem(values({}, { ana: none, bia: none, caio: none }))).toBe(
      'Escolha pelo menos um participante',
    );
  });

  it.each([
    [3_000, 'Faltam R$ 10,00'],
    [5_000, 'Sobram R$ 10,00'],
  ])('diz quanto falta ou sobra nos valores exatos', (bia, expected) => {
    const input = values(
      { splitType: 'EXACT' },
      { ana: { amountCents: 6_000 }, bia: { amountCents: bia }, caio: { selected: false } },
    );

    expect(problem(input)).toBe(expected);
  });

  it('diz quanto falta em porcentagem', () => {
    const input = values(
      { splitType: 'PERCENTAGE' },
      { ana: { percent: '33,33' }, bia: { percent: '33,33' }, caio: { percent: '33,33' } },
    );

    expect(problem(input)).toBe('Faltam 0,01%');
  });

  it('não aceita participante marcado sem porcentagem', () => {
    const input = values(
      { splitType: 'PERCENTAGE' },
      { ana: { percent: '100' }, bia: { percent: '' }, caio: { selected: false } },
    );

    expect(problem(input)).toBe('Desmarque quem não vai pagar nada');
  });

  it('calcula por partes', () => {
    const input = values({ splitType: 'SHARES' }, { ana: { shares: '2' } });

    expect(amounts(input)).toEqual([5_000, 2_500, 2_500]);
  });

  it.each(['0', '', '1,5', '1001'])('recusa "%s" partes', (shares) => {
    expect(problem(values({ splitType: 'SHARES' }, { ana: { shares } }))).toMatch(/1 a 1000/);
  });
});

describe('formulário', () => {
  it('monta a entrada da API na ordem dos membros', () => {
    const input = values(
      { splitType: 'PERCENTAGE', description: ' Mercado ' },
      { ana: { percent: '75' }, bia: { percent: '25' }, caio: { selected: false } },
    );

    expect(toExpenseInput(input, ids)).toEqual({
      description: 'Mercado',
      amountCents: 10_000,
      date: '2026-03-15',
      category: 'OTHER',
      payerId: 'ana',
      split: {
        type: 'PERCENTAGE',
        participants: [
          { memberId: 'ana', basisPoints: 7_500 },
          { memberId: 'bia', basisPoints: 2_500 },
        ],
      },
    });
  });

  it('aponta a divisão que não fecha', () => {
    const result = expenseFormSchema.safeParse(
      values({ splitType: 'EXACT' }, { ana: { amountCents: 1 } }),
    );

    expect(result.error?.issues).toEqual([expect.objectContaining({ path: ['splitType'] })]);
  });

  it('preenche a edição com o que foi salvo', () => {
    const expense = {
      description: 'Aluguel',
      amountCents: 3_000,
      date: '2026-02-01',
      category: 'HOUSING',
      payerId: 'bia',
      splitType: 'SHARES',
      shares: [
        { memberId: 'ana', amountCents: 2_000, inputValue: 2 },
        { memberId: 'bia', amountCents: 1_000, inputValue: 1 },
      ],
    } as Expense;

    const filled = valuesFromExpense(expense, ids);

    expect(filled.participants).toMatchObject({
      ana: { selected: true, shares: '2' },
      bia: { selected: true, shares: '1' },
      caio: { selected: false },
    });
    expect(amounts(filled)).toEqual([2_000, 1_000]);
  });
});
