/** Mais dígitos do que isso passaria do maior valor aceito pela API. */
const MAX_AMOUNT_DIGITS = 11;

/**
 * Campo de dinheiro digitado como em maquininha: os dígitos entram pela direita e os dois últimos
 * são os centavos (`1`, `19`, `199` viram `0,01`, `0,19`, `1,99`). Só há inteiros.
 */
export function parseCentsInput(text: string): number | null {
  const digits = text.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_AMOUNT_DIGITS);
  return digits ? Number(digits) : null;
}

/** `123456` vira `1.234,56`. */
export function formatCentsInput(cents: number | null): string {
  if (cents === null) return '';
  const digits = String(cents).padStart(3, '0');
  const reais = digits.slice(0, -2).replace(/\B(?=(\d{3})+$)/g, '.');
  return `${reais},${digits.slice(-2)}`;
}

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
