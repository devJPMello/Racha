import { describe, expect, it } from 'vitest';
import { dayHeading, formatDay, today } from './day.js';

describe('today', () => {
  it('usa o calendário local, mesmo tarde da noite', () => {
    // 23h30 do dia 5 no fuso local, qualquer que seja ele.
    expect(today(new Date(2026, 2, 5, 23, 30))).toBe('2026-03-05');
  });
});

describe('formatDay', () => {
  it('não muda o dia por causa do fuso', () => {
    expect(formatDay('2026-03-01')).toMatch(/^01 de mar\.? de 2026$/);
  });
});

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
