import { describe, expect, it } from 'vitest';
import { formatCentsInput, formatHundredths, parseCentsInput, parseHundredths } from './decimal';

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

describe('números com duas casas', () => {
  it.each([
    ['33,33', 3_333],
    ['33.3', 3_330],
    ['33,', 3_300],
    ['100', 10_000],
    [' 0,01 ', 1],
    // Em float, 0.57 * 100 daria 56.999999999999993.
    ['0,57', 57],
  ])('lê "%s"', (text, expected) => {
    expect(parseHundredths(text)).toBe(expected);
  });

  it.each(['', ',5', '-1', '1,234', '1000', 'dez'])('recusa "%s"', (text) => {
    expect(parseHundredths(text)).toBeNull();
  });

  it.each([
    [3_333, '33,33'],
    [3_330, '33,3'],
    [5_000, '50'],
    [5, '0,05'],
  ])('escreve %i como %s', (value, expected) => {
    expect(formatHundredths(value)).toBe(expected);
  });
});
