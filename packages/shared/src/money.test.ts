import { describe, expect, it } from 'vitest';
import { centsSchema, formatCents, MAX_AMOUNT_CENTS } from './money.js';

describe('centsSchema', () => {
  it.each([1, 1_999, MAX_AMOUNT_CENTS])('aceita %i centavos', (value) => {
    expect(centsSchema.parse(value)).toBe(value);
  });

  it.each([
    ['zero', 0],
    ['negativo', -100],
    ['fracionado', 10.5],
    ['acima do teto', MAX_AMOUNT_CENTS + 1],
    ['NaN', Number.NaN],
    ['texto', '100'],
  ])('rejeita valor %s', (_label, value) => {
    expect(centsSchema.safeParse(value).success).toBe(false);
  });
});

describe('formatCents', () => {
  it.each([
    [1, '0,01'],
    [1_999, '19,99'],
    [100_000_000, '1.000.000,00'],
    [-500, '-5,00'],
  ])('formata %i', (cents, expected) => {
    // O Intl usa um espaço não separável entre o símbolo e o número.
    expect(formatCents(cents).replace(/\s/g, ' ').replace('R$ ', '')).toBe(expected);
  });
});
