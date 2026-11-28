import { CHART_SERIES, PALETTE } from '@racha/shared';
import { describe, expect, it } from 'vitest';
import css from './index.css?raw';

/** `surfaceMuted` vira `--surface-muted`. */
const variable = (name: string) =>
  `--${name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`;

const [light, dark] = css.split('@media (prefers-color-scheme: dark)');

describe('cores da web', () => {
  it.each([
    ['claro', light!, PALETTE.light],
    ['escuro', dark!, PALETTE.dark],
  ])('no tema %s, são as da identidade compartilhada', (_theme, block, palette) => {
    const declared = Object.fromEntries(
      Object.keys(palette).map((name) => [
        name,
        new RegExp(`${variable(name)}: (#[0-9a-f]{6});`).exec(block)?.[1],
      ]),
    );

    expect(declared).toEqual(palette);
  });

  it.each([
    ['claro', light!, CHART_SERIES.light],
    ['escuro', dark!, CHART_SERIES.dark],
  ])('no tema %s, usa as mesmas séries de gráfico', (_theme, block, [first, second]) => {
    expect(block).toContain(`--chart-series-1: ${first};`);
    expect(block).toContain(`--chart-series-2: ${second};`);
  });
});
