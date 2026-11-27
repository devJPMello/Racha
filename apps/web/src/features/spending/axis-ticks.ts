const MAX_INTERVALS = 3;
/** Passos "redondos" dentro de uma potência de dez. */
const STEPS = [1, 2, 2.5, 5, 10];

/**
 * Marcas do eixo de valores em números redondos (0, 1.000, 2.000...), poucas o bastante para
 * caber no celular. A última marca cobre o maior valor. Tudo em centavos.
 */
export function axisTicks(maxCents: number): number[] {
  // Eixo mínimo de R$ 1,00, para as marcas nunca caírem em frações de centavo.
  const max = Math.max(maxCents, 100);
  const rough = max / MAX_INTERVALS;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = STEPS.map((factor) => factor * magnitude).find((value) => value >= rough)!;
  const intervals = Math.ceil(max / step);

  return Array.from({ length: intervals + 1 }, (_, index) => Math.round(index * step));
}
