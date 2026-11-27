import { describe, expect, it } from 'vitest';
import { centsSchema, MAX_AMOUNT_CENTS } from './money.js';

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
