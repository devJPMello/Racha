import { z } from 'zod';

/** Teto por lançamento: R$ 1.000.000,00. Cabe com folga no `Int` de 32 bits do banco. */
export const MAX_AMOUNT_CENTS = 100_000_000;

/** Valor monetário em centavos: sempre inteiro e positivo, nunca float. */
export const centsSchema = z
  .int('O valor deve ser um número inteiro de centavos')
  .positive('O valor deve ser maior que zero')
  .max(MAX_AMOUNT_CENTS, 'O valor máximo é R$ 1.000.000,00');

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Formata centavos para exibição: `1999` vira `R$ 19,99`. Só para telas e mensagens. */
export function formatCents(cents: number): string {
  return brl.format(cents / 100);
}
