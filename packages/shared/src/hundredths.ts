/**
 * Lê um número com até duas casas (`33,33` ou `33.3`) como inteiro de centésimos, sem passar por
 * float. Para porcentagens, o resultado são pontos-base. Retorna `null` se não for um número.
 */
export function parseHundredths(text: string): number | null {
  const match = /^(\d{1,3})(?:[.,](\d{0,2}))?$/.exec(text.trim());
  if (!match) return null;
  const [, whole = '', fraction = ''] = match;
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

/** `3333` vira `33,33`; `5000` vira `50`. */
export function formatHundredths(value: number): string {
  const fraction = String(value % 100)
    .padStart(2, '0')
    .replace(/0+$/, '');
  const whole = String(Math.trunc(value / 100));
  return fraction ? `${whole},${fraction}` : whole;
}
