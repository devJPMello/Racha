import { describe, expect, it } from 'vitest';
import { formatHundredths, parseHundredths } from './hundredths.js';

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
