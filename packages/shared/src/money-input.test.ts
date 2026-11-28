import { describe, expect, it } from 'vitest';
import { formatCentsInput, parseCentsInput } from './money-input.js';

describe('campo de dinheiro', () => {
  it.each([
    ['1', 1, '0,01'],
    ['19', 19, '0,19'],
    ['199', 199, '1,99'],
    ['R$ 1.234,56', 123_456, '1.234,56'],
    ['100000000', 100_000_000, '1.000.000,00'],
  ])('lê "%s"', (text, cents, shown) => {
    expect(parseCentsInput(text)).toBe(cents);
    expect(formatCentsInput(cents)).toBe(shown);
  });

  it.each(['', '0', '0,00', 'abc'])('trata "%s" como vazio', (text) => {
    expect(parseCentsInput(text)).toBeNull();
    expect(formatCentsInput(null)).toBe('');
  });

  it('é reversível ao apagar um dígito', () => {
    expect(parseCentsInput('1,9')).toBe(19);
  });

  it('limita o tamanho', () => {
    expect(parseCentsInput('9'.repeat(30))).toBe(99_999_999_999);
  });
});
