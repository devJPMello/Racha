import { describe, expect, it } from 'vitest';
import { expenseCategorySchema } from './enums.js';
import { AVATAR_COLORS, avatarColor, CATEGORY_TINTS, initials, PALETTE } from './theme.js';

/** Contraste entre duas cores, pela fórmula das diretrizes de acessibilidade (WCAG). */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((start) => {
      const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * bl!;
  };
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

const READABLE = 4.5;

describe.each(['light', 'dark'] as const)('paleta no tema %s', (theme) => {
  const colors = PALETTE[theme];

  it.each([
    ['text', 'background'],
    ['text', 'surface'],
    ['text', 'surfaceMuted'],
    ['muted', 'background'],
    ['muted', 'surface'],
    ['muted', 'surfaceMuted'],
    ['primary', 'surface'],
    ['primary', 'background'],
    ['primaryStrong', 'primarySoft'],
    ['onPrimary', 'primary'],
    ['negative', 'surface'],
    ['negative', 'negativeSoft'],
    ['warning', 'surface'],
    ['onHero', 'heroFrom'],
    ['onHero', 'heroTo'],
    ['onHeroMuted', 'heroTo'],
  ] as const)('%s é legível sobre %s', (ink, background) => {
    expect(contrast(colors[ink], colors[background])).toBeGreaterThanOrEqual(READABLE);
  });

  it.each(expenseCategorySchema.options)('o ícone de %s se destaca do fundo', (category) => {
    const { ink, background } = CATEGORY_TINTS[category][theme];

    expect(contrast(ink, background)).toBeGreaterThanOrEqual(READABLE);
  });
});

describe('avatares', () => {
  it.each(AVATAR_COLORS)('texto branco é legível sobre %s', (color) => {
    expect(contrast('#ffffff', color)).toBeGreaterThanOrEqual(READABLE);
  });

  it('dá sempre a mesma cor à mesma pessoa', () => {
    expect(avatarColor('ana')).toBe(avatarColor('ana'));
    expect(AVATAR_COLORS).toContain(avatarColor(''));
  });

  it.each([
    ['Ana Souza', 'AS'],
    ['ana maria de souza', 'AS'],
    ['  Bia  ', 'B'],
    ['Édson Ávila', 'ÉÁ'],
    ['', '?'],
  ])('abrevia "%s" como %s', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});
