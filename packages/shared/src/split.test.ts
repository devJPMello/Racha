import { describe, expect, it } from 'vitest';
import { MAX_AMOUNT_CENTS } from './money.js';
import { calculateSplit, type Split, SplitError, splitSchema } from './split.js';

const ids = [
  '00000000-0000-7000-8000-000000000001',
  '00000000-0000-7000-8000-000000000002',
  '00000000-0000-7000-8000-000000000003',
] as const;
const [ana, bia, caio] = ids;

const equal = (...members: string[]): Split => ({
  type: 'EQUAL',
  participants: members.map((memberId) => ({ memberId })),
});

const amounts = (total: number, split: Split) =>
  calculateSplit(total, split).map((share) => share.amountCents);

describe('divisão igual', () => {
  it('divide sem sobra', () => {
    expect(amounts(9_000, equal(ana, bia, caio))).toEqual([3_000, 3_000, 3_000]);
  });

  it('entrega o centavo que sobra ao primeiro', () => {
    expect(amounts(10_000, equal(ana, bia, caio))).toEqual([3_334, 3_333, 3_333]);
  });

  it('distribui várias sobras um centavo por vez', () => {
    expect(amounts(10_001, equal(ana, bia, caio))).toEqual([3_334, 3_334, 3_333]);
  });

  it('permite parte zerada quando há menos centavos que pessoas', () => {
    expect(amounts(2, equal(ana, bia, caio))).toEqual([1, 1, 0]);
  });

  it('segue a ordem recebida para decidir quem fica com a sobra', () => {
    expect(calculateSplit(1, equal(caio, ana))[0]).toEqual({
      memberId: caio,
      amountCents: 1,
      inputValue: null,
    });
  });
});

describe('divisão por valores exatos', () => {
  const split = (a: number, b: number): Split => ({
    type: 'EXACT',
    participants: [
      { memberId: ana, amountCents: a },
      { memberId: bia, amountCents: b },
    ],
  });

  it('aceita quando a soma fecha', () => {
    expect(amounts(1_000, split(999, 1))).toEqual([999, 1]);
  });

  it.each([
    ['falta', 998],
    ['sobra', 1_000],
  ])('rejeita quando %s um centavo', (_case, first) => {
    expect(() => calculateSplit(1_000, split(first, 1))).toThrow(SplitError);
  });
});

describe('divisão por porcentagem', () => {
  const split = (...basisPoints: number[]): Split => ({
    type: 'PERCENTAGE',
    participants: basisPoints.map((value, index) => ({
      memberId: ids[index]!,
      basisPoints: value,
    })),
  });

  it('calcula e guarda o que foi informado', () => {
    expect(calculateSplit(20_000, split(7_500, 2_500))).toEqual([
      { memberId: ana, amountCents: 15_000, inputValue: 7_500 },
      { memberId: bia, amountCents: 5_000, inputValue: 2_500 },
    ]);
  });

  it('entrega a sobra a quem teve o maior resto, não ao primeiro', () => {
    // 100 centavos: 33,33 / 33,33 / 33,34
    expect(amounts(100, split(3_333, 3_333, 3_334))).toEqual([33, 33, 34]);
  });

  it.each([
    [5_000, 4_999],
    [5_000, 5_001],
  ])('rejeita porcentagens que somam diferente de 100%%', (a, b) => {
    expect(() => calculateSplit(1_000, split(a, b))).toThrow(/precisam somar 100%/);
  });
});

describe('divisão por partes', () => {
  const split = (...shares: number[]): Split => ({
    type: 'SHARES',
    participants: shares.map((value, index) => ({ memberId: ids[index]!, shares: value })),
  });

  it('respeita a proporção', () => {
    expect(amounts(9_000, split(2, 1))).toEqual([6_000, 3_000]);
  });

  it('arredonda pelo maior resto (R$ 1,00 em 2:1)', () => {
    expect(amounts(100, split(2, 1))).toEqual([67, 33]);
    expect(amounts(100, split(1, 2))).toEqual([33, 67]);
  });
});

describe('invariantes', () => {
  // Gerador determinístico: uma falha pode ser reproduzida.
  let seed = 42;
  const random = (max: number) => {
    seed = (seed * 48_271) % 2_147_483_647;
    return (seed % max) + 1;
  };

  it('a soma fecha e ninguém se afasta um centavo ou mais da cota exata', () => {
    for (let run = 0; run < 2_000; run++) {
      const total = random(MAX_AMOUNT_CENTS);
      const weights = Array.from({ length: random(30) }, () => random(1_000));
      const totalWeight = weights.reduce((a, b) => a + b, 0);
      const result = amounts(total, {
        type: 'SHARES',
        participants: weights.map((shares, index) => ({ memberId: String(index), shares })),
      });

      expect(result.reduce((a, b) => a + b, 0)).toBe(total);
      result.forEach((cents, index) => {
        expect(Number.isInteger(cents)).toBe(true);
        expect(Math.abs(cents - (total * weights[index]!) / totalWeight)).toBeLessThan(1);
      });
    }
  });
});

describe('entradas inválidas', () => {
  it.each([0, -1, 1.5, MAX_AMOUNT_CENTS + 1])('rejeita o total %d', (total) => {
    expect(() => calculateSplit(total, equal(ana))).toThrow(SplitError);
  });

  it('o schema rejeita lista vazia e participante repetido', () => {
    expect(splitSchema.safeParse(equal()).success).toBe(false);
    expect(splitSchema.safeParse(equal(ana, ana)).success).toBe(false);
  });

  it('o schema rejeita campos de outro tipo de divisão', () => {
    const mixed = { type: 'EQUAL', participants: [{ memberId: ana, shares: 2 }] };
    expect(splitSchema.safeParse(mixed).success).toBe(false);
  });
});
