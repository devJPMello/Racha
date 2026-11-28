import { describe, expect, it } from 'vitest';
import { formatDay, today } from './day.js';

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
