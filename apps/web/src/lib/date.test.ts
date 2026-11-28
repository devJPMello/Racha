import { describe, expect, it } from 'vitest';
import { dayHeading } from './date';

describe('dayHeading', () => {
  const now = new Date(2026, 2, 1, 0, 30); // 1º de março, logo depois da meia-noite
  const at = (month: number, day: number, hour: number) =>
    new Date(2026, month, day, hour).toISOString();

  it.each([
    ['Hoje', at(2, 1, 0)],
    ['Ontem', at(1, 28, 23)], // também atravessa o mês
  ])('chama de %s', (heading, instant) => {
    expect(dayHeading(instant, now)).toBe(heading);
  });

  it('usa a data para o que é mais antigo', () => {
    expect(dayHeading(at(1, 27, 12), now)).toMatch(/^27 de fev/);
  });
});
